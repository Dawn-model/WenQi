import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fork } from "node:child_process";

export const dataDir =
  process.env.LIBRARY_HOME ||
  fileURLToPath(new URL("../../local-data/", import.meta.url));
mkdirSync(dataDir, { recursive: true });
export const db = new DatabaseSync(path.join(dataDir, "library.sqlite"));
db.exec(
  "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;" +
    "CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, name TEXT, ext TEXT, size INTEGER, digest TEXT UNIQUE, pages INTEGER, count INTEGER, review INTEGER, active INTEGER DEFAULT 1, added INTEGER);" +
    "CREATE TABLE IF NOT EXISTS originals(id TEXT PRIMARY KEY REFERENCES files ON DELETE CASCADE, bytes BLOB);" +
    "CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,title TEXT,createdAt TEXT);" +
    "CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,sessionId TEXT REFERENCES sessions ON DELETE CASCADE,role TEXT,content TEXT,sources TEXT,createdAt TEXT);" +
    "CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY, json TEXT)",
);
export const files = () =>
  db
    .prepare(
      "SELECT id,name,ext,size,pages,count,review,active,added,folderId FROM files ORDER BY added DESC",
    )
    .all();
export const getFile = (id) =>
  db.prepare("SELECT * FROM files WHERE id=?").get(id);
export const catalog = (folderId) =>
  db
    .prepare(
      "SELECT id,name,review,folderId FROM files WHERE active=1 AND folderId=? ORDER BY name",
    )
    .all(folderId);
export const transaction = (fn) => {
  db.exec("BEGIN IMMEDIATE");
  try {
    const value = fn();
    db.exec("COMMIT");
    return value;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
};

// Each folder has its own FTS corpus, including its own BM25 statistics.
export function indexName(id) {
  if (id === "legacy") return "chunks";
  if (!/^[0-9a-f]{32}$/.test(id)) throw Error("无效的知识库");
  return "chunks_" + id;
}
transaction(() => {
  db.exec(
    "CREATE TABLE IF NOT EXISTS folders(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE COLLATE NOCASE); CREATE TABLE IF NOT EXISTS models(id TEXT PRIMARY KEY,label TEXT,base TEXT,model TEXT,credential TEXT)",
  );
  if (
    !db
      .prepare("pragma table_info(models)")
      .all()
      .some((c) => c.name === "kind")
  ) {
    db.exec("ALTER TABLE models ADD COLUMN kind TEXT NOT NULL DEFAULT 'chat'");
  }
  db.exec(
    "CREATE TABLE IF NOT EXISTS embeddings(modelId TEXT NOT NULL REFERENCES models ON DELETE CASCADE, fid TEXT NOT NULL REFERENCES files ON DELETE CASCADE, idx INTEGER NOT NULL, vector BLOB NOT NULL, PRIMARY KEY(modelId,fid,idx)) WITHOUT ROWID;CREATE INDEX IF NOT EXISTS embeddings_file ON embeddings(fid)",
  );
  if (
    !db
      .prepare("PRAGMA table_info(files)")
      .all()
      .some((c) => c.name === "folderId")
  ) {
    db.exec(
      "ALTER TABLE files ADD COLUMN folderId TEXT REFERENCES folders(id); ALTER TABLE messages ADD COLUMN scope TEXT; ALTER TABLE messages ADD COLUMN modelId TEXT; CREATE INDEX files_folder ON files(folderId)",
    );
    if (db.prepare("SELECT 1 FROM files LIMIT 1").get()) {
      db.exec(
        "INSERT INTO folders VALUES('legacy','参考文献'); UPDATE files SET folderId='legacy',digest='legacy:'||digest; UPDATE messages SET scope='[\"legacy\"]'",
      );
    }
  }
});
export function folders() {
  return db.prepare("SELECT id,name FROM folders ORDER BY rowid").all();
}
export function checkedFolder(id) {
  if (
    typeof id !== "string" ||
    !db.prepare("SELECT 1 FROM folders WHERE id=?").get(id)
  )
    throw Error("知识库不存在，请重新选择");
  return id;
}
export function saveFolder(value, existing) {
  const name = String(value || "").trim();
  if (!name || name.length > 60) throw Error("请输入 1 至 60 个字符的名称");
  const id = existing
    ? checkedFolder(existing)
    : randomUUID().replaceAll("-", "");
  if (db.prepare("SELECT 1 FROM folders WHERE name=? AND id<>?").get(name, id))
    throw Error("知识库名称已存在");
  transaction(() => {
    if (existing)
      db.prepare("UPDATE folders SET name=? WHERE id=?").run(name, id);
    else {
      db.prepare("INSERT INTO folders VALUES(?,?)").run(id, name);
      db.exec(
        "CREATE VIRTUAL TABLE " +
          indexName(id) +
          " USING fts5(fid UNINDEXED,idx UNINDEXED,page UNINDEXED,body UNINDEXED,title,terms)",
      );
    }
  });
  return { id, name };
}
export function removeFolder(id) {
  checkedFolder(id);
  transaction(() => {
    if (db.prepare("SELECT 1 FROM files WHERE folderId=?").get(id))
      throw Error("只能删除空知识库");
    db.exec("DROP TABLE " + indexName(id));
    db.prepare("DELETE FROM folders WHERE id=?").run(id);
  });
}
export const readChunks = (file) =>
  db
    .prepare(
      "SELECT page,body,idx FROM " +
        indexName(file.folderId) +
        " WHERE fid=? ORDER BY rowid",
    )
    .all(file.id);
export function searchFiles(id, q) {
  const index = indexName(checkedFolder(id));
  const terms = q.trim().toLowerCase().split(/\s+/).slice(0, 10);
  const hits = db.prepare(
    "SELECT fid FROM " +
      index +
      " WHERE instr(lower(body),?)>0 UNION SELECT id FROM files WHERE folderId=? AND instr(lower(name),?)>0",
  );
  const matches = terms.map(
    (t) => new Set(hits.all(t, id, t).map((h) => h.fid)),
  );
  return [...matches[0]].filter((fid) => matches.every((s) => s.has(fid)));
}
export function remove(id) {
  transaction(() => {
    db.prepare(
      "DELETE FROM " + indexName(getFile(id).folderId) + " WHERE fid=?",
    ).run(id);
    db.prepare("DELETE FROM files WHERE id=?").run(id);
  });
}
const stop = new Set(
  "the a an be or of to for in with is from by on it and this are at we as i have that which what how why do about can my me you please some recommend find show papers articles paper read".split(
    " ",
  ),
);
export function tokens(text) {
  const words =
    text
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{Script=Han}]+|[a-z0-9]+/gu) || [];
  const out = [];
  for (const w of words) {
    if (/^[a-z0-9]/.test(w)) {
      if (!stop.has(w) && w.length > 1) out.push(w);
    } else for (let i = 1; i < w.length; i++) out.push(w.slice(i - 1, i + 1));
  }
  return out;
}
const reviewRe =
  /综述|述评|研究进展|文献回顾|系统性回顾|\b(surveys?|reviews?|overview|meta.analysis)\b/i;
