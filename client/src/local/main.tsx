import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Library,
  SquarePen,
  MessageSquare,
  Settings as Gear,
  PanelLeft,
  ArrowUp,
  Square,
  Trash2,
  LoaderCircle,
  ArrowUpRight,
  Quote,
  ChevronRight,
  X,
  Copy,
  Check,
} from "lucide-react";
import { requestApi, type ChatMessage, type ChatSession } from "../api";
import {
  loadChatSessions,
  loadSessionMessages,
  removeChatSession,
} from "../workservice/chatWorkservice";
import { useChatSubmit } from "../hooks/useChatSubmit";
import ChatMarkdown from "../components/chat/ChatMarkdown";
import {
  Detail,
  Preferences,
  original,
  write,
  type Tab,
  type Folder,
  type Doc,
  type Settings,
} from "./Panels";
import { LibraryView, Pickers } from "./Library";
import { modelHelp, noChat } from "./modelHelp";
import "./styles.css";
function selection(folders: Folder[], stored: string | null) {
  if (stored === null)
    return folders.some((f) => f.id === "legacy") ? ["legacy"] : [];
  try {
    const ids = JSON.parse(stored);
    return folders.filter((f) => ids.includes(f.id)).map((f) => f.id);
  } catch {
    return [];
  }
}
function App() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [settings, configure] = useState<Settings>();
  const [library, showLibrary] = useState(false);
  const [prefs, showPrefs] = useState<Tab | null>(null);
  const [folder, openFolder] = useState("");
  const [folders, setFolders] = useState<Folder[]>([]);
  const [modelId, setModel] = useState("");
  const [folderIds, setScope] = useState<string[]>([]);
  const [ready, init] = useState(false);
  function choose(ids: string[]) {
    setScope(ids);
    localStorage.setItem("wenqi.folders", JSON.stringify(ids));
  }
  function model(id: string) {
    setModel(id);
    localStorage.setItem("wenqi.model", id);
  }
  function apply(s: Settings) {
    configure(s);
    document.documentElement.dataset.theme = s.dark ? "dark" : "light";
    if (modelId && !s.models.some((m) => m.id === modelId)) model("");
  }
  async function reload() {
    const data = await requestApi<Folder[]>("/folders");
    setFolders(data);
    const ids = selection(data, localStorage.getItem("wenqi.folders"));
    choose(ids);
    await refresh();
  }
  const [detail, showDetail] = useState("");
  const [menu, setMenu] = useState(window.innerWidth > 780);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorMessage] = useState<string | null>(null);
  const [upload, setUpload] = useState("");
  const [toast, notify] = useState("");
  const [drag, dragging] = useState(false);
  const [copied, copy] = useState("");
  const [loadingChat, reading] = useState(false);
  const text = useRef<HTMLTextAreaElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);
  const { handleSubmit, stop } = useChatSubmit({
    options: { modelId, folderIds },
    activeSessionId,
    draft,
    isLoading,
    setActiveSessionId,
    setSessions,
    setMessages,
    setDraft,
    setIsLoading,
    setErrorMessage,
  });
  const refresh = () => requestApi<Doc[]>("/files").then(setDocs);
  const fail = (e: unknown) => setErrorMessage((e as Error).message);
  useEffect(() => {
    Promise.all([
      reload(),
      loadChatSessions().then(setSessions),
      requestApi<Settings>("/settings").then((s) => {
        apply(s);
        model(
          s.models.find((m) => m.id === localStorage.getItem("wenqi.model"))
            ?.id || "",
        );
      }),
    ])
      .then(() => init(true))
      .catch(fail);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => notify(""), 4500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    const size = window.matchMedia("(max-width:780px)");
    const resize = () => setMenu(!size.matches);
    size.addEventListener("change", resize);
    return () => size.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    const conversation = bottom.current?.parentElement;
    const question = conversation?.querySelectorAll<HTMLElement>(".question");
    if (question?.length)
      question[question.length - 1].scrollIntoView({ block: "start" });
  }, [messages.length, library]);
  useEffect(() => {
    if (text.current) {
      text.current.style.height = "auto";
      text.current.style.height =
        Math.min(160, text.current.scrollHeight) + "px";
    }
  }, [draft, library, activeSessionId]);
  const compact = () => {
    if (window.innerWidth <= 780) setMenu(false);
  };
  const doc = docs.find((d) => d.id === detail);
  const locked = isLoading || loadingChat || !ready;
  const currentModel = settings?.models.find((m) => m.id === modelId);
  const home = !activeSessionId && !messages.length;
  function newChat(value = "") {
    if (locked) return;
    compact();
    showLibrary(false);
    setActiveSessionId(null);
    setMessages([]);
    setDraft(value);
    setErrorMessage(null);
    setTimeout(() => text.current?.focus(), 40);
  }
  async function submit() {
    if (locked || submitting.current || !draft.trim()) return;
    if (!modelId && !folderIds.length) {
      notify("请先选择知识库或模型");
      return;
    }
    submitting.current = true;
    try {
      await handleSubmit();
    } finally {
      submitting.current = false;
    }
    text.current?.focus();
  }
  async function openChat(id: string) {
    if (locked) return;
    compact();
    reading(true);
    try {
      const data = await loadSessionMessages(id);
      showLibrary(false);
      setActiveSessionId(id);
      setMessages(data);
      const last = data[data.length - 1];
      if (last?.scope) choose(selection(folders, last.scope));
      if (last)
        model(settings?.models.find((m) => m.id === last.modelId)?.id || "");
      setDraft("");
      setErrorMessage(null);
    } catch (e) {
      fail(e);
    } finally {
      reading(false);
    }
  }
  async function eraseChat(id: string) {
    if (locked || !confirm("删除这段对话和其中保存的摘录？")) return;
    try {
      await removeChatSession(id);
      setSessions((s) => s.filter((i) => i.id !== id));
      if (id === activeSessionId) newChat();
    } catch (e) {
      fail(e);
    }
  }
  async function uploadFiles(list: File[]) {
    if (!folder || upload || !list.length) return;
    let added = 0,
      duplicate = 0;
    const errors = [];
    setErrorMessage(null);
    for (const [i, f] of list.entries()) {
      setUpload("正在入库 " + (i + 1) + " / " + list.length + "  " + f.name);
      try {
        if (f.size > 104857600) throw Error("超过 100 MB");
        const result = await requestApi<{ duplicate?: boolean }>(
          "/files?folder=" + folder + "&name=" + encodeURIComponent(f.name),
          { method: "POST", body: f },
        );
        if (result.duplicate) duplicate++;
        else added++;
      } catch (e) {
        errors.push(f.name + " · " + (e as Error).message);
      }
    }
    await refresh().catch(fail);
    setUpload("");
    if (errors.length) setErrorMessage(errors.slice(0, 5).join("\n"));
    notify(
      "新增 " +
        added +
        " 份文献" +
        (duplicate ? "，已跳过 " + duplicate + " 份重复文件" : "") +
        (errors.length ? "，失败 " + errors.length + " 份" : ""),
    );
  }
  async function update(d: Doc, patch?: Partial<Doc>) {
    if (
      !patch &&
      !confirm(
        "从知识库删除《" +
          d.name +
          "》的副本和索引？原文件不受影响，已有对话摘录会保留。",
      )
    )
      return;
    try {
      await write("/files/" + d.id, patch, patch ? "PATCH" : "DELETE");
      await refresh();
    } catch (e) {
      fail(e);
    }
  }

  const goLibrary = () => {
    showLibrary(true);
    openFolder("");
    compact();
  };
  const composer = (
    <div className="composer">
      <textarea
        ref={text}
        rows={2}
        maxLength={6000}
        aria-label="提问"
        placeholder="输入你的问题…"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="row">
        <Pickers
          folders={folders}
          models={settings?.models.filter((m) => m.kind === "chat") || []}
          retrieval={
            (settings?.mode === "hybrid"
              ? "混合检索"
              : settings?.mode === "vector"
                ? "向量检索"
                : "BM25") + (settings?.rerankId ? " + 重排序" : "")
          }
          modelId={modelId}
          folderIds={folderIds}
          model={model}
          choose={choose}
          manage={goLibrary}
          settings={() => showPrefs("模型管理")}
          locked={locked}
        />
        <button
          className="send"
          title={isLoading ? "停止" : "发送"}
          onClick={isLoading ? stop : submit}
          disabled={!isLoading && (!draft.trim() || locked)}
        >
          {isLoading ? (
            <Square fill="currentColor" style={{ width: 13 }} />
          ) : (
            <ArrowUp />
          )}
        </button>
      </div>
      <small className="modelHelp chatHelp" aria-live="polite">
        {currentModel ? modelHelp(currentModel) : noChat}
      </small>
    </div>
  );
  return (
    <div
      className={"app" + (menu ? " expanded" : "")}
      onDragOver={(e) => {
        e.preventDefault();
        if (library && folder) dragging(true);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragging(false);
        if (library && folder) uploadFiles(Array.from(e.dataTransfer.files));
      }}
    >
      {menu && <div className="curtain" onClick={() => setMenu(false)} />}
      <aside>
        <div className="brand">
          <BookOpen />
          文栖
          <button
            className="icon"
            title="收起侧栏"
            onClick={() => setMenu(false)}
          >
            <PanelLeft />
          </button>
        </div>
        <button
          className={"nav" + (home && !library ? " chosen" : "")}
          onClick={() => newChat()}
          disabled={locked}
        >
          <SquarePen />
          新对话
        </button>
        <button
          className={"nav" + (library ? " chosen" : "")}
          onClick={goLibrary}
        >
          <Library />
          知识库
        </button>
        <div className="history">历史对话</div>
        <div className="sessions">
          {sessions.map((s) => (
            <div
              className={
                "row session" +
                (s.id === activeSessionId && !library ? " chosen" : "")
              }
              key={s.id}
            >
              <button
                className="chatlink"
                disabled={locked}
                onClick={() => openChat(s.id)}
              >
                <MessageSquare />
                <span className="truncate">{s.title}</span>
              </button>
              <button
                className="icon danger"
                disabled={locked}
                onClick={() => eraseChat(s.id)}
                title="删除对话"
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>

        <button
          className="settings icon"
          aria-label="设置"
          title="设置"
          onClick={() => {
            compact();
            showPrefs("通用");
          }}
        >
          <Gear />
        </button>
      </aside>
      <main>
        {!menu && (
          <button
            className="icon expand"
            title="展开侧栏"
            onClick={() => setMenu(true)}
          >
            <PanelLeft />
          </button>
        )}
        {error && (
          <div className="error row">
            <span>{error}</span>
            <button onClick={() => setErrorMessage(null)}>
              <X />
            </button>
          </div>
        )}
        {library ? (
          <LibraryView
            key={folder}
            folders={folders}
            folder={folder}
            open={openFolder}
            docs={docs}
            back={() => showLibrary(false)}
            reload={reload}
            view={showDetail}
            update={update}
            upload={uploadFiles}
            busy={!!upload}
          />
        ) : home ? (
          <div className="home">
            <h1>
              {settings?.name ? settings.name + "，" : ""}今天想读点什么？
            </h1>
            {composer}
          </div>
        ) : (
          <>
            <div className="scroll">
              <div className="conversation">
                {messages.map((m) =>
                  m.role === "user" ? (
                    <div className="question" key={m.id}>
                      {m.content}
                    </div>
                  ) : (
                    <section className="answer" key={m.id}>
                      <div className="row">
                        <span className="logo">
                          <BookOpen />
                        </span>
                        <b>文栖</b>
                        {m.content && (
                          <button
                            className="icon"
                            title="复制回答"
                            onClick={() =>
                              navigator.clipboard
                                .writeText(
                                  m.content +
                                    "\n" +
                                    (m.sources || [])
                                      .map(
                                        (s) =>
                                          s.fileName +
                                          " " +
                                          location.origin +
                                          original(s.fileId!, s.pageNumber),
                                      )
                                      .join("\n"),
                                )
                                .then(() => {
                                  copy(m.id);
                                  setTimeout(() => copy(""), 1600);
                                })
                                .catch(fail)
                            }
                          >
                            {copied === m.id ? <Check /> : <Copy />}
                          </button>
                        )}
                      </div>
                      {m.content ? (
                        <div className="markdown">
                          <ChatMarkdown content={m.content} />
                        </div>
                      ) : (
                        <div className="thinking">
                          <LoaderCircle className="spin" />
                          {m.progress || "正在检索与整理…"}
                        </div>
                      )}
                      {!!m.sources?.length && (
                        <div className="refs">
                          <div className="row">
                            <Quote />
                            相关文献 · {m.sources.length}{" "}
                            {m.sources[0]?.method && (
                              <span className="hint">
                                {m.sources[0].method}
                              </span>
                            )}
                          </div>
                          {m.sources.map((s, i) => (
                            <div className="source" key={s.fileId}>
                              {docs.some((d) => d.id === s.fileId) ? (
                                <a
                                  href={original(s.fileId!, s.pageNumber)}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <span>[{i + 1}]</span>
                                  {s.fileName}
                                  <ArrowUpRight />
                                </a>
                              ) : (
                                <b>{s.fileName}（已删除）</b>
                              )}
                              <p>{s.snippet}</p>
                              <button
                                disabled={!docs.some((d) => d.id === s.fileId)}
                                onClick={() => showDetail(s.fileId!)}
                              >
                                {folders.find((f) => f.id === s.folderId)?.name}{" "}
                                ·{" "}
                                {s.pageNumber
                                  ? "第 " + s.pageNumber + " 页 · "
                                  : ""}
                                片段 {(s.chunkIndex ?? 0) + 1}
                                <ChevronRight />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  ),
                )}
                <div ref={bottom} />
              </div>
            </div>

            <div className="dock">{composer}</div>
          </>
        )}
      </main>
      {settings && prefs && (
        <Preferences
          initial={settings}
          start={prefs}
          close={() => showPrefs(null)}
          saved={apply}
        />
      )}
      {doc && (
        <Detail
          doc={doc}
          close={() => showDetail("")}
          update={update}
          ask={() => {
            if (locked) return;
            showDetail("");
            choose([doc.folderId]);
            newChat("请总结《" + doc.name + "》的核心观点和研究方法。");
          }}
        />
      )}
      {(upload || toast) && (
        <div className="toast" role="status">
          {upload ? <LoaderCircle className="spin" /> : <Check />}
          <span className="truncate">{upload || toast}</span>
        </div>
      )}
      {drag && (
        <div className="drag" onDragLeave={() => dragging(false)}>
          松开以加入知识库
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
