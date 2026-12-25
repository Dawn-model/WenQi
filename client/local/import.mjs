import { ingest, db, saveFolder, folders } from "./library.mjs";
import { extract } from "./extract.mjs";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const dir = process.argv[2];
if (!dir) throw Error("请提供 PDF 文件夹路径");
const name = process.argv[3] || "参考文献";
const folder = folders().find((f) => f.name === name) || saveFolder(name);
for (const f of readdirSync(dir).filter((s) => /\.pdf$/i.test(s))) {
  try {
    const result = await ingest(
      f,
      readFileSync(join(dir, f)),
      folder.id,
      extract,
    );
    console.log(
      result.duplicate ? "已存在" : result.review ? "综述" : "文献",
      result.count || "",
      f,
    );
  } catch (e) {
    console.error(f, e.message);
    process.exitCode = 1;
  }
}
db.close();