function parseAsync(bytes, ext) {
  return new Promise((resolve, reject) => {
    // Native PDF dependencies can crash the whole server even in a Worker.
    // Give each file a fresh process and wait for it to exit before indexing.
    const child = fork(new URL("./extract.mjs", import.meta.url), [ext], {
      execArgv: ["--max-old-space-size=512"],
      stdio: ["pipe", "ignore", "inherit", "ipc"],
      serialization: "advanced",
      windowsHide: true,
      timeout: 120000,
    });
    let result,
      inputFailed = false;
    child.once("message", (message) => {
      result = message;
    });
    child.on("error", () => reject(Error("无法启动文件解析进程")));
    // A parser that exits early can also close the input pipe mid-write.
    child.stdin?.on("error", () => {
      inputFailed = true;
    });
    child.once("close", (code) => {
      if (child.killed) reject(Error("解析超时，请拆分后上传"));
      else if (code !== 0 || inputFailed || !result)
        reject(Error("文件解析进程异常退出"));
      else if (result.error) reject(Error(result.error));
      else resolve(result);
    });
    child.stdin?.end(bytes);
  });
}
export async function ingest(name, bytes, folderId, parse = parseAsync) {
  checkedFolder(folderId);
  const ext = path.extname(name).slice(1).toLowerCase();
  if (!["pdf", "docx", "txt", "md", "csv", "xlsx"].includes(ext))
    throw Error("不支持该文件格式");
  if (!bytes.length || bytes.length > 100 * 1024 ** 2)
    throw Error("文件为空或超过 100 MB");
  const digest =
    folderId + ":" + createHash("sha256").update(bytes).digest("hex");
  const check = () =>
    db.prepare("SELECT id,name,active FROM files WHERE digest=?").get(digest);
  if (check()) return { ...check(), duplicate: true };
  const { chunks, pages } = await parse(bytes, ext);
  const clean = name.replaceAll("_", " ");
  const review = Number(
    reviewRe.test(clean) ||
      reviewRe.test(chunks[0].text.slice(0, 165)) ||
      /this (paper|article) (provides a .*?review|surveys|reviews)/i.test(
        chunks[0].text,
      ),
  );
  const id = randomUUID();
  return transaction(() => {
    if (check()) return { ...check(), duplicate: true };
    db.prepare("INSERT INTO files VALUES(?,?,?,?,?,?,?,?,1,?,?)").run(
      id,
      name,
      ext,
      bytes.length,
      digest,
      pages,
      chunks.length,
      review,
      Date.now(),
      folderId,
    );
    db.prepare("INSERT INTO originals VALUES(?,?)").run(id, bytes);
    const insert = db.prepare(
      "INSERT INTO " + indexName(folderId) + " VALUES(?,?,?,?,?,?)",
    );
    const title = tokens(path.parse(clean).name).join(" ");
    chunks.forEach(({ text, page }, index) =>
      insert.run(id, index, page, text, title, tokens(text).join(" ")),
    );
    return { id, name, review, count: chunks.length };
  });
}
