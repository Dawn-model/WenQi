import { ArrowUpRight, ChevronDown, ArrowRight } from "lucide-react";
import type { Model } from "./Panels";
import { modelHelp } from "./modelHelp";

type Kind = Model["kind"];
type Provider = {
  name: string;
  base: string;
  setup: string;
  links: [string, string][];
  examples: [Kind, string][];
};
const categories = { chat: "对话", embedding: "向量", reranker: "重排序" };
const providers: Provider[] = [
  {
    name: "硅基流动 SiliconFlow",
    base: "https://api.siliconflow.cn/v1",
    setup:
      "登录国内站，打开「API 密钥」并新建密钥。先在模型广场确认账号可用的模型。想同时使用 BGE 向量和重排序时，请分别添加两次，同一账号的密钥可分别填写。",
    links: [
      ["申请密钥", "https://cloud.siliconflow.cn/account/ak"],
      ["上手指南", "https://docs.siliconflow.cn/docs/userguide/quickstart"],
      ["向量文档", "https://docs.siliconflow.cn/docs/api/embeddings-post"],
      ["重排序文档", "https://docs.siliconflow.cn/docs/api/rerank-post"],
    ],
    examples: [
      ["embedding", "BAAI/bge-m3"],
      ["reranker", "BAAI/bge-reranker-v2-m3"],
      ["embedding", "Qwen/Qwen3-Embedding-0.6B"],
      ["reranker", "Qwen/Qwen3-Reranker-0.6B"],
    ],
  },
  {
    name: "Ollama 本机运行",
    base: "http://127.0.0.1:11434/v1",
    setup:
      "安装并打开 Ollama，在 PowerShell 中执行 ollama pull qwen3-embedding:0.6b。完成后运行 ollama list 检查名称。保持 Ollama 运行，填入下方配置，API Key 留空。重排序可以继续用内置的 mMARCO。若修改了端口，请同步修改地址。",
    links: [
      ["Windows 下载", "https://ollama.com/download/windows"],
      ["模型页", "https://ollama.com/library/qwen3-embedding"],
      ["兼容接口", "https://docs.ollama.com/api/openai-embeddings"],
    ],
    examples: [["embedding", "qwen3-embedding:0.6b"]],
  },
  {
    name: "Jina AI",
    base: "https://api.jina.ai/v1",
    setup:
      "在 Jina 的 API Key 页面获取密钥，选下方一种或两种模型分别添加。请使用单向量文本接口。重排序模型可单独搭配文栖的本机向量模型。",
    links: [
      ["申请密钥", "https://jina.ai/api-key/"],
      ["向量文档", "https://jina.ai/embeddings/"],
      ["重排序文档", "https://jina.ai/reranker/"],
    ],
    examples: [
      ["embedding", "jina-embeddings-v3"],
      ["reranker", "jina-reranker-v3.5"],
    ],
  },
  {
    name: "Cohere",
    base: "https://api.cohere.com/v2",
    setup:
      "进入控制台的 API Keys 页面创建密钥。用 v2 地址添加重排序模型，按账号权限选择对应版本。搭配本机向量模型使用时，只有重排序这一步会向 Cohere 发送候选片段和检索文本。",
    links: [
      ["申请密钥", "https://dashboard.cohere.com/api-keys"],
      ["重排序文档", "https://docs.cohere.com/v2/reference/rerank"],
    ],
    examples: [["reranker", "rerank-v5.0-pro"]],
  },
  {
    name: "阿里云百炼 · 通义千问",
    base: "https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
    setup:
      "开通百炼后选择地域和业务空间，再创建 API Key。下方以北京为例。填入后务必把地址中的 {WorkspaceId} 连同大括号替换为业务空间 ID，其他地域请直接使用控制台给出的兼容接口地址。百炼原生排序接口格式不同，请另选重排序服务。",
    links: [
      ["创建密钥", "https://help.aliyun.com/zh/model-studio/get-api-key"],
      [
        "对话文档",
        "https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope",
      ],
      [
        "向量文档",
        "https://help.aliyun.com/zh/model-studio/text-embedding-synchronous-api",
      ],
    ],
    examples: [
      ["chat", "qwen-plus"],
      ["embedding", "text-embedding-v4"],
    ],
  },
  {
    name: "DeepSeek 深度求索",
    base: "https://api.deepseek.com",
    setup:
      "登录开放平台，在 API Keys 页面创建并复制密钥。使用下方对话配置，检查 API 账户余额，测试成功后保存。在聊天框左下角选中该模型，向量和重排序可保留本机默认值。",
    links: [
      ["申请密钥", "https://platform.deepseek.com/api_keys"],
      ["对话文档", "https://api-docs.deepseek.com/zh-cn/"],
    ],
    examples: [["chat", "deepseek-flash"]],
  },
  {
    name: "OpenAI",
    base: "https://api.openai.com/v1",
    setup:
      "在 API 平台选择项目并创建密钥，检查该项目的模型权限与 API 额度。对话和向量各自保存一份配置。只想生成回答时，仅需添加对话模型。",
    links: [
      ["申请密钥", "https://platform.openai.com/api-keys"],
      ["对话模型", "https://developers.openai.com/api/docs/models/gpt-4o-mini"],
      ["向量文档", "https://developers.openai.com/api/docs/guides/embeddings"],
    ],
    examples: [
      ["chat", "gpt-4o-mini"],
      ["embedding", "text-embedding-3-small"],
    ],
  },
];
export function Providers({
  q,
  select,
}: {
  q: string;
  select: (model: Model) => void;
}) {
  const title = "其他模型 · 接入教程与 API 地址";
  const matches = providers.filter((p) =>
    [
      title,
      p.name,
      p.setup,
      p.base,
      ...p.examples.flatMap(([k, m]) => [categories[k], k, m]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
  if (!matches.length) return null;
  return (
    <section className="providers">
      <h4>{title}</h4>
      <p className="hint">
        展开服务商，选择示例即可预填表单。不会自动发送请求或切换模型。
      </p>
      {matches.map((p) => (
        <details key={p.name}>
          <summary>
            {p.name}
            <small>
              {[...new Set(p.examples.map(([k]) => categories[k]))].join(" · ")}
            </small>
            <ChevronDown />
          </summary>
          <p>{p.setup}</p>
          <div className="providerLinks">
            {p.links.map(([label, url]) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                {label}
                <ArrowUpRight />
              </a>
            ))}
          </div>
          <div className="presetList">
            <div>
              API 基础地址<code>{p.base}</code>
            </div>
            {p.examples.map(([kind, model]) => (
              <button
                key={model}
                type="button"
                onClick={() =>
                  select({ kind, model, base: p.base, label: model, key: "" })
                }
              >
                <span>{categories[kind]}</span>
                <div className="presetInfo">
                  <code>{model}</code>
                  <small className="modelHelp">
                    {modelHelp({ model, kind })}
                  </small>
                </div>
                <b>
                  填入
                  <ArrowRight />
                </b>
              </button>
            ))}
          </div>
          <ol>
            <li>
              点「填入」，核对地址与模型 ID。云端服务需填写该平台的 API
              Key，勿加 Bearer 前缀。
            </li>
            <li>
              点击「测试连接」，成功后「保存模型」。模型开放范围和价格以服务商为准，测试也可能计费。
            </li>
            <li>
              {p.examples.some(([k]) => k === "chat")
                ? "对话模型在聊天框左下角切换。"
                : ""}
              {p.examples.some(([k]) => k !== "chat")
                ? "在「检索设置」选「混合检索」，选中刚保存的模型，再点「保存设置」。"
                : ""}
            </li>
          </ol>
          <p>
            启用云端向量模型可能发送整篇文献的分段原文，重排序会发送候选片段，对话模型会收到命中材料。请先用公开资料试用。
          </p>
        </details>
      ))}
    </section>
  );
}
