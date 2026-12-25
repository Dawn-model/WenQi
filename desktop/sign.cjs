const { execFileSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const { isAbsolute } = require("node:path");

// Select one certificate explicitly from the builder's CurrentUser\My store.
// The private key stays with the certificate provider.
function createSigner(env, run = execFileSync) {
  const print = (env.WENQI_CERT_SHA1 || "").replace(/\s/g, "");
  if (!/^[a-f0-9]{40}$/i.test(print))
    throw Error("请设置 WENQI_CERT_SHA1，指定当前用户代码签名证书的指纹。");
  const tool = env.WENQI_SIGNTOOL || "";
  if (!isAbsolute(tool) || !existsSync(tool))
    throw Error(
      "请将 WENQI_SIGNTOOL 设置为 Windows SDK 中 signtool.exe 的完整路径。",
    );
  const timestamp = URL.parse(env.WENQI_TIMESTAMP_URL || "");
  if (
    !timestamp ||
    timestamp.protocol !== "https:" ||
    timestamp.username ||
    timestamp.password
  )
    throw Error(
      "请设置证书服务商提供的 HTTPS 时间戳地址 WENQI_TIMESTAMP_URL。",
    );
  const options = { stdio: "inherit", windowsHide: true };
  return (file) => {
    run(
      tool,
      [
        "sign",
        "/s",
        "My",
        "/sha1",
        print,
        "/fd",
        "SHA256",
        "/tr",
        timestamp.href,
        "/td",
        "SHA256",
        file,
      ],
      options,
    );
    run(tool, ["verify", "/pa", "/all", "/tw", "/v", file], options);
  };
}
module.exports = { createSigner };
