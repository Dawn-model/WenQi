import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  db,
  files,
  ingest,
  getFile,
  remove,
  folders,
  saveFolder,
  removeFolder,
  readChunks,
  checkedFolder,
  searchFiles,
} from "./library.mjs";
import {
  answer,
  save,
  status,
  test,
  saveModel,
  deleteModel,
  resolveModel,
  prepareLocal,
} from "./model.mjs";

prepareLocal();
const port = Number(process.env.LIBRARY_PORT || 17321);
const desktopKey = process.env.WENQI_SESSION;
let host = "127.0.0.1:" + port;
let origin = "http://" + host;
const types = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8",
  svg: "image/svg+xml",
};
async function read(req, max = 64000) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    if ((length += chunk.length) > max) throw Error("请求过大");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
function messages(id) {
  return db
    .prepare("SELECT * FROM messages WHERE sessionId=? ORDER BY rowid")
    .all(id)
    .map((m) => ({ ...m, sources: JSON.parse(m.sources) }));
}
function add(sessionId, role, content, sources, scope, modelId) {
  const id = randomUUID(),
    createdAt = new Date().toISOString();
  db.prepare("INSERT INTO messages VALUES(?,?,?,?,?,?,?,?)").run(
    id,
    sessionId,
    role,
    content,
    JSON.stringify(sources),
    createdAt,
    scope,
    modelId,
  );
  return { id, sessionId, role, content, sources, createdAt, scope, modelId };
}
const busy = new Set();
let importing = false;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  const json = (data, code = 200) => {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify(code === 200 ? { data } : { error: { message: data } }),
    );
  };
  const send = (event, data) =>
    res.write("event: " + event + "\ndata: " + JSON.stringify(data) + "\n\n");
  const ctl = new AbortController();
  res.on("close", () => ctl.abort());
  try {
    const method = req.method;
    if (
      (desktopKey && req.headers["x-wenqi-session"] !== desktopKey) ||
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== origin) ||
      (["cross-site", "same-site"].includes(req.headers["sec-fetch-site"]) &&
        !(
          method === "GET" &&
          req.url === "/" &&
          req.headers["sec-fetch-mode"] === "navigate"
        )) ||
      (method !== "GET" && req.headers.origin !== origin)
    )
      return json("仅限本机同源访问", 403);
    const { pathname: p, searchParams: params } = new URL(req.url, origin);
    if (
      method === "GET" &&
      (p === "/" || /^\/assets\/[\w.-]+\.(js|css|svg)$/.test(p))
    ) {
      const file = p === "/" ? "local.html" : p.slice(1);
      const body = await readFile(
        new URL("../dist-local/" + file, import.meta.url),
      );
      res.writeHead(200, { "Content-Type": types[file.split(".").pop()] });
      return res.end(body);
    }
    if (p === "/v1/health") return json({ app: "paper-local", ready: true });
    if (!desktopKey && p === "/v1/stop" && method === "POST") {
      if (busy.size || importing) return json("还有任务运行，请稍后再试", 409);
      json({ ok: true });
      server.close(() => {
        db.close();
      });
      return;
    }
    if (p === "/v1/files" && method === "GET") return json(files());
    if (p === "/v1/files" && method === "POST") {
      if (importing) return json("其他文件正在解析，请稍后重试", 409);
      importing = true;
      try {
        const name = (params.get("name") || "").replace(/[/\\\x00-\x1f]/g, "_");
        if (!name || name.length > 260) throw Error("文件名无效");
        return json(
          await ingest(
            name,
            await read(req, 100 * 1024 ** 2),
            checkedFolder(params.get("folder")),
          ),
        );
      } finally {
        importing = false;
      }
    }
    const body = ["POST", "PATCH"].includes(method)
      ? JSON.parse((await read(req)).toString() || "{}")
      : {};
    if (p === "/v1/folders" && method === "GET") return json(folders());
    if (p === "/v1/folders" && method === "POST")
      return json(saveFolder(body.name, body.id));
    if (p === "/v1/folders" && method === "DELETE") {
      removeFolder(params.get("id"));
      return json({ ok: true });
    }
    if (p === "/v1/filter" && method === "GET")
      return json(searchFiles(params.get("folder"), params.get("q") || ""));
    if (p === "/v1/models" && method === "POST") return json(saveModel(body));
    if (p === "/v1/models" && method === "DELETE")
      return json(deleteModel(params.get("id")));
    const file = p.match(/^\/v1\/files\/([\da-f-]+)(\/original|\/chunks)?$/);
    if (file) {
      const f = getFile(file[1]);
      if (!f) return json("该文件已删除", 404);
      if (method === "GET" && file[2] === "/original") {
        const bytes = db
          .prepare("SELECT bytes FROM originals WHERE id=?")
          .get(f.id).bytes;
        const disposition =
          types[f.ext] && !params.has("download") ? "inline" : "attachment";
        res.writeHead(200, {
          "Content-Type": types[f.ext] || "application/octet-stream",
          "Content-Disposition":
            disposition +
            "; filename*=UTF-8''" +
            encodeURIComponent(f.name).replace(/'/g, "%27"),
          "Content-Length": bytes.length,
        });
        return res.end(bytes);
      }
      if (method === "GET" && file[2] === "/chunks") return json(readChunks(f));
      if (method === "PATCH") {
        db.prepare("UPDATE files SET active=?,review=? WHERE id=?").run(
          Number(!!(body.active ?? f.active)),
          Number(!!(body.review ?? f.review)),
          f.id,
        );
        return json({ ok: true });
      }
      if (method === "DELETE") {
        remove(f.id);
        return json({ ok: true });
      }
    }
    if (p === "/v1/settings" && method === "GET") return json(status());
    if (p === "/v1/settings" && method === "POST") return json(save(body));
    if (p === "/v1/test" && method === "POST")
      return json(await test(body, ctl.signal));
    if (p === "/v1/chat/sessions") {
      if (method === "GET")
        return json(
          db
            .prepare(
              "SELECT s.*,(SELECT COUNT(*) FROM messages WHERE sessionId=s.id) AS messageCount FROM sessions s ORDER BY COALESCE((SELECT MAX(createdAt) FROM messages WHERE sessionId=s.id),s.createdAt) DESC",
            )
            .all(),
        );
      if (method === "POST") {
        const id = randomUUID(),
          createdAt = new Date().toISOString(),
          title = String(body.title || "新对话").slice(0, 90);
        db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
          id,
          title,
          createdAt,
        );
        return json({ id, title, createdAt, messageCount: 0 });
      }
    }
    const route = p.match(
      /^\/v1\/chat\/sessions\/([\da-f-]+)(\/messages|\/completions)?$/,
    );
    if (route) {
      const id = route[1];
      if (!db.prepare("SELECT id FROM sessions WHERE id=?").get(id))
        return json("对话不存在", 404);
      if (method === "GET" && route[2] === "/messages")
        return json(messages(id));
      if (busy.has(id)) return json("该对话正在生成中", 409);
      if (method === "DELETE") {
        db.prepare("DELETE FROM sessions WHERE id=?").run(id);
        return json({ id });
      }
      if (method === "POST" && route[2] === "/completions") {
        const q = String(body.content || "").trim();
        if (!q || q.length > 6000) throw Error("问题长度应在 1 至 6000 字之间");
        busy.add(id);
        try {
          if (!Array.isArray(body.folderIds))
            throw Error("请刷新页面后重新选择知识库");
          const folderIds = [
            ...new Set(body.folderIds.map(checkedFolder)),
          ].sort();
          const scope = JSON.stringify(folderIds);
          const modelId = body.modelId || "";
          const cfg = resolveModel(modelId);
          // Context ends at the most recent change of library selection.
          const history = messages(id);
          const past = history.slice(
            history.findLastIndex((m) => m.scope !== scope) + 1,
          );

          res.writeHead(200, {
            "Content-Type": "text/event-stream; charset=utf-8",
          });
          send("message.started", {
            userMessage: add(id, "user", q, [], scope, modelId),
          });
          const { content, sources } = await answer(
            q,
            past,
            send,
            ctl.signal,
            folderIds,
            cfg,
          );
          send("message.completed", {
            assistantMessage: add(
              id,
              "assistant",
              content,
              sources,
              scope,
              modelId,
            ),
          });
          return res.end();
        } finally {
          busy.delete(id);
        }
      }
    }
    json("路径不存在", 404);
  } catch (e) {
    if (res.headersSent) {
      send("message.failed", { message: "处理失败，请重试" });
      res.end();
    } else
      json(
        e.message === "fetch failed"
          ? "接口连接失败，请检查地址和网络"
          : e.message,
        400,
      );
  }
});
server.on("error", (e) => {
  if (desktopKey && e.code === "EADDRINUSE" && port !== 0) {
    server.listen(0, "127.0.0.1");
    return;
  }
  console.error(
    e.code === "EADDRINUSE" ? "端口已被占用，请检查已有窗口。" : e.message,
  );
  process.exitCode = 1;
});
if (desktopKey) {
  // The desktop window owns the other end of this pipe.
  process.stdin.once("end", () => process.exit(0));
  process.stdin.resume();
}
server.listen(port, "127.0.0.1", () => {
  host = "127.0.0.1:" + server.address().port;
  origin = "http://" + host;
  if (desktopKey) return console.log(origin);
  console.log(
    "文栖 · 本地文献助手  " + origin + "\n关闭此窗口或按 Ctrl+C 停止服务。",
  );
});
