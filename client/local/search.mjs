import { catalog, db, tokens, indexName } from "./library.mjs";

const topics = [
  ["检索增强生成", "retrieval augmented generation", "rag"],
  ["大语言模型", "大模型", "llm", "large language models"],
  ["幻觉", "hallucinations", "hallucination"],
  ["可靠性", "可信", "reliability", "trustworthy"],
  ["评估", "评测", "evaluation"],
  ["攻击", "attack", "attacks"],
  ["防御", "defense", "defenses"],
  ["优化", "optimization"],
  ["安全", "security", "safety"],
  ["重排序", "reranking"],
  ["查询改写", "query rewriting"],
  ["知识密集", "knowledge intensive"],
  ["自适应", "adaptive"],
  ["长上下文", "long context"],
  ["压缩", "compression"],
  ["纠错", "corrective"],
  ["扩散模型", "diffusion"],
  ["图像生成", "image generation"],
  ["多模态", "multimodal"],
  ["知识图谱", "knowledge graph"],
  ["机器学习", "machine learning"],
  ["深度学习", "deep learning"],
  ["强化学习", "reinforcement learning"],
];
const review = /综述|研究进展|述评|survey|review/i;
const generic =
  /我想要|我想|这里|哪些|适合|阅读|推荐|请问|帮我|找出|相关|知识库|关于|论文|文献|文章|文件|介绍|总结|综述|研究进展|述评|入门|一下|几篇|一篇|两篇|三篇|四篇|五篇|什么|如何|主要|怎么|有没有|可以|这些|这篇|那篇|给我|解读|全库|比较|对比|优先|survey[s]?|reviews?|\d+\s*篇|[我的了在请吗呢有与和想找看读也中是要给为及把从这对]/gi;
const clean = (q) =>
  q
    .replace(
      /按我的阅读偏好|研究方向|从入门到深入排列|并说明理由|分析各自的侧重点和局限|适合初学者|给出理由|阅读顺序|值得读|还有哪些|有哪些|哪几篇|最值得|能不能|给出|告诉我|读一读|适合新手|有没有|本地|库里|初学者|新手|最近|最好|基础|深入|理由|帮忙|全部|两者|区别|帮我|再来|列举|一下子/g,
      " ",
    )
    .replace(generic, " ")
    .trim();
const matches = (q, s) =>
  /^[a-z]/.test(s)
    ? (" " + q.replace(/[^a-z0-9]+/g, " ") + " ").includes(" " + s + " ")
    : q.includes(s);
function expand(text) {
  const q = text.toLowerCase().replace(/[_-]/g, " ");
  return [
    ...new Set(
      tokens(
        q +
          " " +
          topics
            .filter((g) => g.some((s) => matches(q, s)))
            .flat()
            .join(" "),
      ),
    ),
  ].slice(0, 55);
}
const hit = (set, words) => words.reduce((n, t) => n + Number(set.has(t)), 0);
function excerpt(body, terms) {
  const abstract = body.search(/摘\s*要|abstract\b/i);
  let start = abstract >= 0 ? abstract : 0;
  if (!start && terms.length) {
    const indexes = terms
      .map((w) => body.toLowerCase().indexOf(w))
      .filter((i) => i >= 0);
    if (indexes.length) start = Math.max(0, Math.min(...indexes) - 42);
  }
  return (
    (start ? "…" : "") +
    body.slice(start, start + 185) +
    (body.length > start + 185 ? "…" : "")
  );
}

