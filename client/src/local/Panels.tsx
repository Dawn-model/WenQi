import { useState, useEffect, ReactNode } from "react";
import {
  ArrowUpRight,
  BookMarked,
  Download,
  Search,
  X,
  Check,
  LoaderCircle,
  UserRound,
  BookOpen,
  Bot,
  Plus,
  Sun,
  Moon,
  Pencil,
  Trash2,
  ArrowLeft,
  CircleHelp,
  Info,
  SlidersHorizontal,
  Layers,
  ListOrdered,
} from "lucide-react";
import { Help, About } from "./Guide";
import { modelHelp } from "./modelHelp";
import { requestApi } from "../api/httpClient";

export type Folder = { id: string; name: string };
export type Doc = {
  folderId: string;
  id: string;
  name: string;
  ext: string;
  size: number;
  pages: number | null;
  count: number;
  review: number;
  active: number;
  added: number;
};
type Kind = "chat" | "embedding" | "reranker";
const kinds = {
  chat: "对话模型",
  embedding: "向量模型",
  reranker: "重排序模型",
};
const paths = {
  chat: "/chat/completions",
  embedding: "/embeddings",
  reranker: "/rerank",
};
export type Model = {
  kind: Kind;
  id?: string;
  label: string;
  base: string;
  model: string;
  builtin?: boolean;
  ready?: boolean;
  hasKey?: boolean;
  key?: string;
  clearKey?: boolean;
};
export type Settings = {
  name: string;
  bio: string;
  profile: string;
  dark: boolean;
  agent: boolean;
  models: Model[];
  mode: "bm25" | "vector" | "hybrid";
  embeddingId: string;
  rerankId: string;
};
export const original = (id: string, page?: number | null) =>
  "/v1/files/" + id + "/original" + (page ? "#page=" + page : "");
export const write = <T,>(path: string, body: unknown, method = "POST") =>
  requestApi<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
export const fmt = (d: Doc) =>
  [
    d.pages ? d.pages + " 页" : "",
    d.count + " 个片段",
    d.size > 1048576
      ? (d.size / 1048576).toFixed(1) + " MB"
      : Math.ceil(d.size / 1024) + " KB",
  ]
    .filter(Boolean)
    .join("   ·   ");
