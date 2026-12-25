import { db, folders, catalog } from "./library.mjs";
import { prepareLocal, builtins, resolveModel } from "./model.mjs";
import { nearest } from "./hybrid.mjs";
prepareLocal();
const selected = folders().filter(
  (f) => !process.argv[2] || f.id === process.argv[2],
);
const files = selected.flatMap((f) => catalog(f.id));
const cfg = resolveModel(builtins[0].id, "embedding");
if (!cfg.builtin) throw Error("需要内置向量模型");
let previous = -1;
console.time("本地建库");
await nearest(
  cfg,
  "文献",
  files,
  (message) => {
    const n = Number(message.match(/\d+/)?.[0]);
    if (Math.floor(n / 200) !== previous) {
      previous = Math.floor(n / 200);
      console.log(message);
    }
  },
  new AbortController().signal,
);
console.log(
  files.length,
  "份文献",
  db.prepare("SELECT COUNT(*) n FROM embeddings WHERE modelId=?").get(cfg.id),
);
console.timeEnd("本地建库");
db.close();
