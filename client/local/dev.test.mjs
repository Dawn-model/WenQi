// Exercise actual saves in a disposable source copy, never in the editor's files.
import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { startPreview } from "./dev.mjs";

const client = fileURLToPath(new URL("../", import.meta.url));
const output = join(client, "local/test-output");
mkdirSync(output, { recursive: true });
const temp = mkdtempSync(join(output, "dev-"));
const root = join(temp, "client");
let dev, browser;
try {
  for (const f of [
    "src",
    "local.html",
    "package.json",
    "tsconfig.json",
    ...[
      "server",
      "library",
      "model",
      "hybrid",
      "search",
      "extract",
      "inference",
    ].map((name) => "local/" + name + ".mjs"),
  ])
    cpSync(join(client, f), join(root, f), { recursive: true });
  dev = await startPreview({ root, library: join(temp, "test-library") });
  const { origin, token } = dev;
  assert.equal((await fetch(origin)).status, 403);
  assert.equal((await fetch(origin + "/v1/files")).status, 403);
  assert.equal(
    (
      await fetch(origin + "/v1/files", {
        headers: { "x-wenqi-session": token, origin: "https://example.org" },
      })
    ).status,
    403,
  );
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(16000);
  await page.route(origin + "/**", (route) =>
    route.continue({
      headers: {
        ...route.request().headers(),
        "X-Wenqi-Session": token,
      },
    }),
  );
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text());
  });
  await page.goto(origin);
  await page.locator(".trigger:enabled").first().waitFor();
  const box = page.locator(".composer textarea");
  await box.fill("未发送的草稿");
  const file = join(root, "src/local/main.tsx");
  const source = readFileSync(file, "utf8");
  const original = await page.locator(".home h1").textContent();
  writeFileSync(file, source.replace("<h1>", "<h1>预览校验 · "));
  await page.locator(".home h1").filter({ hasText: "预览校验" }).waitFor();
  assert.equal(await box.inputValue(), "未发送的草稿");
  writeFileSync(file, source);
  await page.waitForFunction(
    (text) => document.querySelector(".home h1")?.textContent === text,
    original,
  );
  const css = join(root, "src/local/styles.css");
  const before = readFileSync(css, "utf8");
  writeFileSync(css, before + "\n.home h1{letter-spacing:7px!important}");
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".home h1")).letterSpacing ===
      "7px",
  );
  writeFileSync(css, before);
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".home h1")).letterSpacing !==
      "7px",
  );
  assert.equal(await box.inputValue(), "未发送的草稿");
  console.log("PASS · TSX / CSS 保存与还原，保留输入框草稿");
  await page.locator('button[title="设置"]').click();
  await page.getByRole("button", { name: "个人信息", exact: true }).click();
  const panel = join(root, "src/local/Panels.tsx");
  const config = readFileSync(panel, "utf8");
  const placeholder = "希望文栖怎么称呼你？";
  await page.getByPlaceholder(placeholder).fill("文栖测试");
  writeFileSync(panel, config.replace(placeholder, "预览称呼"));
  await page.getByPlaceholder("预览称呼").waitFor();
  assert.equal(await page.getByPlaceholder("预览称呼").inputValue(), "文栖测试");
  writeFileSync(panel, config);
  await page.getByPlaceholder(placeholder).waitFor();
  console.log("PASS · 设置页热更新，保留当前选项卡与未提交内容");
  const saved = await page.evaluate(async () =>
    (
      await fetch("/v1/folders", {
        method: "POST",
        body: JSON.stringify({ name: "预览测试" }),
      })
    ).json(),
  );
  assert.ok(saved.data.id);
  const reloaded = page.waitForEvent("load");
  const backend = join(root, "local/server.mjs");
  writeFileSync(backend, readFileSync(backend, "utf8") + "\n// test restart\n");
  await reloaded;
  await page.locator(".trigger:enabled").first().waitFor();
  const folders = await page.evaluate(async () =>
    (await fetch("/v1/folders")).json(),
  );
  assert.ok(folders.data.some((f) => f.id === saved.data.id));
  console.log("PASS · 访问限制、后端重启与数据保留");
} finally {
  await browser?.close();
  await dev?.close();
  rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
}
if (dev) await assert.rejects(fetch(dev.origin));
