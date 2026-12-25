const test = require("node:test");
const assert = require("node:assert/strict");
const { createSigner } = require("./sign.cjs");
const config = {
  WENQI_CERT_SHA1: "12".repeat(20),
  WENQI_SIGNTOOL: process.execPath,
  WENQI_TIMESTAMP_URL: "https://timestamp.example.org/rfc3161",
};
test("拒绝缺失证书、工具和不合法的时间戳地址", () => {
  for (const name of Object.keys(config))
    assert.throws(
      () => createSigner({ ...config, [name]: "" }),
      new RegExp(name),
    );
});
test("主程序和安装程序均签名后立即验签", () => {
  const calls = [];
  const sign = createSigner(config, (_, args) => calls.push(args));
  for (const file of ["Wenqi.exe", "Wenqi-Setup-1.4.1-x64.exe"]) {
    sign(file);
    const [a, b] = calls.splice(0);
    assert.equal(a[0], "sign");
    assert.equal(a.at(-1), file);
    assert.equal(a[a.indexOf("/sha1") + 1], config.WENQI_CERT_SHA1);
    assert.equal(a[a.indexOf("/fd") + 1], "SHA256");
    assert.equal(a[a.indexOf("/tr") + 1], config.WENQI_TIMESTAMP_URL);
    assert.deepEqual(b, ["verify", "/pa", "/all", "/tw", "/v", file]);
  }
});
test("签名或验证失败时终止", () => {
  for (const action of ["sign", "verify"]) {
    const sign = createSigner(config, (_, args) => {
      if (args[0] === action) throw Error(action);
    });
    assert.throws(() => sign("Wenqi.exe"), new RegExp(action));
  }
});
