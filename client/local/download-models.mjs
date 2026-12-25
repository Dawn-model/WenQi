import { createHash } from "node:crypto";
import { createReadStream, mkdirSync, renameSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const root = fileURLToPath(new URL("../../local-models/", import.meta.url));
const files = [
  [
    "e5-int8.onnx",
    "Xenova/multilingual-e5-small",
    "761b726dd34fb83930e26aab4e9ac3899aa1fa78",
    "onnx/model_int8.onnx",
    "4d24e2bc01a447951524466ef533e52944bf48509e6552810bcee1a2711cb02c",
  ],
  [
    "rank.onnx",
    "cross-encoder/mmarco-mMiniLMv2-L12-H384-v1",
    "1427fd652930e4ba29e8149678df786c240d8825",
    "onnx/model_quint8_avx2.onnx",
    "6c2513767fb63d008a4377bef7a7a3555433d9436342bb53e35a3a72ffc52d4b",
  ],
  [
    "e5.json",
    "Xenova/multilingual-e5-small",
    "761b726dd34fb83930e26aab4e9ac3899aa1fa78",
    "tokenizer.json",
    "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
  ],
  [
    "rank.json",
    "cross-encoder/mmarco-mMiniLMv2-L12-H384-v1",
    "1427fd652930e4ba29e8149678df786c240d8825",
    "tokenizer.json",
    "62c24cdc13d4c9952d63718d6c9fa4c287974249e16b7ade6d5a85e7bbb75626",
  ],
];
async function verified(path, checksum) {
  if (!existsSync(path)) return false;
  const hash = createHash("sha256");
  for await (const bytes of createReadStream(path)) hash.update(bytes);
  return hash.digest("hex") === checksum;
}
mkdirSync(root, { recursive: true });
await Promise.all(
  files.map(async ([name, model, rev, resource, hash]) => {
    const dest = join(root, name);
    if (await verified(dest, hash)) return console.log(name, "verified");
    if (process.argv.includes("--verify-only")) {
      console.error("Missing or damaged file:", name);
      process.exitCode = 1;
      return;
    }
    for (const url of [
      "https://huggingface.co/" + model + "/resolve/" + rev + "/" + resource,
      "https://hf-mirror.com/" + model + "/resolve/main/" + resource,
    ]) {
      try {
        console.log("Downloading", url);
        await promisify(execFile)(
          "curl.exe",
          [
            "-fLsS",
            "--proto",
            "=https",
            "--connect-timeout",
            "15",
            "--max-time",
            "480",
            "--speed-limit",
            "1000",
            "--speed-time",
            "45",
            "--retry",
            "1",
            "-o",
            dest + ".part",
            url,
          ],
          { windowsHide: true },
        );
        if (!(await verified(dest + ".part", hash)))
          throw Error("SHA256 mismatch");
        renameSync(dest + ".part", dest);
        return console.log(name, "OK");
      } catch (e) {
        console.error(name, e.stderr || e.message);
      }
    }
    process.exitCode = 1;
  }),
);
