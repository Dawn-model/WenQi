// Windows release builder. Copy only application files, never the working directory.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../../", import.meta.url)));
const sha = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");
const sourceOnly = process.argv.includes("--source-only");
if (sourceOnly && process.argv.includes("--desktop"))
  throw Error("请分别构建源码包和桌面安装包");
const signed = process.argv.includes("--signed");
if (signed) {
  if (sourceOnly) throw Error("签名仅支持桌面安装包");
  const { default: signing } = await import("../../desktop/sign.cjs");
  signing.createSigner(process.env);
}
if (!sourceOnly) {
  // https://nodejs.org/dist/v24.16.0/SHASUMS256.txt (win-x64/node.exe)
  if (
    sha(process.execPath) !==
    "b3094d0b49f9ad602262a9921551737bb97637c05dd357a06ae98188d7290aa3"
  )
    throw Error(
      "桌面版打包需要官方 Node.js 24.16.0 Windows x64。仅打包源码可用 --source-only。",
    );
  execFileSync(
    process.execPath,
    ["client/local/download-models.mjs", "--verify-only"],
    { stdio: "inherit" },
  );
}
mkdirSync("release", { recursive: true });
const dir = mkdtempSync("release/build-");
const common = [
  "LICENSE",
  "client/local/licenses",
  ...[
    "server",
    "model",
    "library",
    "inference",
    "hybrid",
    "search",
    "extract",
  ].map((f) => "client/local/" + f + ".mjs"),
];
function stage(type) {
  const dest = join(dir, "Wenqi-" + type);
  const copy = (file, target = file) =>
    cpSync(file, join(dest, target), { recursive: true });
  common.forEach((p) => copy(p));
  return { copy, dest };
}
function zip(dest) {
  const file = dest + ".zip";
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:WQ_STAGE,$env:WQ_ZIP,[IO.Compression.CompressionLevel]::Fastest,$true,[Text.Encoding]::UTF8)",
    ],
    {
      windowsHide: true,
      env: { ...process.env, WQ_STAGE: dest, WQ_ZIP: file },
    },
  );
  console.log(file, sha(file));
}
if (sourceOnly) {
  const { copy, dest } = stage("Source");
  for (const p of [
    ".gitignore",
    "package.json",
    "desktop/dev.cjs",
    "client/local/dev.mjs",
    "client/local/dev.test.mjs",
    "CODE_SIGNING.md",
    "PRIVACY.md",
    "docs/FILES.md",
    "docs/usage.md",
    "docs/RELEASING.md",
    "docs/search.png",
    "docs/chat.png",
    "docs/library.png",
    "docs/retrieval.png",
    ".gitattributes",
    "client/local.html",
    "client/tsconfig.json",
    "client/package.json",
    "client/package-lock.json",
    "client/postcss.config.cjs",
    "client/tailwind.config.cjs",
    "client/vite.local.ts",
    ".github/workflows/windows-build.yml",
    "client/local/download-models.mjs",
    "client/local/sample-pdf.mjs",
    "client/local/test.mjs",
    "client/local/release.mjs",
    "client/local/index-local.mjs",
    "client/local/import.mjs",
    "client/local/ui-check.mjs",
    "desktop/Wenqi.cs",
    "desktop/Smoke.cs",
    "desktop/build.cjs",
    "desktop/sign.cjs",
    "desktop/sign.test.cjs",
    "desktop/installer.nsi",
    "desktop/wenqi.ico",
    "desktop/安装与使用.txt",
    "desktop/BUILD.md",
  ])
    copy(p);
  copy("README.md");
  for (const item of readdirSync("client/src", { recursive: true })) {
    if (/\.(tsx?|css|svg)$/.test(item)) copy(join("client/src", item));
  }
  zip(dest);
} else {
  const { copy, dest } = stage("Win-x64");
  copy(process.execPath, "runtime/node.exe");
  for (const p of ["rank.json", "e5.json", "rank.onnx", "e5-int8.onnx"])
    copy("local-models/" + p);
  copy("client/dist-local/local.html");
  for (const p of readdirSync("client/dist-local/assets"))
    if (/^local-[\w-]+\.(js|css)$/.test(p))
      copy("client/dist-local/assets/" + p);
  const modules = "client/node_modules/";
  for (const p of [
    "fflate",
    "saxes",
    "xmlchars",
    "@napi-rs/canvas",
    "@napi-rs/canvas-win32-x64-msvc",
    "@huggingface/tokenizers",
    "onnxruntime-common",
    "onnxruntime-web/package.json",
    "onnxruntime-web/dist/ort.node.min.mjs",
    "onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
    "onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
    "onnxruntime-node/package.json",
    "onnxruntime-node/dist",
    "onnxruntime-node/bin/napi-v6/win32/x64",
    "pdfjs-dist/package.json",
    "pdfjs-dist/LICENSE",
    "pdfjs-dist/legacy/build/pdf.mjs",
    "pdfjs-dist/legacy/build/pdf.worker.mjs",
    "pdfjs-dist/cmaps",
    "pdfjs-dist/standard_fonts",
    "pdfjs-dist/wasm",
    "pdfjs-dist/iccs",
  ])
    copy(modules + p);
  const meta = JSON.parse(
    readFileSync("client/package-lock.json", "utf8"),
  ).packages;
  for (const [p, info] of Object.entries(meta)) {
    if (!p || info.dev || !existsSync("client/" + p)) continue;
    for (const license of readdirSync("client/" + p).filter((n) =>
      /^(license|licence|notice)(\..*)?$/i.test(n),
    ))
      copy(
        "client/" + p + "/" + license,
        "licenses/" + p.replaceAll("node_modules/", "") + "/" + license,
      );
  }
  execFileSync(
    process.execPath,
    ["desktop/build.cjs", dest, ...(signed ? ["--signed"] : [])],
    { stdio: "inherit" },
  );
}
