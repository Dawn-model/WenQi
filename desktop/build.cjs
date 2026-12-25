// Build from a clean allowlisted release tree. Store vendor installers outside Git.
const fs = require("node:fs");
const { join, resolve, dirname } = require("node:path");
const { execFileSync: run } = require("node:child_process");
const { createHash } = require("node:crypto");
const tools = resolve("release/desktop-tools");
const source = resolve(process.argv[2]);
const out = dirname(source);
const app = join(out, "app");
const sign = process.argv.includes("--signed")
  ? require("./sign.cjs").createSigner(process.env)
  : null;
const cache = join(
  process.env.LOCALAPPDATA,
  "electron-builder/Cache/nsis-3.0.4.1",
);
const nsis =
  process.env.MAKENSIS_EXE ||
  join(
    cache,
    fs
      .readdirSync(cache, { recursive: true })
      .find((p) => p.endsWith("makensis.exe")),
  );
function check(file, hash) {
  const path = join(tools, file);
  if (createHash("sha256").update(fs.readFileSync(path)).digest("hex") !== hash)
    throw Error("Unexpected checksum: " + file);
  return path;
}
for (const [file, hash] of [
  [
    "VC_redist.x64.exe",
    "cc0ff0eb1dc3f5188ae6300faef32bf5beeba4bdd6e8e445a9184072096b713b",
  ],
  [
    "MicrosoftEdgeWebView2RuntimeInstallerX64.exe",
    "3676000d661ef2532b384d985c4e508862f3f7c0426a9e7c66895c28d9f0c8ac",
  ],
])
  fs.copyFileSync(check(file, hash), join(out, file));
const sdk = check(
  "WebView2.zip",
  "d035807b2aaba871e8c014759626f566e96934e6ce6f0587056ee81d5228c373",
);
const lib = join(out, "sdk");
fs.mkdirSync(lib);
run("tar.exe", ["-xf", sdk, "-C", lib], { windowsHide: true });
const ico = join(out, "wenqi.ico");
fs.copyFileSync(join(__dirname, "wenqi.ico"), ico);
fs.mkdirSync(app);
for (const file of ["client", "local-models", "runtime", "licenses", "LICENSE"])
  fs.cpSync(join(source, file), join(app, file), {
    recursive: true,
    filter: (f) => !/(?:test|control|download-models)\.mjs$/.test(f),
  });
fs.copyFileSync(join(lib, "LICENSE.txt"), join(app, "licenses/WebView2.txt"));
fs.copyFileSync(
  join(lib, "build/native/x64/WebView2Loader.dll"),
  join(app, "WebView2Loader.dll"),
);
const refs = [
  "Microsoft.Web.WebView2.Core.dll",
  "Microsoft.Web.WebView2.WinForms.dll",
].map((f) => {
  fs.copyFileSync(join(lib, "lib/net462", f), join(app, f));
  return "/reference:" + join(app, f);
});
run(
  join(process.env.SystemRoot, "Microsoft.NET/Framework64/v4.0.30319/csc.exe"),
  [
    "/nologo",
    "/platform:x64",
    "/target:winexe",
    "/optimize+",
    "/codepage:65001",
    "/win32icon:" + ico,
    "/out:" + join(app, "Wenqi.exe"),
    ...refs,
    join(__dirname, "Wenqi.cs"),
  ],
  { stdio: "inherit", windowsHide: true },
);
if (sign) sign(join(app, "Wenqi.exe"));
const all = fs.readdirSync(app, { recursive: true });
if (all.some((f) => /local-data|\.sqlite|\.env$|test-output|\.pdf$/i.test(f)))
  throw Error("Unexpected personal file");
const dirs = [],
  files = [];
for (const path of all) {
  if (path === "Wenqi.exe") continue;
  if (/["$\r\n]/.test(path)) throw Error("Unsupported path " + path);
  if (fs.statSync(join(app, path)).isDirectory()) dirs.push(path);
  else files.push(path);
}
const remove = files
  .map((f) => 'Delete "$INSTDIR\\' + f + '"')
  .concat(
    dirs
      .sort((a, b) => b.length - a.length)
      .map((d) => 'RMDir "$INSTDIR\\' + d + '"'),
  );
fs.writeFileSync(
  join(out, "remove-installed.nsh"),
  "\ufeff" + remove.join("\r\n"),
);
fs.writeFileSync(
  join(out, "installer.nsi"),
  "\ufeff" + fs.readFileSync(join(__dirname, "installer.nsi"), "utf8"),
);
console.log("Compiling", out, files.length + 1, "files");
run(nsis, ["/V2", "installer.nsi"], {
  cwd: out,
  stdio: "inherit",
  windowsHide: true,
});
if (sign) {
  const installers = fs
    .readdirSync(out)
    .filter((name) => /^Wenqi-Setup-.*-x64\.exe$/.test(name));
  if (installers.length !== 1) throw Error("未找到唯一的安装包");
  const file = join(out, installers[0]);
  sign(file);
  const digest = createHash("sha256")
    .update(fs.readFileSync(file))
    .digest("hex");
  fs.writeFileSync(
    join(out, "SHA256SUMS.txt"),
    digest + "  " + installers[0] + "\r\n",
  );
  console.log("已完成签名和验签", file);
} else {
  console.warn("测试安装包未经数字签名，Windows 可能显示发布者未知。", out);
}
