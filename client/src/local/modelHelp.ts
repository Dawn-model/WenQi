import type { Model } from "./Panels";

const guide: Record<string, string> = {
  "multilingual-e5-small":
    "在本机按意思找文献。用中文提问，也能找到用英文写的相关段落。",
  "mmarco-mminilmv2-l12-h384-v1":
    "在本机逐篇比较候选片段，把更切题的文献排到前面。会多花一点时间。",
  "baai/bge-m3": "按语义匹配多种语言的资料，适合在中英文论文中查同一概念。",
  "baai/bge-reranker-v2-m3":
    "逐一对照问题和中英文候选段落，优先显示直接回答问题的文献。",
  "qwen/qwen3-embedding-0.6b":
    "轻量向量模型，适合用一句话找用词不同、意思相近的段落。",
  "qwen/qwen3-reranker-0.6b":
    "轻量重排序模型，适合把同一主题下更贴近问题的文献往前排。",
  "qwen3-embedding:0.6b":
    "通过 Ollama 查找意思相近的段落。使用本机地址时，检索无需上传文献。",
  "jina-embeddings-v3":
    "把不同语言的提问和文献放在一起比较，适合跨语言查资料。",
  "jina-reranker-v3.5":
    "把多篇候选文献放在一起比较，适合从相似结果中挑出重点。",
  "rerank-v5.0-pro":
    "根据完整问题对候选段落重新评分，适合带有多个筛选条件的提问。",
  "qwen-plus": "通义千问对话模型，适合用中文梳理论点、概括论文和对比研究方法。",
  "text-embedding-v4": "通义向量模型，适合用自然语言查找不同表述的研究主题。",
  "deepseek-flash": "DeepSeek 对话模型，适合快速概括文献、解释术语和连续追问。",
  "gpt-4o-mini": "轻量对话模型，适合日常问答、提炼要点和中英文摘要。",
  "text-embedding-3-small":
    "轻量向量模型，适合给多篇文献建立索引，再按意思查找相关内容。",
};
const defaults = {
  chat: "根据你的提问和命中片段生成回答，可用于总结、对比和追问。",
  embedding:
    "把问题和原文转成可比较的数字，即使用词不同，也能按意思找到相关段落。",
  reranker: "再读一遍候选片段，把和问题更相关的文献排到前面。",
};
export const noChat = "只查文献、显示原文和出处，不生成回答。";
export function modelHelp(m: Pick<Model, "kind" | "model">) {
  const key = m.model.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(guide, key)
    ? guide[key]
    : defaults[m.kind];
}