export function retrieve(
  q,
  history = [],
  profile = "",
  plan = {},
  folderIds = [],
  semanticOnly = false,
) {
  const docs = folderIds.flatMap(catalog);
  const last = history.findLast((m) => m.role === "assistant")?.sources || [];
  const follow = q.match(
    /第\s*([一二三四五六七八九\d])\s*[个篇份条]|这篇|这份|它的|该文/,
  );
  const nth = follow
    ? Number(follow[1]) || "一二三四五六七八九".indexOf(follow[1] || "一") + 1
    : 0;
  const named = docs.filter((f) =>
    q.toLowerCase().includes(f.name.toLowerCase()),
  );
  const references = (plan.references || [])
    .map((i) => last[i - 1]?.fileId)
    .filter(Boolean);
  const specific = named.length
    ? named.map((f) => f.id)
    : references.length
      ? references
      : nth
        ? [last[nth - 1]?.fileId]
        : /上面|这几篇|它们|这两篇|这三篇|上述/.test(q)
          ? last.map((s) => s.fileId)
          : [];
  const reviews =
    !specific.length &&
    (review.test(q) || plan.tool === "reviews") &&
    !/不要综述|排除综述/.test(q);
  const recommend =
    reviews ||
    plan.tool === "recommend" ||
    /推荐|适合|入门|阅读|读哪|有哪些|列出|清单|目录/.test(q);
  if (plan.tool === "chat" && !recommend && !specific.length)
    return { selected: [], total: docs.length };
  const amount = q.match(/([一两二三四五六七八九十]|\d+)\s*篇/)?.[1];
  const limit = Math.min(
    10,
    Number(amount) ||
      {
        一: 1,
        两: 2,
        二: 2,
        三: 3,
        四: 4,
        五: 5,
        六: 6,
        七: 7,
        八: 8,
        九: 9,
        十: 10,
      }[amount] ||
      5,
  );
  const query = clean(named.reduce((s, f) => s.replace(f.name, " "), q));
  const words = expand(query);
  const raw = [...new Set(tokens(query))];
  const focus = topics.filter((g) =>
    g.some((s) => matches(query.toLowerCase(), s)),
  );
  const prev = history.findLast((m) => m.role === "user")?.content || "";
  const context = expand(
    (plan.keywords || "") +
      " " +
      (/还有|继续|再|那|以上|刚才/.test(q) ? clean(prev) : ""),
  );
  const interests = expand(profile);
  const terms = [
    ...new Set([
      ...words,
      ...context,
      ...(recommend && !words.length ? interests : []),
    ]),
  ].slice(0, 65);
  const eligible = docs.filter(
    (f) =>
      (!specific.length || specific.includes(f.id)) &&
      (!reviews || f.review) &&
      (!/不要综述|排除综述/.test(q) || !f.review),
  );
  const info = {
    reviews,
    recommend,
    eligible,
    limit,
    total: docs.length,
    personal: !!profile && !words.length && recommend,
  };
  if (semanticOnly) return { ...info, selected: [], pool: [] };
  const candidates = new Map(eligible.map((f) => [f.id, { ...f, hits: [] }]));
  const ranked = [];
  for (const folderId of folderIds) {
    const table = indexName(folderId);
    const first = db.prepare(
      "SELECT idx,page,body FROM " +
        table +
        " WHERE fid=? ORDER BY rowid LIMIT 1",
    );
    const closing = db.prepare(
      "SELECT idx,page,body FROM " +
        table +
        " WHERE fid=? AND (body LIKE '%conclusion%' OR body LIKE '%结论%' OR body LIKE '%总结与展望%') ORDER BY rowid DESC LIMIT 1",
    );
    if (terms.length) {
      const sql =
        "SELECT fid,idx,page,body,bm25(" +
        table +
        ",0,0,0,0,3,1) AS rank FROM " +
        table +
        " WHERE " +
        table +
        " MATCH ? ORDER BY rank LIMIT 1200";
      for (const h of db
        .prepare(sql)
        .iterate(terms.map((t) => '"' + t + '"').join(" OR "))) {
        const doc = candidates.get(h.fid);
        if (doc && doc.hits.length < 3) doc.hits.push(h);
      }
    }
    for (const d of candidates.values()) {
      if (d.folderId !== folderId) continue;
      const title = new Set(tokens(d.name));
      const intro = first.get(d.id);
      if (!intro) continue;
      const head = new Set(tokens(intro.body));
      const best = d.hits[0];
      const titleMatch = hit(title, words),
        introMatch = hit(head, words);
      const evidence = new Set(
        tokens([d.name, intro.body, best?.body || ""].join(" ")),
      );
      const corpus = [d.name, intro.body, reviews ? "" : best?.body || ""]
        .join(" ")
        .toLowerCase()
        .replace(/[-_]/g, " ");
      const relevance = focus.filter((g) =>
        g.some((s) => matches(corpus, s)),
      ).length;
      if (!specific.length && words.length && !hit(evidence, context)) {
        if (
          focus.length
            ? !relevance
            : hit(evidence, raw) < Math.ceil(raw.length * 0.45)
        )
          continue;
      }
      if (!specific.length && !recommend && !best && !titleMatch && !introMatch)
        continue;
      const pref = hit(title, interests);
      const score =
        titleMatch * 3 +
        hit(title, raw) * 7 +
        introMatch * 1.6 +
        hit(title, context) * 4 +
        hit(head, context) +
        relevance * 9 +
        Math.min(12, -(best?.rank || 0)) * 0.65 +
        (recommend ? pref * (words.length ? 0.65 : 3) : 0) +
        (recommend && !words.length ? hit(head, interests) : 0) +
        (d.review && recommend ? 2 : 0) +
        (recommend && !words.length ? 1 / d.name.length : 0);
      const main =
        recommend ||
        !best ||
        (titleMatch &&
          (/是什么|介绍|概要|总结/.test(q) ||
            !hit(new Set(tokens(best.body)), terms)))
          ? intro
          : best;
      const ending = specific.length || recommend ? closing.get(d.id) : null;
      const parts = [main, intro, ...d.hits.slice(0, 1), ending, ...d.hits]
        .filter(Boolean)
        .filter((h, i, a) => a.findIndex((v) => v.idx === h.idx) === i)
        .slice(0, specific.length ? 4 : 2);
      ranked.push({
        score,
        source: {
          fileId: d.id,
          folderId,
          fileName: d.name,
          pageNumber: main.page,
          chunkIndex: main.idx,
          snippet: excerpt(main.body, terms),
        },
        parts,
      });
    }
  }
  ranked.sort((a, b) => b.score - a.score);
  const threshold = recommend && !words.length && profile ? 0.5 : 0.32;
  const pool = ranked
    .filter((x) => specific.length || x.score >= ranked[0].score * threshold)
    .slice(0, 30);
  return { ...info, selected: pool.slice(0, limit), pool };
}
export function offline(
  { selected, total, reviews, personal, recommend },
  profile,
) {
  if (!total)
    return "知识库里还没有启用的文献。请先上传文件，或在知识库中启用已有文件。";
  if (!selected.length)
    return (
      "没有找到匹配的" +
      (reviews ? "综述" : "资料") +
      "。可以换个关键词，或在知识库检查文件是否已启用、综述分类是否正确。"
    );
  const reason = personal
    ? "已按阅读偏好「" + profile.slice(0, 90) + "」排序。"
    : "";
  return (
    reason +
    "在所选知识库中找到 **" +
    selected.length +
    "** " +
    (reviews ? "篇候选综述" : "份相关资料") +
    "。" +
    (recommend ? "点击下方文件名即可打开原文。" : "下方是匹配的原文片段。") +
    "\n\n选择对话模型后，还可以根据原文" +
    (recommend ? "说明推荐理由并安排阅读顺序。" : "整理答案并标注出处。")
  );
}
