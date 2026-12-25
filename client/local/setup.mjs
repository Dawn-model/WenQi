// Called only by source installations. Portable releases include the runtime and assets.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
function run(command, args) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.error || result.status !== 0)
    throw Error(command + " 运行失败，请检查网络和 Node.js 版本后重试。");
}
const npm = (args) => run("cmd.exe", ["/d", "/c", "npm.cmd", ...args]);
const marker = "node_modules/.wenqi-lock";
const digest = createHash("sha256")
  .update(readFileSync("package-lock.json", "utf8").replaceAll("\r", ""))
  .digest("hex");
const install =
  !existsSync(marker) ||
  readFileSync(marker, "utf8") !== digest ||
  ["pdfjs-dist", "onnxruntime-node", "@huggingface/tokenizers", "vite"].some(
    (p) => !existsSync("node_modules/" + p + "/package.json"),
  );
if (install) {
  console.log("首次启动或依赖更新，正在安装组件…");
  npm(["ci", "--ignore-scripts", "--no-fund", "--no-audit"]);
  writeFileSync(marker, digest);
}
if (install || !existsSync("dist-local/local.html"))
  npm(["run", "build:local"]);
try {
  run(process.execPath, ["local/download-models.mjs"]);
} catch {
  console.warn("模型下载未完成。仍可使用 BM25，联网后重新启动即可重试。");
}
