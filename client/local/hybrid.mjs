import { db, readChunks, transaction, getFile } from "./library.mjs";
import { retrieve } from "./search.mjs";

async function post(cfg, path, body, signal) {
  const response = await fetch(cfg.base + path, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
    headers: {
      "Content-Type": "application/json",
      ...(cfg.key ? { Authorization: "Bearer " + cfg.key } : {}),
    },
    body: JSON.stringify({ model: cfg.model, ...body }),
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  return response.json();
}
function normalize(raw) {
  if (!Array.isArray(raw) || !raw.length || !raw.every(Number.isFinite))
    throw Error("向量格式无效");
  const length = Math.sqrt(raw.reduce((n, x) => n + x * x, 0));
  if (!length || !Number.isFinite(length)) throw Error("向量长度无效");
  return Float32Array.from(raw, (n) => n / length);
}
export async function embed(cfg, input, signal, isQuery = true) {
  if (cfg.builtin) {
    const { localEmbeddings } = await import("./inference.mjs");
    return (await localEmbeddings(input, isQuery, signal)).map(normalize);
  }
  const { data } = await post(cfg, "/embeddings", { input }, signal);
  if (!Array.isArray(data) || data.length !== input.length)
    throw Error("向量返回数量不符");
  const vectors = [];
  for (const [position, row] of data.entries()) {
    const i = row.index ?? position;
    if (!Number.isInteger(i) || i < 0 || i >= input.length || vectors[i])
      throw Error("向量序号无效");
    vectors[i] = normalize(row.embedding);
  }
  if (vectors.some((v) => v.length !== vectors[0].length))
    throw Error("向量维度不一致");
  return vectors;
}
export async function rerank(cfg, query, documents, signal) {
  if (cfg.builtin) {
    const { localRerank } = await import("./inference.mjs");
    return localRerank(query, documents, signal);
  }
  const { results } = await post(
    cfg,
    "/rerank",
    { query, documents, top_n: documents.length },
    signal,
  );
  if (!Array.isArray(results) || !results.length)
    throw Error("未返回重排序结果");
  const seen = new Set();
  return results
    .map((row) => {
      const i = row.index;
      const score = row.relevance_score ?? row.score;
      if (
        !Number.isInteger(i) ||
        i < 0 ||
        i >= documents.length ||
        seen.has(i) ||
        !Number.isFinite(score)
      )
        throw Error("重排序结果格式无效");
      seen.add(i);
      return { i, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((r) => r.i);
}
const textFor = (name, part) => name + "\n" + part.body;
function similarity(query, vec) {
  if (query.length !== vec.length) throw Error("向量维度变化");
  let sum = 0;
  for (let i = 0; i < query.length; i++) sum += query[i] * vec[i];
  return sum;
}
const cache = db.prepare(
  "SELECT idx,vector FROM embeddings WHERE modelId=? AND fid=?",
);
const cacheRow = db.prepare(
  "INSERT OR REPLACE INTO embeddings VALUES(?,?,?,?)",
);
const available = db.prepare(
  "SELECT 1 FROM models WHERE id=? AND base=? AND model=? AND kind='embedding'",
);
export async function nearest(cfg, query, files, progress, signal) {
  const [question] = await embed(cfg, [query], signal);
  const ranked = [];
  let completed = 0;
  const total = files.reduce((n, f) => n + getFile(f.id)?.count, 0);
  for (const f of files) {
    signal.throwIfAborted();
    if (!getFile(f.id)?.active) continue;
    const parts = readChunks(f);
    const known = new Map();
    for (const { idx, vector } of cache.iterate(cfg.id, f.id)) {
      if (vector.length === question.byteLength)
        known.set(
          idx,
          new Float32Array(vector.buffer, vector.byteOffset, question.length),
        );
    }
    const missing = parts.filter((p) => !known.has(p.idx));
    completed += parts.length - missing.length;
    for (let start = 0; start < missing.length; start += 10) {
      signal.throwIfAborted();
      if (!getFile(f.id)?.active) break;
      if (!available.get(cfg.id, cfg.base, cfg.model))
        throw Error("向量配置已更改");
      progress("正在建立向量索引 · " + completed + " / " + total);
      const batch = missing.slice(start, start + 10);
      const vectors = await embed(
        cfg,
        batch.map((p) => textFor(f.name, p)),
        signal,
        false,
      );
      signal.throwIfAborted();
      if (!getFile(f.id)?.active) break;
      if (!available.get(cfg.id, cfg.base, cfg.model))
        throw Error("向量配置已更改");
      // Completed batches survive cancellation. Files and model profiles own their vectors.
      transaction(() =>
        batch.forEach((p, i) => {
          const vector = vectors[i];
          if (vector.length !== question.length) throw Error("向量维度变化");
          cacheRow.run(cfg.id, f.id, p.idx, Buffer.from(vector.buffer));
          known.set(p.idx, vector);
        }),
      );
      completed += batch.length;
    }
    if (!getFile(f.id)?.active) continue;
    const best = parts
      .map((p) => ({ ...p, score: similarity(question, known.get(p.idx)) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);
    if (!best.length) continue;
    const main = best[0];
    ranked.push({
      score: main.score,
      parts: best,
      source: {
        fileId: f.id,
        folderId: f.folderId,
        fileName: f.name,
        pageNumber: main.page,
        chunkIndex: main.idx,
        snippet: main.body.slice(0, 185) + (main.body.length > 185 ? "…" : ""),
      },
    });
  }
  return ranked.sort((a, b) => b.score - a.score).slice(0, 30);
}

// Fuse document ranks, preserving distinct passages from both retrievers.
export function fuse(lexical, semantic) {
  const byFile = new Map();
  for (const list of [lexical, semantic])
    list.forEach((hit, idx) => {
      const id = hit.source.fileId;
      const prev = byFile.get(id);
      const lead = !prev || idx < prev.position ? hit : prev;
      const other = lead === hit ? prev : hit;
      const parts = other
        ? [lead.parts[0], other.parts[0], ...lead.parts, ...other.parts]
        : hit.parts;
      byFile.set(id, {
        ...lead,
        position: Math.min(prev?.position ?? Infinity, idx),
        score: (prev?.score || 0) + 1 / (61 + idx),
        parts: parts
          .filter((p, i, a) => a.findIndex((v) => v.idx === p.idx) === i)
          .slice(0, 3),
      });
    });
  return [...byFile.values()].sort((a, b) => b.score - a.score);
}
function reason(error) {
  return /^HTTP \d{3}$/.test(error.message) ? "（" + error.message + "）" : "";
}
export async function searchLibrary({
  q,
  history,
  plan,
  folderIds,
  cfg,
  resolve,
  progress,
  signal,
}) {
  const lexical = () => retrieve(q, history, cfg.profile, plan, folderIds);
  let result =
    cfg.mode === "vector"
      ? retrieve(q, history, cfg.profile, plan, folderIds, true)
      : lexical();
  if (!result.eligible?.length) return result;
  const original =
    q +
    (result.personal ? "\n阅读偏好：" + cfg.profile : "") +
    (plan.keywords ? "\n" + plan.keywords : "");
  let pool = result.pool,
    tag = "BM25";
  const notices = [];
  if (cfg.mode !== "bm25") {
    try {
      progress("正在检索语义相关的文献…");
      const semantic = await nearest(
        resolve(cfg.embeddingId, "embedding"),
        original,
        result.eligible,
        progress,
        signal,
      );
      pool = cfg.mode === "hybrid" ? fuse(pool, semantic) : semantic;
      tag = cfg.mode === "hybrid" ? "BM25 + 向量 · RRF" : "向量检索";
    } catch (e) {
      signal.throwIfAborted();
      if (cfg.mode === "vector") result = lexical();
      pool = result.pool;
      notices.push(
        "向量检索失败" +
          reason(e) +
          "，本次使用 BM25。请在检索设置中检查向量模型。",
      );
    }
  }
  pool = pool.filter((hit) => getFile(hit.source.fileId)?.active);
  if (cfg.rerankId && pool.length) {
    try {
      progress("正在重排候选文献…");
      const candidates = pool.slice(0, 20);
      const docs = candidates.map((h) =>
        textFor(h.source.fileName, h.parts[0]),
      );
      const order = await rerank(
        resolve(cfg.rerankId, "reranker"),
        original,
        docs,
        signal,
      );
      pool = [
        ...order.map((i) => candidates[i]),
        ...candidates.filter((_, i) => !order.includes(i)),
      ];
      tag += " + 重排序";
    } catch (e) {
      signal.throwIfAborted();
      notices.push("重排序失败" + reason(e) + "，已保留原检索顺序。");
    }
  }
  const selected = pool
    .filter((h) => getFile(h.source.fileId)?.active)
    .slice(0, result.limit);
  for (const hit of selected) hit.source.method = tag;
  return { ...result, selected, notice: notices.join("") };
}
