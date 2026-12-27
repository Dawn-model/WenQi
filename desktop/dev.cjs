// Bootstrap from a clean source ZIP. No installer or signing tools are needed.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
process.chdir(path.resolve(__dirname, ".."));
const run = (file, args) =>
  execFileSync(file, args, { stdio: "inherit", windowsHide: true });
const hash = (file) =>
  createHash("sha256").update(fs.readFileSync(file)).digest("hex");

function prepare() {
  if (
    process.platform !== "win32" ||
    process.arch !== "x64" ||
    +process.versions.node.split(".")[0] < 24
  )
    throw Error("请使用 Windows x64 和 Node.js 24 x64。");
  if (!fs.existsSync("client/node_modules/vite/package.json")) {
    console.log("首次启动，正在安装 client 依赖…");
    run(process.execPath, [
      process.env.npm_execpath,
      "--prefix",
      "client",
      "ci",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--prefer-offline",
    ]);
  }
  const zip = "release/desktop-tools/WebView2.zip";
  const expected =
    "d035807b2aaba871e8c014759626f566e96934e6ce6f0587056ee81d5228c373";
  if (!fs.existsSync(zip)) {
    console.log("首次启动，正在下载微软 WebView2 开发组件…");
    fs.mkdirSync(path.dirname(zip), { recursive: true });
    run("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; " +
        "Invoke-WebRequest -UseBasicParsing -TimeoutSec 300 -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3405.78/microsoft.web.webview2.1.0.3405.78.nupkg' -OutFile 'release/desktop-tools/WebView2.zip.part'",
    ]);
    if (hash(zip + ".part") !== expected)
      throw Error("WebView2 下载校验失败，请重试。");
    fs.renameSync(zip + ".part", zip);
  }
  if (hash(zip) !== expected)
    throw Error("请按 desktop/BUILD.md 核对 WebView2.zip 版本。");
  const out = "release/preview";
  const exe = path.resolve(out, "WenqiPreview.exe");
  const refs = [
    "Microsoft.Web.WebView2.Core.dll",
    "Microsoft.Web.WebView2.WinForms.dll",
  ];
  const libs = [
    ...refs.map((f) => "lib/net462/" + f),
    "build/native/x64/WebView2Loader.dll",
  ];
  const sources = [__filename, "desktop/Wenqi.cs", "desktop/wenqi.ico", zip];
  if (
    fs.existsSync(exe) &&
    sources.every((f) => fs.statSync(f).mtimeMs <= fs.statSync(exe).mtimeMs) &&
    libs.every((f) => fs.existsSync(path.join(out, path.basename(f))))
  )
    return exe;
  fs.mkdirSync(out, { recursive: true });
  run("tar.exe", ["-xf", zip, "-C", out, ...libs]);
  for (const f of libs)
    fs.copyFileSync(path.join(out, f), path.join(out, path.basename(f)));
  run(
    path.join(
      process.env.SystemRoot,
      "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
    ),
    [
      "/nologo",
      "/target:winexe",
      "/platform:x64",
      "/codepage:65001",
      "/define:PREVIEW",
      "/win32icon:" + path.resolve("desktop/wenqi.ico"),
      "/out:" + exe,
      ...refs.map((f) => "/reference:" + path.join(out, f)),
      path.resolve("desktop/Wenqi.cs"),
    ],
  );
  return exe;
}

async function main() {
  const exe = prepare();
  if (process.argv.includes("--prepare-only")) return;
  const { startPreview } = await import("../client/local/dev.mjs");
  const dev = await startPreview();
  const window = spawn(exe, [], { stdio: ["pipe", "ignore", "inherit"] });
  const stop = () => window.stdin.end();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    window.stdin.on("error", stop);
    window.stdin.write(dev.token + "\n" + dev.origin + "\n");
    console.log("文栖 · 开发预览  |  保存即更新  |  关闭窗口或按 Ctrl+C 退出");
    console.log("开发知识库位于 local-data/preview/library，与安装版分开。");
    const [code] = await once(window, "exit");
    if (code) throw Error("开发窗口启动失败，请检查 WebView2 运行库。");
  } finally {
    await dev.close();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
