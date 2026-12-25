import { Tokenizer } from "@huggingface/tokenizers";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const sessions = new Map();
// Some Windows machines lack the VC++ libraries required by the native binding.
// Both backends read the exact same model files from disk.
const backend = await import("onnxruntime-node")
  .then((ort) => ({ ort, native: true }))
  .catch(async (error) => {
    if (
      ![
        "ERR_DLOPEN_FAILED",
        "MODULE_NOT_FOUND",
        "ERR_MODULE_NOT_FOUND",
      ].includes(error.code)
    )
      throw error;
    const ort = await import("onnxruntime-web");
    ort.env.wasm.numThreads = 1;
    return { ort, native: false };
  });
const { ort, native } = backend;
const resource = (file) =>
  fileURLToPath(new URL("../../local-models/" + file, import.meta.url));
async function load(name) {
  const json = JSON.parse(await readFile(resource(name + ".json"), "utf8"));
  const tokenizer = new Tokenizer(json, {});
  const path = resource(name === "e5" ? "e5-int8.onnx" : "rank.onnx");
  const session = await ort.InferenceSession.create(
    native ? path : await readFile(path),
    native
      ? {
          executionProviders: ["cpu"],
          intraOpNumThreads: 6,
          interOpNumThreads: 1,
          graphOptimizationLevel: "all",
          enableCpuMemArena: false,
          extra: { session: { "intra_op.allow_spinning": "0" } },
        }
      : { executionProviders: ["wasm"] },
  );
  return { session, tokenizer };
}
function runtime(name) {
  if (!sessions.has(name))
    sessions.set(
      name,
      load(name).catch((e) => {
        sessions.delete(name);
        throw e;
      }),
    );
  return sessions.get(name);
}
// Both tokenizers use XLM-R boundaries: <s> A </s> </s> B </s>.
function ids(tokenizer, text) {
  return tokenizer.encode(text, { add_special_tokens: false }).ids;
}
async function forward(session, rows) {
  const width = Math.max(...rows.map((row) => row.length));
  const size = width * rows.length;
  const input = new BigInt64Array(size).fill(1n),
    mask = new BigInt64Array(size);
  rows.forEach((row, r) =>
    row.forEach((token, j) => {
      input[r * width + j] = BigInt(token);
      mask[r * width + j] = 1n;
    }),
  );
  const tensor = (data) => new ort.Tensor("int64", data, [rows.length, width]);
  const feeds = { input_ids: tensor(input), attention_mask: tensor(mask) };
  if (session.inputNames.includes("token_type_ids"))
    feeds.token_type_ids = tensor(new BigInt64Array(size));
  const result = await session.run(feeds);
  return result[session.outputNames[0]];
}
export async function localEmbeddings(input, isQuery, signal) {
  const { tokenizer, session } = await runtime("e5");
  signal.throwIfAborted();
  const rows = input.map((text) => [
    0,
    ...ids(tokenizer, (isQuery ? "query: " : "passage: ") + text).slice(0, 510),
    2,
  ]);
  const tensor = await forward(session, rows);
  try {
    const [, width, dim] = tensor.dims;
    if (dim !== 384) throw Error("E5 输出维度异常");
    const data = tensor.data;
    return rows.map((tokens, b) => {
      const mean = new Array(dim).fill(0);
      for (let t = 0; t < tokens.length; t++) {
        const offset = (b * width + t) * dim;
        for (let d = 0; d < dim; d++) mean[d] += data[offset + d];
      }
      return mean.map((v) => v / tokens.length);
    });
  } finally {
    tensor.dispose();
  }
}
export async function localRerank(query, documents, signal) {
  const { session, tokenizer } = await runtime("rank");
  const q = ids(tokenizer, query).slice(0, 128);
  const ranked = [];
  for (let start = 0; start < documents.length; start += 5) {
    signal.throwIfAborted();
    const rows = documents
      .slice(start, start + 5)
      .map((text) => [
        0,
        ...q,
        2,
        2,
        ...ids(tokenizer, text).slice(0, 508 - q.length),
        2,
      ]);
    const logits = await forward(session, rows);
    try {
      if (
        logits.data.length !== rows.length ||
        !logits.data.every(Number.isFinite)
      )
        throw Error("重排序模型输出无效");
      logits.data.forEach((score, i) =>
        ranked.push({ score, index: start + i }),
      );
    } finally {
      logits.dispose();
    }
  }
  return ranked.sort((a, b) => b.score - a.score).map((item) => item.index);
}
