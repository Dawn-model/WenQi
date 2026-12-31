import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtempSync, unlinkSync, rmdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipSync, strToU8 } from "fflate";
import { samplePdf } from "./sample-pdf.mjs";
const dir = mkdtempSync(join(tmpdir(), "wenqi-"));
process.env.LIBRARY_HOME = dir;
const {
  db,
  ingest: put,
  files,
  remove,
  saveFolder,
  removeFolder,
  searchFiles,
  folders,
} = await import("./library.mjs");
const { retrieve: search } = await import("./search.mjs");
const {
  prepareLocal,
  save,
  status,
  answer,
  test: probe,
  saveModel,
  deleteModel,
  resolveModel,
} = await import("./model.mjs");
const { extract } = await import("./extract.mjs");
after(() => {
  db.close();
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = join(dir, "library.sqlite" + suffix);
    if (existsSync(file)) unlinkSync(file);
  }
  rmdirSync(dir);
});
assert.equal(folders().length, 0);
const folder = saveFolder("工作").id;
const ingest = (name, bytes) => put(name, bytes, folder);
const retrieve = (q, h, p) => search(q, h, p, {}, [folder]);
const content = Buffer.from("图检索研究综述。知识图谱的本地样本 3589。");
test("批量导入、重复检测、综述过滤和指代", async () => {
  const paper = await ingest("知识图谱综述.txt", content);
  assert.equal((await ingest("副本.txt", content)).duplicate, true);
  await ingest("方法.md", Buffer.from("知识图谱的算法设计"));
  await ingest(
    "RAG Survey.txt",
    Buffer.from("Retrieval augmented generation overview"),
  );
  assert.equal(files().length, 3);
  const results = retrieve("我想要这里适合我阅读的综述", [], "知识图谱");
  assert.equal(results.selected[0].source.fileId, paper.id);
  assert.equal(retrieve("推荐知识图谱综述").selected.length, 1);
  assert.equal(retrieve("推荐量子力学综述").selected.length, 0);
  const past = [
    { role: "assistant", sources: results.selected.map((s) => s.source) },
  ];
  assert.equal(
    retrieve("第一篇讲了什么？", past).selected[0].source.fileId,
    paper.id,
  );
  db.prepare("UPDATE files SET active=0 WHERE id=?").run(paper.id);
  assert.equal(retrieve("推荐知识图谱综述").selected.length, 0);
  db.prepare("UPDATE files SET active=1 WHERE id=?").run(paper.id);
});
test("连续导入 12 份 PDF，损坏文件不影响后续入库和检索", async () => {
  const id = saveFolder("批量 PDF").id;
  const ids = [];
  for (let i = 0; i < 12; i++) {
    if (i === 6)
      await assert.rejects(put("损坏.pdf", Buffer.from("invalid PDF"), id));
    const marker = "entry" + i + "end";
    const pdf = samplePdf("Batch document " + marker);
    const doc = await put("文献" + i + ".pdf", pdf, id);
    ids.push(doc.id);
    assert.equal(doc.count, 1);
    assert.deepEqual(searchFiles(id, marker), [doc.id]);
  }
  assert.equal(files().filter((f) => f.folderId === id).length, ids.length);
  assert.deepEqual(searchFiles(id, "Batch").sort(), ids.sort());
});
test("解析 Word 和 Excel 文本", async () => {
  const docx = zipSync({
    "word/document.xml": strToU8("<w:p><w:r><w:t>数据分析</w:t></w:r></w:p>"),
  });
  assert.equal((await extract(docx, "docx")).chunks[0].text, "数据分析");
  const xlsx = zipSync({
    "xl/sharedStrings.xml": strToU8("<sst><si><t>文献标题</t></si></sst>"),
    "xl/worksheets/sheet1.xml": strToU8(
      '<worksheet><row><c t="s"><v>0</v></c><c><v>2025</v></c></row></worksheet>',
    ),
  });
  assert.equal((await extract(xlsx, "xlsx")).chunks[0].text, "文献标题 2025");
});
test("本机模拟接口验证连接、检索规划、证据、流式生成与密钥处理", async () => {
  const calls = [];
  const mock = createServer(async (req, res) => {
    let body = "";
    for await (const part of req) body += part;
    const msg = JSON.parse(body);
    calls.push({ url: req.url, auth: req.headers.authorization, msg });
    if (!msg.stream) {
      res.setHeader("Content-Type", "application/json");
      return res.end(
        JSON.stringify({
          choices: [{ message: { content: '{"keywords":"知识图谱"}' } }],
        }),
      );
    }
    res.setHeader("Content-Type", "text/event-stream");
    for (const content of ["引文", " [1]"])
      res.write(
        "data: " +
          JSON.stringify({ choices: [{ delta: { content } }] }) +
          "\r\n\r\n",
      );
    res.end("data: [DONE]\n\n");
  });
  mock.listen(0, "127.0.0.1");
  await once(mock, "listening");
  try {
    const cfg = {
      base: "http://127.0.0.1:" + mock.address().port + "/v1",
      model: "mock",
      enabled: true,
      agent: true,
      key: "sample-only",
    };
    const signal = new AbortController().signal;
    await probe(cfg, signal);
    save({ profile: "知识图谱" });
    const modelId = saveModel(cfg).models[0].id;
    assert.ok(!JSON.stringify(status()).includes(cfg.key));
    assert.ok(
      !db
        .prepare("SELECT credential FROM models")
        .get()
        .credential.includes(cfg.key),
    );
    saveModel({ ...cfg, id: modelId, label: "测试", key: "" });
    assert.equal(resolveModel(modelId).key, cfg.key);
    assert.equal(status().key, undefined);
    assert.ok(
      !db.prepare("SELECT json FROM preferences").get().json.includes(cfg.key),
    );
    const events = [];
    const result = await answer(
      "推荐知识图谱综述",
      [],
      (type, payload) => events.push({ type, payload }),
      signal,
      [folder],
      resolveModel(modelId),
    );
    assert.equal(result.content, "引文 [1]");
    assert.equal(result.sources[0].fileName, "知识图谱综述.txt");
    assert.equal(calls.length, 3);
    assert.ok(
      calls.every(
        (c) =>
          c.auth === "Bearer sample-only" && c.url === "/v1/chat/completions",
      ),
    );
    assert.ok(calls[2].msg.messages.at(-1).content.includes("3589"));
    assert.equal(events.filter((e) => e.type === "message.delta").length, 2);
    assert.throws(
      () =>
        saveModel({
          ...cfg,
          id: modelId,
          base: "https://example.org/v1",
          key: "",
        }),
      /Key/,
    );
    deleteModel(modelId);
    assert.equal(status().models.length, 0);
    remove(result.sources[0].fileId);
    assert.equal(retrieve("知识图谱综述").selected.length, 0);
  } finally {
    mock.close();
  }
});
test("跨库重复文件、重命名、全文过滤和独立索引", async () => {
  const b = saveFolder("资料").id;
  saveFolder("新资料", b);
  const aDoc = await ingest("工作综述.txt", content);
  const bDoc = await put("另一篇综述.txt", content, b);
  assert.notEqual(aDoc.id, bDoc.id);
  assert.deepEqual(searchFiles(b, "3589"), [bDoc.id]);
  const sources = (ids) =>
    search("知识图谱综述", [], "", {}, ids).selected.map(
      (x) => x.source.fileId,
    );
  assert.deepEqual(sources([folder]), [aDoc.id]);
  assert.deepEqual(sources([b]), [bDoc.id]);
  assert.deepEqual(sources([]), []);
  assert.equal(sources([b, folder]).length, 2);
  assert.throws(() => removeFolder(b), /只能/);
  remove(bDoc.id);
  removeFolder(b);
  assert.deepEqual(sources([folder]), [aDoc.id]);
});
test("向量独立召回、混合融合、跨库隔离、重排、缓存与故障回退", async () => {
  const a = saveFolder("混合").id,
    b = saveFolder("隔离").id;
  const left = await put("alpha.txt", Buffer.from("火星矿物"), a);
  const right = await put("beta.txt", Buffer.from("赤色行星的岩石"), a);
  await put("private.txt", Buffer.from("不应发送隐私"), b);
  const hidden = await put("hidden.txt", Buffer.from("停用内容"), a);
  db.prepare("UPDATE files SET active=0 WHERE id=?").run(hidden.id);
  let fail = "",
    calls = [];
  const mock = createServer(async (req, res) => {
    let payload = "";
    for await (const p of req) payload += p;
    const body = JSON.parse(payload);
    calls.push(body);
    if (req.url === fail) {
      res.writeHead(429);
      res.end();
      return;
    }
    if (req.url === "/v1/embeddings") {
      const data = body.input
        .map((text, index) => ({
          index,
          embedding: text.startsWith("alpha") ? [0, 1] : [1, 0],
        }))
        .reverse();
      res.end(JSON.stringify({ data }));
    } else if (req.url === "/v1/rerank") {
      const results = body.documents.map((t, index) => ({
        index,
        relevance_score: t.includes("beta") ? 0.95 : 0.03,
      }));
      res.end(JSON.stringify({ results }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  mock.listen(0, "127.0.0.1");
  await once(mock, "listening");
  try {
    const base = "http://127.0.0.1:" + mock.address().port + "/v1";
    const ec = { kind: "embedding", base: base + "/embeddings", model: "emb" };
    const rc = { kind: "reranker", base: base + "/rerank", model: "rank" };
    const embeddingId = saveModel(ec).models[0].id;
    const rerankId = saveModel(rc).models[1].id;
    const sig = new AbortController().signal;
    assert.equal((await probe(ec, sig)).dimensions, 2);
    assert.ok((await probe(rc, sig)).ok);
    assert.throws(() => resolveModel(embeddingId));
    assert.throws(() => save({ mode: "hybrid", embeddingId: rerankId }));
    const run = async (mode, re = false, q = "火星") => {
      save({ mode, embeddingId, rerankId: re ? rerankId : "", profile: "" });
      return answer(q, [], () => {}, sig, [a], resolveModel(""));
    };
    calls = [];
    const bm = await run("bm25");
    assert.deepEqual(
      bm.sources.map((r) => r.fileId),
      [left.id],
    );
    assert.equal(calls.length, 0);
    const sem = await run("vector", false, "天体");
    assert.equal(sem.sources[0].fileId, right.id);
    assert.equal(db.prepare("SELECT count(*) n FROM embeddings").get().n, 2);
    assert.ok(!JSON.stringify(calls).includes("不应发送隐私"));
    assert.ok(!JSON.stringify(calls).includes("停用内容"));
    calls = [];
    const both = await run("hybrid");
    assert.equal(calls.length, 1);
    assert.equal(both.sources[0].fileId, left.id);
    assert.equal(both.sources.length, 2);
    const re = await run("hybrid", true);
    assert.equal(re.sources[0].fileId, right.id);
    assert.match(re.sources[0].method, /RRF.*重排序/);
    fail = "/v1/rerank";
    assert.match((await run("hybrid", true)).content, /重排序失败/);
    fail = "/v1/embeddings";
    assert.match((await run("vector")).content, /向量检索失败/);
    remove(right.id);
    assert.equal(db.prepare("SELECT count(*) n FROM embeddings").get().n, 1);
    saveModel({ ...ec, id: embeddingId, model: "emb-v2" });
    assert.equal(db.prepare("SELECT count(*) n FROM embeddings").get().n, 0);
    deleteModel(embeddingId);
    deleteModel(rerankId);
    assert.equal(status().mode, "bm25");
  } finally {
    mock.close();
  }
});
test("停止建库后只补算剩余批次", async () => {
  const f = saveFolder("分批").id;
  const doc = await put("多段.txt", Buffer.from("文献标题。".repeat(3500)), f);
  const sizes = [];
  const mock = createServer(async (req, res) => {
    let buf = "";
    for await (const part of req) buf += part;
    const { input } = JSON.parse(buf);
    sizes.push(input.length);
    res.end(
      JSON.stringify({
        data: input.map((_, index) => ({ index, embedding: [3, 4] })),
      }),
    );
  });
  mock.listen(0, "127.0.0.1");
  await once(mock, "listening");
  const id = saveModel({
    base: "http://127.0.0.1:" + mock.address().port,
    model: "test",
    kind: "embedding",
  }).models[0].id;
  try {
    save({ embeddingId: id, mode: "vector" });
    const controller = new AbortController();
    const progress = (type, payload) => {
      if (type === "message.progress" && payload.message.includes("· 10 /"))
        controller.abort();
    };
    await assert.rejects(
      answer(
        "概括资料",
        [],
        progress,
        controller.signal,
        [f],
        resolveModel(""),
      ),
      { name: "AbortError" },
    );
    assert.equal(
      db.prepare("SELECT COUNT(*) n FROM embeddings WHERE fid=?").get(doc.id).n,
      10,
    );
    sizes.length = 0;
    await answer(
      "概括资料",
      [],
      () => {},
      new AbortController().signal,
      [f],
      resolveModel(""),
    );
    assert.equal(
      sizes.reduce((a, b) => a + b, 0),
      doc.count - 10 + 1,
    );
    deleteModel(id);
    assert.equal(
      db.prepare("SELECT COUNT(*) n FROM embeddings WHERE fid=?").get(doc.id).n,
      0,
    );
  } finally {
    mock.close();
  }
});

test("内置检索无需密钥或联网，保留手动选择的检索方式", async (t) => {
  save({ mode: "bm25", embeddingId: "", rerankId: "" });
  prepareLocal();
  const presets = status().models.filter((m) => m.builtin);
  assert.equal(presets.length, 2);
  for (const m of presets) {
    assert.equal(m.hasKey, 0);
    assert.throws(() => deleteModel(m.id), /内置模型/);
  }
  if (presets.some((m) => !m.ready)) return t.skip("未安装本机模型");
  assert.equal(status().mode, "hybrid");
  const f = saveFolder("本机检索").id;
  await put("行星.txt", Buffer.from("木星是太阳系最大的行星。"), f);
  await put("Fruit.txt", Buffer.from("An apple is a sweet fruit."), f);
  const remote = t.mock.method(globalThis, "fetch", () => {
    throw Error("禁止联网");
  });
  const reply = await answer(
    "太阳系最大的行星是什么？",
    [],
    () => {},
    new AbortController().signal,
    [f],
    resolveModel(""),
  );
  assert.equal(remote.mock.callCount(), 0);
  assert.equal(reply.sources[0].fileName, "行星.txt");
  assert.equal(reply.sources[0].method, "BM25 + 向量 · RRF + 重排序");
  save({ mode: "bm25", embeddingId: "", rerankId: "" });
  prepareLocal();
  assert.equal(status().mode, "bm25");
  assert.equal(status().rerankId, "");
});
