import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
const port = process.env.WENQI_NO_BROWSER
  ? Number(process.env.LIBRARY_PORT || 17321)
  : 17321;
const origin = "http://127.0.0.1:" + port;
async function ready() {
  try {
    const reply = await fetch(origin + "/v1/health", {
      signal: AbortSignal.timeout(1000),
    });
    return (await reply.json()).data?.app === "paper-local";
  } catch {
    return false;
  }
}
if (process.argv[2] === "stop") {
  if (await ready()) {
    const reply = await fetch(origin + "/v1/stop", {
      method: "POST",
      headers: { origin },
    });
    if (!reply.ok) throw Error("服务正在处理请求，请稍后重试");
  }
  console.log("服务已停止。");
} else {
  if (!(await ready())) {
    const proc = spawn(
      process.execPath,
      [fileURLToPath(new URL("./server.mjs", import.meta.url))],
      {
        stdio: "ignore",
        windowsHide: true,
        detached: true,
        env: { ...process.env, LIBRARY_PORT: String(port) },
      },
    );
    proc.unref();
    for (let i = 0; i < 40 && !(await ready()); i++) await delay(200);
    if (!(await ready()))
      throw Error("启动失败。请确认已安装 Node.js 24，并检查端口 17321。");
  }
  console.log(origin);
}
