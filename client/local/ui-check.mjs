import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync, unlinkSync } from "node:fs";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";

const dir = fileURLToPath(new URL("./test-output/", import.meta.url));
mkdirSync(dir, { recursive: true });
// Seed only synthetic data. Never open the user's personal library during UI tests.
process.env.LIBRARY_HOME = dir;
const { db, saveFolder, ingest } = await import("./library.mjs");
const { extract } = await import("./extract.mjs");
const sample = saveFolder("示例文献");
const stream =
  "BT /F1 12 Tf 50 700 Td (Retrieval augmented generation: a survey of RAG.) Tj ET";
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
];
let paper = "%PDF-1.4\n",
  xref = "xref\n0 6\n0000000000 65535 f \n";
for (const [index, obj] of objects.entries()) {
  xref += String(paper.length).padStart(10, "0") + " 00000 n \n";
  paper += index + 1 + " 0 obj\n" + obj + "\nendobj\n";
}
paper +=
  xref +
  "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
  paper.length +
  "\n%%EOF\n";
await ingest(
  "大语言模型检索增强综述.pdf",
  Buffer.from(paper),
  sample.id,
  extract,
);
db.exec("INSERT OR REPLACE INTO preferences VALUES(2,'{}')");
db.close();
const calls = [];
const mock = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  calls.push({ msg: JSON.parse(body), auth: req.headers.authorization });
  res.setHeader("Content-Type", "application/json");
  const reqBody = JSON.parse(body);
  if (req.url === "/v1/embeddings")
    return res.end(
      JSON.stringify({
        data: reqBody.input.map((_, index) => ({ index, embedding: [1, 0] })),
      }),
    );
  if (req.url === "/v1/rerank")
    return res.end(
      JSON.stringify({
        results: reqBody.documents.map((_, index) => ({
          index,
          relevance_score: index + 1,
        })),
      }),
    );
  res.end(
    JSON.stringify({ choices: [{ message: { content: "模拟回答成功" } }] }),
  );
});
mock.listen(0, "127.0.0.1");
await once(mock, "listening");
const sessionKey = randomUUID();
const server = spawn(process.execPath, ["local/server.mjs"], {
  env: {
    ...process.env,
    LIBRARY_PORT: "0",
    LIBRARY_HOME: dir,
    WENQI_SESSION: sessionKey,
  },
  stdio: ["pipe", "pipe", "inherit"],
  windowsHide: true,
});
let browser;
try {
  const [ready] = await once(server.stdout, "data", {
    signal: AbortSignal.timeout(15000),
  });
  const origin = String(ready).trim();
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal((await fetch(origin)).status, 403);
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-background-networking"],
  });
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { "X-Wenqi-Session": sessionKey },
  });
  p.setDefaultTimeout(16000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.addInitScript((id) => {
    if (localStorage.getItem("wenqi.folders") === null)
      localStorage.setItem("wenqi.folders", JSON.stringify([id]));
  }, sample.id);
  await p.goto(origin);
  await p.locator(".trigger:enabled").first().waitFor();
  const shot = async (name) => {
    await delay(200);
    return p.screenshot({ path: join(dir, name + ".png") });
  };
  await shot("home");
  await p.locator(".composer textarea").fill("我想要这里适合我阅读的综述");
  await p.locator(".send").click();
  await p.locator(".source").first().waitFor();
  const links = await p.locator(".source a").allTextContents();
  console.log(links);
  assert(links.length > 0);
  const url = await p.locator(".source a").first().getAttribute("href");
  const pdf = await p.request.get(origin + url);
  assert.equal(pdf.headers()["content-type"], "application/pdf");
  assert.equal((await pdf.body()).subarray(0, 4).toString(), "%PDF");
  const opened = p.waitForEvent("popup");
  await p.locator(".source a").first().click();
  const viewer = await opened;
  await viewer.waitForURL(origin + url);
  await viewer.close();
  await shot("sources");
  await p.locator(".composer textarea").fill("第一篇说了什么？");
  await p.locator(".send").click();
  await p.locator(".answer:nth-of-type(2) .source").first().waitFor();
  assert.equal(
    await p
      .locator(".answer")
      .last()
      .locator(".source a")
      .first()
      .textContent(),
    links[0],
  );
  await p.reload();
  await p.locator(".chatlink").first().click();
  await p.locator(".source").first().waitFor();
  await click("知识库");
  await shot("library");
  await click("创建知识库");
  await p.getByLabel("知识库名称").fill("资料");
  await click("创建");
  await p.locator(".folder").nth(1).getByTitle("重命名").click();
  await p.getByLabel("知识库名称").fill("图谱笔记");
  await click("保存");
  await p.getByText("图谱笔记", { exact: true }).click();
  await p.setInputFiles("input[type=file]", [
    {
      name: "Alpha综述.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("图谱知识 研究方向 甲方证据"),
    },
    {
      name: "Beta.md",
      mimeType: "text/plain",
      buffer: Buffer.from("只包含其他内容"),
    },
  ]);
  await p.getByText("Alpha综述.txt", { exact: true }).click();
  await p.getByText("图谱知识研究方向甲方证据").waitFor();
  await click("关闭");
  await p.getByPlaceholder("搜索文件名或正文关键词").fill("甲方证据");
  await p.locator(".file").first().waitFor();
  assert.equal(await p.locator(".file").count(), 1);
  await p.getByLabel("文件类型").selectOption("md");
  await p.getByText("没有符合筛选条件的文献").waitFor();
  await p.getByPlaceholder("搜索文件名或正文关键词").fill("");
  await p.locator(".file").first().waitFor();
  await shot("folder");
  await p.locator(".back").click();
  await click("返回对话");
  await p.getByTitle("选择知识库").click();
  await click("清空");
  await p.getByRole("menuitemcheckbox", { name: "图谱笔记" }).click();
  await p.keyboard.press("Escape");
  await p.locator(".composer textarea").fill("推荐综述");
  await p.locator(".send").click();
  await p.locator(".answer").nth(2).locator(".source a").waitFor();
  assert.equal(
    await p.locator(".answer").nth(2).locator(".source a").count(),
    1,
  );
  assert.ok((await p.locator(".answer").nth(2).innerText()).includes("Alpha"));
  await click("设置");
  await p.getByLabel("深色模式").click();
  await p.locator("html[data-theme=dark]").waitFor();
  await click("个人信息");
  await p.getByLabel("称呼").fill("读者");
  await click("保存设置");
  await p.getByText("已保存", { exact: true }).waitFor();
  await click("模型管理");
  const checkModelList = async () => {
    await p.locator(".modelList").waitFor();
    assert.equal(
      await p.locator(".modelList + .hint, .modelRow .modelHelp").count(),
      0,
    );
  };
  await click("向量模型");
  await checkModelList();
  await click("测试模型");
  await p.getByText("连接成功 · 384 维向量").waitFor();
  await shot("builtin");
  await click("重排序模型");
  await checkModelList();
  await click("测试模型");
  await p.getByText("连接成功", { exact: true }).waitFor();
  await click("对话模型");
  await checkModelList();
  await click("添加模型");
  await p.getByLabel("显示名称").fill("阅读助手");
  await p
    .getByLabel("API 地址")
    .fill("http://127.0.0.1:" + mock.address().port + "/v1");
  await p.getByLabel("模型 ID").fill("mock-local");
  await p.getByLabel("API Key").fill("fixture");
  await shot("settings");
  await click("保存模型");
  await p.getByTitle("编辑模型").waitFor();
  await checkModelList();
  await click("关闭");
  await p.getByTitle("切换模型").click();
  assert.deepEqual(await p.getByRole("menuitemradio").allInnerTexts(), [
    "无模型",
    "阅读助手",
  ]);
  await p.getByRole("menuitemradio").last().click();
  assert.equal(await p.getByTitle("切换模型").innerText(), "阅读助手");
  assert.equal(await p.locator(".composer .modelHelp").count(), 0);
  await p.getByTitle("选择知识库").click();
  await click("清空");
  await p.keyboard.press("Escape");
  await p.locator(".composer textarea").fill("你好");
  await p.locator(".send").click();
  await p.getByText("模拟回答成功").waitFor();
  assert.equal(calls.at(-1).auth, "Bearer fixture");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].msg.messages.length, 2);
  assert.ok(!JSON.stringify(calls).includes("甲方证据"));
  await p.getByTitle("选择知识库").click();
  await p.getByRole("menuitemcheckbox").last().click();
  await p.keyboard.press("Escape");
  await p.locator(".composer textarea").fill("推荐综述");
  await p.locator(".send").click();
  await p.getByText("模拟回答成功").nth(1).waitFor();
  assert.ok(JSON.stringify(calls.at(-1)).includes("甲方证据"));
  assert.ok(!JSON.stringify(calls.at(-1)).includes("大语言模型检索增强"));
  await p.getByTitle("选择知识库").click();
  await p.getByRole("menuitemcheckbox").last().click();
  await p.getByRole("menuitemcheckbox").first().click();
  await p.keyboard.press("Escape");
  await p.locator(".composer textarea").fill("推荐综述");
  await p.locator(".send").click();
  await p.getByText("模拟回答成功").nth(2).waitFor();
  assert.ok(!JSON.stringify(calls.slice(-2)).includes("甲方证据"));
  assert.ok(JSON.stringify(calls.at(-1)).includes("大语言模型检索增强"));
  assert.equal(calls.at(-1).msg.messages.length, 2);
  await p.getByTitle("选择知识库").click();
  await p.getByRole("menuitemcheckbox").last().click();
  await p.keyboard.press("Escape");
  await p.getByTitle("切换模型").click();
  await p.getByRole("menuitemradio").first().click();
  assert.equal(await p.getByTitle("切换模型").innerText(), "无模型");
  assert.equal(await p.locator(".composer .modelHelp").count(), 0);
  await click("新对话");
  await p.reload();
  await p.getByText("读者，今天想读点什么？").waitFor();
  await p.getByText("2 个知识库").waitFor();
  await p.getByTitle("切换模型").click();
  await shot("models");
  await p.keyboard.press("Escape");
  await p.getByTitle("选择知识库").click();
  await shot("selection");
  await p.keyboard.press("Escape");
  await click("设置");
  await click("关于");
  assert.equal(await p.locator('a[href="mailto:wdcchen@163.com"]').count(), 1);
  assert.equal(
    await p.locator('a[href="https://github.com/Dawn-model"]').count(),
    1,
  );
  await shot("about-dark");
  await click("通用");
  await p.getByLabel("深色模式").click();
  await p.locator("html[data-theme=light]").waitFor();
  await click("关于");
  await shot("about");
  await click("帮助");
  await p.locator("summary").filter({ hasText: "第一次使用" }).click();
  await p.locator("details[open] p").waitFor();
  await shot("help");
  await p.getByLabel("搜索帮助").fill("Reranker");
  assert.ok((await p.locator("summary").count()) >= 1);
  await p.getByLabel("搜索帮助").fill("bge-reranker");
  await p.locator("summary").click();
  await shot("provider");
  await p
    .locator(".presetList button")
    .filter({ hasText: "BAAI/bge-reranker-v2-m3" })
    .click();
  assert.equal(
    await p.getByLabel("API 地址").inputValue(),
    "https://api.siliconflow.cn/v1",
  );
  assert.equal(
    await p.getByLabel("模型 ID").inputValue(),
    "BAAI/bge-reranker-v2-m3",
  );
  assert.equal(await p.getByLabel("API Key").inputValue(), "");
  await p.getByText("添加重排序模型", { exact: true }).click();
  await click("检索设置");
  await click("使用本机推荐配置");
  assert.equal(await p.locator("#embedding").inputValue(), "local-e5-v1");
  assert.equal(await p.locator("#reranker").inputValue(), "local-mmarco-v1");
  await shot("recommended");
  assert.match(await p.locator("#embeddingHint").innerText(), /英文/);
  assert.match(await p.locator("#rankHint").innerText(), /切题/);
  await p.selectOption("#reranker", "");
  assert.match(await p.locator("#rankHint").innerText(), /更快/);
  await p.selectOption("#reranker", "local-mmarco-v1");
  for (const name of ["向量模型", "重排序模型"]) {
    await p.getByTitle("添加" + name).click();
    await p
      .getByLabel("API 地址")
      .fill("http://127.0.0.1:" + mock.address().port + "/v1");
    await p
      .getByLabel("模型 ID")
      .fill(name === "向量模型" ? "test-embed" : "test-rerank");
    await click("测试连接");
    await p.getByText("连接成功", { exact: false }).waitFor();
    await click("保存模型");
    await p.getByText("模型已添加", { exact: false }).waitFor();
  }
  await shot("retrieval");
  assert.ok(
    await p
      .locator(".strategy")
      .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
  );
  await click("保存设置");
  await p.getByText("已保存", { exact: true }).waitFor();
  await click("关闭");
  await p.reload();
  await p.getByTitle("切换模型").click();
  assert.equal(await p.getByRole("menuitemradio").count(), 2);
  await p.keyboard.press("Escape");
  await p.getByTitle("选择知识库").click();
  await p.getByRole("menuitemcheckbox").first().click();
  await p.keyboard.press("Escape");
  await p.locator(".composer textarea").fill("图谱知识");
  await p.locator(".send").click();
  await p.getByText("BM25 + 向量 · RRF + 重排序").waitFor();
  assert.equal(calls.at(-1).msg.model, "test-rerank");
  await click("新对话");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator("aside").waitFor({ state: "hidden" });
  await shot("phone");
  await p.getByTitle("展开侧栏").click();
  await click("设置");
  await click("关于");
  await shot("phone-about");
  await click("帮助");
  await p.getByLabel("搜索帮助").fill("百炼");
  await p.locator("summary").click();
  await shot("phone-provider");
  assert.ok(
    await p
      .locator(".settingContent")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  );
  await click("检索设置");
  await click("使用本机推荐配置");
  await shot("phone-retrieval");
  assert.ok(
    await p
      .locator(".strategy")
      .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
  );
  assert.deepEqual(errors, []);
  console.log("UI OK");
} finally {
  await browser?.close();
  mock.close();
  server.stdin.end();
  if (server.exitCode === null)
    await once(server, "exit", { signal: AbortSignal.timeout(5000) });
  await delay(300);
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      unlinkSync(join(dir, "library.sqlite" + suffix));
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  }
}