export const DocIcon = ({ ext }: { ext: string }) => (
  <span className={"fileicon " + ext}>
    {ext === "docx" ? "DOC" : ext === "xlsx" ? "XLS" : ext.toUpperCase()}
  </span>
);

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [close]);
  return (
    <div
      className="veil"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="row heading">
          <strong>{title}</strong>
          <button className="icon" aria-label="关闭" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export type Tab =
  "通用" | "个人信息" | "阅读偏好" | "模型管理" | "检索设置" | "帮助" | "关于";
const sections = [
  { name: "通用", icon: Sun },
  { name: "个人信息", icon: UserRound },
  { name: "阅读偏好", icon: BookOpen },
  { name: "模型管理", icon: Bot },
  { name: "检索设置", icon: SlidersHorizontal },
  { name: "帮助", icon: CircleHelp },
  { name: "关于", icon: Info },
] as const;
const blank: Model = { kind: "chat", label: "", base: "", model: "", key: "" };
export function Preferences({
  initial,
  start,
  close,
  saved,
}: {
  initial: Settings;
  start: Tab;
  close: () => void;
  saved: (s: Settings) => void;
}) {
  const [tab, setTab] = useState<Tab>(start);
  const [s, set] = useState(initial);
  const [kind, chooseKind] = useState<Kind>("chat");
  const [origin, from] = useState<Tab>("模型管理");
  const add = (category: Kind) => {
    chooseKind(category);
    from(tab);
    setTab("模型管理");
    form({ ...blank, kind: category });
    report("");
  };
  const [edit, form] = useState<Model | null>(null);
  const [msg, report] = useState("");
  const [busy, wait] = useState(false);
  const patch = (data: Partial<Settings>) => {
    set({ ...s, ...data });
    report("");
  };
  async function perform(
    action: "settings" | "model" | "delete" | "test",
    data: Settings | Model,
  ) {
    if (busy) return;
    if (action === "settings") set(data as Settings);
    wait(true);
    report("");
    try {
      if (action === "test") {
        const res = await write<{ dimensions?: number }>("/test", data);
        report(
          res.dimensions
            ? "连接成功 · " + res.dimensions + " 维向量"
            : "连接成功",
        );
        return;
      }
      const prefs = action === "settings";
      // Save only the active tab. Editing a profile must never enable an API.
      const fields =
        tab === "检索设置"
          ? ["mode", "embeddingId", "rerankId"]
          : tab === "阅读偏好"
            ? ["profile"]
            : tab === "个人信息"
              ? ["name", "bio"]
              : ["dark", "agent"];
      const changes = Object.fromEntries(
        Object.entries(data).filter(([key]) => fields.includes(key)),
      );
      const result = await write<Settings>(
        prefs
          ? "/settings"
          : action === "delete"
            ? "/models?id=" + (data as Model).id
            : "/models",
        prefs ? changes : data,
        action === "delete" ? "DELETE" : "POST",
      );
      const next = { ...s, ...(prefs ? changes : {}), models: result.models };
      if (action === "delete") {
        if (s.embeddingId === (data as Model).id) {
          next.mode = "bm25";
          next.embeddingId = "";
        }
        if (s.rerankId === (data as Model).id) next.rerankId = "";
      }
      if (action === "model" && origin === "检索设置") {
        const added = result.models.find(
          (m) => !s.models.some((v) => v.id === m.id),
        );
        if (added?.kind === "embedding") next.embeddingId = added.id!;
        if (added?.kind === "reranker") next.rerankId = added.id!;
        setTab(origin);
      }
      set(next);
      saved(result);
      form(null);
      report(
        action === "model" && origin === "检索设置"
          ? "模型已添加，请保存检索设置。"
          : action === "delete"
            ? "已删除"
            : "已保存",
      );
    } catch (e) {
      if (action === "settings") set(s);
      report((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const change = (fields: Partial<Model>) => {
    if (edit) form({ ...edit, ...fields });
    report("");
  };
  const localVector = s.models.find(
    (m) => m.builtin && m.ready && m.kind === "embedding",
  );
  const localRank = s.models.find(
    (m) => m.builtin && m.ready && m.kind === "reranker",
  );
  const builtin = (id: string) =>
    s.models.some((m) => m.id === id && m.builtin);
  const remoteVector =
    s.mode !== "bm25" && !!s.embeddingId && !builtin(s.embeddingId);
  const remoteRank = !!s.rerankId && !builtin(s.rerankId);
  const persist = () => (
    <div className="row actions">
      {tab === "检索设置" && localVector && localRank && (
        <button
          className="back"
          onClick={() =>
            patch({
              mode: "hybrid",
              embeddingId: localVector.id,
              rerankId: localRank.id,
            })
          }
        >
          使用本机推荐配置
        </button>
      )}
      <button
        disabled={busy}
        className="primary"
        onClick={() => perform("settings", s)}
      >
        <Check />
        保存设置
      </button>
    </div>
  );
  return (
    <Modal title="设置" close={close}>
      <div className="settingsGrid">
        <nav>
          {sections.map((t) => (
            <button
              disabled={busy}
              key={t.name}
              className={tab === t.name ? "chosen" : ""}
              onClick={() => {
                setTab(t.name);
                from("模型管理");
                form(null);
                report("");
              }}
            >
              <t.icon />
              {t.name}
            </button>
          ))}
        </nav>
        <div className="form settingContent" key={tab + !!edit}>
          <h3>
            {edit ? (
              <button
                className="back"
                disabled={busy}
                onClick={() => {
                  form(null);
                  setTab(origin);
                  report("");
                }}
              >
                <ArrowLeft />
                {edit.id ? "编辑" : "添加"}
                {kinds[edit.kind]}
              </button>
            ) : (
              tab
            )}
          </h3>
          {tab === "帮助" && (
            <Help
              select={(preset) => {
                add(preset.kind);
                form(preset);
              }}
            />
          )}
          {tab === "关于" && <About />}
          {tab === "检索设置" && (
            <>
              <div className="strategy" role="radiogroup" aria-label="检索方式">
                {(
                  [
                    {
                      id: "bm25",
                      title: "关键词检索",
                      sub: "BM25 · 匹配具体术语和标题",
                    },
                    {
                      id: "vector",
                      title: "语义检索",
                      sub: "Embedding · 按含义匹配文献片段",
                    },
                    {
                      id: "hybrid",
                      title: "混合检索",
                      sub: "BM25 + Embedding · 用 RRF 合并排名",
                    },
                  ] as const
                ).map((t) => (
                  <label key={t.id}>
                    <input
                      type="radio"
                      name="mode"
                      checked={s.mode === t.id}
                      onChange={() =>
                        patch({
                          mode: t.id,
                          embeddingId: s.embeddingId || localVector?.id || "",
                        })
                      }
                    />
                    <span>
                      {t.title}
                      <small>{t.sub}</small>
                    </span>
                  </label>
                ))}
              </div>
              {s.mode !== "bm25" && (
                <div className="modelChoice">
                  <label htmlFor="embedding">向量模型</label>
                  <div className="row">
                    <select
                      id="embedding"
                      aria-describedby="embeddingHint"
                      value={s.embeddingId}
                      onChange={(e) => patch({ embeddingId: e.target.value })}
                    >
                      <option value="">请选择向量模型</option>
                      {s.models
                        .filter((m) => m.kind === "embedding")
                        .map((m) => (
                          <option
                            key={m.id}
                            value={m.id}
                            disabled={m.builtin && !m.ready}
                          >
                            {m.builtin
                              ? m.ready
                                ? "本机 · "
                                : "未安装 · "
                              : "API · "}
                            {m.label}
                          </option>
                        ))}
                    </select>
                    <button
                      className="outline"
                      onClick={() => add("embedding")}
                      title="添加向量模型"
                    >
                      <Plus />
                      自定义
                    </button>
                  </div>
                  <small
                    className="modelHelp"
                    id="embeddingHint"
                    aria-live="polite"
                  >
                    {modelHelp(
                      s.models.find((m) => m.id === s.embeddingId) ?? {
                        kind: "embedding",
                        model: "",
                      },
                    )}
                  </small>
                </div>
              )}
              <div className="modelChoice">
                <label htmlFor="reranker">重排序模型</label>
                <div className="row">
                  <select
                    id="reranker"
                    aria-describedby="rankHint"
                    value={s.rerankId}
                    onChange={(e) => patch({ rerankId: e.target.value })}
                  >
                    <option value="">关闭重排序</option>
                    {s.models
                      .filter((m) => m.kind === "reranker")
                      .map((m) => (
                        <option
                          key={m.id}
                          value={m.id}
                          disabled={m.builtin && !m.ready}
                        >
                          {m.builtin
                            ? m.ready
                              ? "本机 · "
                              : "未安装 · "
                            : "API · "}
                          {m.label}
                        </option>
                      ))}
                  </select>
                  <button
                    className="outline"
                    title="添加重排序模型"
                    onClick={() => add("reranker")}
                  >
                    <Plus />
                    自定义
                  </button>
                </div>
                <small className="modelHelp" id="rankHint" aria-live="polite">
                  {s.rerankId
                    ? modelHelp(
                        s.models.find((m) => m.id === s.rerankId) ?? {
                          kind: "reranker",
                          model: "",
                        },
                      )
                    : "保留初次检索的顺序，出结果更快。"}
                </small>
              </div>
              <p className="hint">
                {!remoteVector && !remoteRank ? (
                  "检索在本机完成，无需 API Key。只有选择对话模型后，才会将命中片段发给该模型。"
                ) : (
                  <>
                    {remoteVector
                      ? "自定义向量接口会收到文件名和分段原文，可能覆盖全文。"
                      : ""}
                    {remoteRank
                      ? "自定义重排序接口会收到检索文本和候选片段。"
                      : ""}
                    即使选了“无模型”，这些接口仍会调用，可能产生费用。
                  </>
                )}
              </p>
              {persist()}
            </>
          )}
          {tab === "通用" && (
            <>
              <label className="switchRow">
                <Moon />
                深色模式
                <input
                  type="checkbox"
                  checked={s.dark}
                  disabled={busy}
                  onChange={(e) =>
                    perform("settings", { ...s, dark: e.target.checked })
                  }
                />
              </label>
              <label className="switchRow">
                <Search />
                智能检索
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={s.agent}
                  onChange={(e) =>
                    perform("settings", { ...s, agent: e.target.checked })
                  }
                />
              </label>
              <p className="hint">
                同时选择模型和知识库时，让模型先分析问题、扩展检索词。每次提问会多调用一次接口。
              </p>
            </>
          )}
          {tab === "个人信息" && (
            <>
              <label>
                称呼
                <input
                  maxLength={50}
                  value={s.name}
                  onChange={(e) => patch({ name: e.target.value })}
                  placeholder="希望文栖怎么称呼你？"
                />
              </label>
              <label>
                个人简介
                <textarea
                  rows={4}
                  maxLength={500}
                  value={s.bio}
                  onChange={(e) => patch({ bio: e.target.value })}
                  placeholder="专业方向、研究经历、阅读基础…"
                />
              </label>
              <p className="hint">
                称呼仅用于本地问候。使用模型时，个人简介和阅读偏好会一并发送给所选接口。
              </p>
              {persist()}
            </>
          )}
          {tab === "阅读偏好" && (
            <>
              <label>
                关注主题与阅读习惯
                <textarea
                  rows={6}
                  maxLength={500}
                  value={s.profile}
                  onChange={(e) => patch({ profile: e.target.value })}
                  placeholder="例如，关注检索增强生成，优先推荐中文综述"
                />
              </label>
              <p className="hint">
                检索时参考主题词，对话模型还会结合你的阅读习惯。
              </p>
              {persist()}
            </>
          )}
          {tab === "模型管理" &&
            (!edit ? (
              <>
                <div className="modelTabs">
                  {(Object.keys(kinds) as Kind[]).map((k) => (
                    <button
                      key={k}
                      aria-pressed={kind === k}
                      onClick={() => {
                        chooseKind(k);
                        report("");
                      }}
                    >
                      {kinds[k]}
                    </button>
                  ))}
                </div>
                <div className="modelList">
                  {s.models
                    .filter((m) => m.kind === kind)
                    .map((m) => (
                      <div className="row modelRow" key={m.id}>
                        {kind === "chat" ? (
                          <Bot />
                        ) : kind === "embedding" ? (
                          <Layers />
                        ) : (
                          <ListOrdered />
                        )}
                        <div className="truncate">
                          <b>{m.label}</b>
                          <div className="hint truncate">
                            {m.builtin
                              ? m.ready
                                ? "本机运行 · 无需密钥"
                                : "缺少本机模型文件"
                              : m.model + " · " + new URL(m.base).hostname}
                          </div>
                          <small className="modelHelp">{modelHelp(m)}</small>
                        </div>
                        {m.builtin ? (
                          <button
                            className="outline builtTest"
                            disabled={busy || !m.ready}
                            onClick={() => perform("test", m)}
                          >
                            {busy ? "测试中…" : "测试模型"}
                          </button>
                        ) : (
                          <>
                            <button
                              className="icon"
                              title="编辑模型"
                              disabled={busy}
                              onClick={() => {
                                from("模型管理");
                                form({ ...m, key: "" });
                                report("");
                              }}
                            >
                              <Pencil />
                            </button>
                            <button
                              className="icon danger"
                              title="删除模型"
                              disabled={busy}
                              onClick={() => {
                                if (
                                  confirm(
                                    "删除模型「" + m.label + "」和保存的密钥？",
                                  )
                                )
                                  perform("delete", m);
                              }}
                            >
                              <Trash2 />
                            </button>
                          </>
                        )}
                      </div>
                    ))}
                  <button
                    className="outline"
                    onClick={() => {
                      add(kind);
                    }}
                  >
                    <Plus />
                    {kind === "chat" ? "添加模型" : "添加自定义" + kinds[kind]}
                  </button>
                </div>
                <p className="hint">
                  {kind === "chat"
                    ? "在对话框左下角切换。所选模型会收到问题、近期同范围对话、个人简介、偏好和命中文献片段。"
                    : "内置模型已可在「检索设置」中选择。只有使用其他服务时才需要添加自定义接口。"}
                </p>
              </>
            ) : (
              <>
                <label>
                  显示名称
                  <input
                    maxLength={60}
                    placeholder="可选，默认使用模型 ID"
                    value={edit.label}
                    onChange={(e) => change({ label: e.target.value })}
                  />
                </label>
                <label>
                  API 地址
                  <input
                    placeholder="https://api.example.com/v1"
                    value={edit.base}
                    onChange={(e) => change({ base: e.target.value })}
                  />
                </label>
                <label>
                  模型 ID
                  <input
                    placeholder="输入服务商提供的模型 ID"
                    value={edit.model}
                    onChange={(e) => change({ model: e.target.value })}
                  />
                  <small className="modelHelp" aria-live="polite">
                    {modelHelp(edit)}
                  </small>
                </label>
                <label>
                  API Key
                  <input
                    type="password"
                    autoComplete="off"
                    placeholder={
                      edit.hasKey && !edit.clearKey
                        ? "留空沿用已保存的密钥"
                        : "本机免密接口可留空"
                    }
                    value={edit.key}
                    onChange={(e) =>
                      change({ key: e.target.value, clearKey: false })
                    }
                  />
                </label>
                {edit.hasKey && (
                  <button
                    disabled={busy}
                    className="back"
                    onClick={() => change({ key: "", clearKey: true })}
                  >
                    {edit.clearKey ? "保存后清除" : "清除已有密钥"}
                  </button>
                )}
                <p className="hint">
                  {edit.kind === "reranker"
                    ? "使用 query、documents 和 top_n 格式的重排序接口。"
                    : "使用 OpenAI 兼容格式。"}
                  {edit.base.includes("{WorkspaceId}") &&
                    "请将 {WorkspaceId} 替换为百炼业务空间 ID。"}
                  地址会自动补齐 <code>{paths[edit.kind]}</code>。密钥通过当前
                  Windows 账户加密保存。
                </p>
                <div className="row actions">
                  <button
                    className="outline"
                    disabled={busy}
                    onClick={() => perform("test", edit)}
                  >
                    测试连接
                  </button>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => perform("model", edit)}
                  >
                    {busy ? <LoaderCircle className="spin" /> : <Check />}
                    保存模型
                  </button>
                </div>
              </>
            ))}
          {msg && (
            <p className="notice" role="status">
              {msg}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
type Chunk = { idx: number; page: number | null; body: string };
export function Detail({
  doc,
  close,
  update,
  ask,
}: {
  doc: Doc;
  close: () => void;
  update: (doc: Doc, patch: Partial<Doc>) => void;
  ask: () => void;
}) {
  const [chunks, set] = useState<Chunk[]>([]);
  const [q, search] = useState("");
  const [error, fail] = useState("");
  useEffect(() => {
    requestApi<Chunk[]>("/files/" + doc.id + "/chunks")
      .then(set)
      .catch((e) => fail(e.message));
  }, [doc.id]);
  const shown = chunks.filter((c) =>
    c.body.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <Modal title="文献详情" close={close}>
      <div className="form">
        <div className="docname">
          <DocIcon ext={doc.ext} />
          <b>{doc.name}</b>
        </div>
        <div className="hint">{fmt(doc)}</div>
        <div className="row tools">
          <a
            href={original(doc.id)}
            target="_blank"
            rel="noreferrer"
            className="outline"
          >
            <ArrowUpRight />
            打开原文
          </a>
          <a href={original(doc.id) + "?download=1"} className="outline">
            <Download />
            下载
          </a>
          <button
            className="outline"
            onClick={() => update(doc, { review: +!doc.review })}
          >
            <BookMarked />
            {doc.review ? "取消综述标记" : "标为综述"}
          </button>
          <button className="primary" disabled={!doc.active} onClick={ask}>
            提问
          </button>
        </div>
        <label className="search">
          <Search />
          <input
            placeholder="在文内搜索"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <div className="chunks">
          {error ||
            (!chunks.length
              ? "正在读取…"
              : !shown.length
                ? "没有匹配的片段"
                : "")}
          {shown.map((c) => (
            <article key={c.idx}>
              <a
                href={original(doc.id, c.page)}
                target="_blank"
                rel="noreferrer"
              >
                {c.page ? "第 " + c.page + " 页 · " : ""}片段 {c.idx + 1} ↗
              </a>
              <p>{c.body}</p>
            </article>
          ))}
        </div>
      </div>
    </Modal>
  );
}
