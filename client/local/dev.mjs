import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { request } from "node:http";
import { join, resolve, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const client = fileURLToPath(new URL("../", import.meta.url));
const backendFiles =
  /^(server|library|model|inference|hybrid|search|extract)\.mjs$/;

export async function startPreview({
  root = client,
  library = resolve(client, "../local-data/preview/library"),
} = {}) {
  const local = resolve(root, "local");
  const token = randomUUID();
  let child, api, origin, timer, vite;
  let closed = false;
  let restarting = Promise.resolve();
  async function stopApi() {
    api = undefined;
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const done = once(child, "exit");
    child.stdin.end();
    const kill = setTimeout(() => child.kill(), 3000);
    try {
      await done;
    } finally {
      clearTimeout(kill);
    }
  }
  async function startApi() {
    await stopApi();
    if (closed) return;
    child = spawn(process.execPath, [join(local, "server.mjs")], {
      windowsHide: true,
      stdio: ["pipe", "pipe", "inherit"],
      env: {
        ...process.env,
        LIBRARY_PORT: "0",
        LIBRARY_HOME: library,
        WENQI_SESSION: token,
      },
    });
    child.once("exit", () => {
      api = undefined;
    });
    const ready = await Promise.race([
      once(child.stdout, "data", { signal: AbortSignal.timeout(20000) }),
      once(child, "exit").then(() => {
        throw Error("本机服务未能启动，请检查终端的错误信息。");
      }),
    ]);
    const address = String(ready[0]).trim();
    if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(address))
      throw Error("无效的本机服务地址");
    api = new URL(address);
  }
  // Keep Vite, API streaming and originals on one authenticated loopback origin.
  function serve(req, res, next) {
    const headers = req.headers;
    if (
      !origin ||
      headers["x-wenqi-session"] !== token ||
      "http://" + headers.host !== origin ||
      (headers.origin && headers.origin !== origin) ||
      ["cross-site", "same-site"].includes(headers["sec-fetch-site"]) ||
      (req.method !== "GET" && headers.origin !== origin)
    ) {
      res.writeHead(403).end();
      return;
    }
    delete headers["x-wenqi-session"];
    if (req.url === "/") req.url = "/local.html";
    if (!req.url.startsWith("/v1/")) return next();
    function unavailable() {
      if (res.headersSent) return res.destroy();
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: { message: "开发服务正在重新启动，请稍后重试。" },
        }),
      );
    }
    if (!api) return unavailable();
    const upstream = request(
      {
        hostname: api.hostname,
        port: api.port,
        path: req.url,
        method: req.method,
        headers: {
          ...headers,
          host: api.host,
          origin: api.origin,
          "x-wenqi-session": token,
        },
      },
      (reply) => {
        res.writeHead(reply.statusCode, reply.headers);
        reply.on("error", () => res.destroy());
        reply.pipe(res);
      },
    );
    upstream.on("error", unavailable);
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  }
  async function close() {
    closed = true;
    clearTimeout(timer);
    await restarting;
    await Promise.all([stopApi(), vite?.close()]);
  }
  try {
    await startApi();
    vite = await createServer({
      root,
      configFile: join(client, "vite.local.ts"),
      appType: "mpa",
      publicDir: false,
      clearScreen: false,
      server: {
        host: "127.0.0.1",
        port: 0,
        cors: false,
        watch: {
          awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 },
        },
        fs: { strict: true, allow: [root, join(client, "node_modules")] },
      },
      plugins: [
        {
          name: "wenqi-preview",
          enforce: "pre",
          configureServer(server) {
            server.middlewares.use(serve);
            server.watcher.add(local);
            server.watcher.on("all", (_, file) => {
              if (
                closed ||
                dirname(resolve(file)) !== local ||
                !backendFiles.test(basename(file))
              )
                return;
              clearTimeout(timer);
              timer = setTimeout(() => {
                restarting = restarting
                  .then(async () => {
                    if (closed) return;
                    await startApi();
                    if (closed) return;
                    console.log("本机服务已更新。");
                    vite.ws.send({ type: "full-reload" });
                  })
                  .catch((e) => console.error(e.message));
              }, 250);
            });
          },
          handleHotUpdate({ file }) {
            if (dirname(resolve(file)) === local) return [];
          },
        },
      ],
    });
    await vite.listen();
    origin = "http://127.0.0.1:" + vite.httpServer.address().port;
    return { origin, token, close };
  } catch (e) {
    await close();
    throw e;
  }
}
