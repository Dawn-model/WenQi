import { useEffect, useState, useRef } from "react";
import {
  FolderPlus,
  Folder,
  ChevronRight,
  Plus,
  ArrowLeft,
  ArrowUpRight,
  Search,
  Power,
  Upload,
  Trash2,
  Pencil,
  Check,
  ChevronDown,
  LibraryBig,
  Bot,
  Settings2,
} from "lucide-react";
import {
  type Doc,
  type Folder as Collection,
  type Model,
  DocIcon,
  Modal,
} from "./Panels";
import { fmt, original, write } from "./documentUtils";
import { requestApi } from "../api/httpClient";
import { modelHelp, noChat } from "./modelHelp";

type LibraryProps = {
  folders: Collection[];
  docs: Doc[];
  folder: string;
  open: (id: string) => void;
  back: () => void;
  reload: () => Promise<void>;
  view: (id: string) => void;
  update: (d: Doc, patch?: Partial<Doc>) => void;
  upload: (files: File[]) => void;
  busy: boolean;
};
export function LibraryView({
  folders,
  docs,
  folder,
  open,
  back,
  reload,
  view,
  update,
  upload,
  busy,
}: LibraryProps) {
  const current = folders.find((f) => f.id === folder);
  const [edit, setEdit] = useState<Collection | null>(null);
  const [query, search] = useState(""),
    [ext, filetype] = useState(""),
    [filter, filterBy] = useState("");
  const [hits, match] = useState<string[] | null>(null);
  const [error, fail] = useState("");
  const [saving, wait] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const items = docs.filter((d) => d.folderId === folder);
  useEffect(() => {
    if (!query.trim() || !folder) {
      match(null);
      return;
    }
    let cancel = false;
    const timer = setTimeout(
      () =>
        requestApi<string[]>(
          "/filter?folder=" + folder + "&q=" + encodeURIComponent(query),
        )
          .then((ids) => {
            if (!cancel) match(ids);
          })
          .catch((e) => {
            if (!cancel) fail(e.message);
          }),
      180,
    );
    return () => {
      cancel = true;
      clearTimeout(timer);
    };
  }, [folder, query, docs]);
  const rows = items.filter(
    (d) =>
      (!ext || ext === d.ext) &&
      (!filter ||
        (filter === "综述"
          ? d.review
          : filter === "已启用"
            ? d.active
            : !d.active)) &&
      (!query.trim() || hits?.includes(d.id)),
  );
  async function save(del = false) {
    if (!edit || saving) return;
    if (del && !confirm("删除空知识库「" + edit.name + "」？")) return;
    wait(true);
    try {
      await write(
        del ? "/folders?id=" + edit.id : "/folders",
        edit,
        del ? "DELETE" : "POST",
      );
      await reload();
      setEdit(null);
      fail("");
      if (del) open("");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const create = (
    <button
      className="primary"
      onClick={() => {
        fail("");
        setEdit({ id: "", name: "" });
      }}
    >
      <FolderPlus />
      创建知识库
    </button>
  );
  const rename = (f: Collection) => (
    <button
      className="icon"
      title="重命名"
      onClick={() => {
        fail("");
        setEdit(f);
      }}
    >
      <Pencil />
    </button>
  );
  const pick = () => input.current?.click();
  return (
    <div className="scroll libraryScroll">
      <div className="library">
        {!!folders.length && (
          <button
            className="back"
            onClick={() => (current ? open("") : back())}
          >
            <ArrowLeft />
            {current ? "知识库" : "返回对话"}
          </button>
        )}
        {!folders.length ? (
          <div className="empty">{create}</div>
        ) : !current ? (
          <>
            <div className="row libTitle">
              <h1>知识库</h1>
              {create}
            </div>
            <div className="folderGrid">
              {folders.map((f) => (
                <div className="folder" key={f.id}>
                  <button onClick={() => open(f.id)} className="folderBody">
                    <Folder />
                    <b className="truncate">{f.name}</b>
                    <span>
                      {docs.filter((d) => d.folderId === f.id).length} 份文献
                    </span>
                  </button>
                  {rename(f)}
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="row libTitle">
              <h1 className="truncate">{current.name}</h1>
              {rename(current)}
              <button onClick={pick} disabled={busy} className="primary">
                <Upload />
                上传文献
              </button>
            </div>
            <input
              ref={input}
              hidden
              type="file"
              multiple
              accept=".pdf,.txt,.docx,.md,.csv,.xlsx"
              onChange={(e) => {
                upload(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
            <div className="row filters">
              <label className="search">
                <Search />
                <input
                  placeholder="搜索文件名或正文关键词"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select
                aria-label="文件类型"
                value={ext}
                onChange={(e) => filetype(e.target.value)}
              >
                <option value="">全部类型</option>
                {["pdf", "docx", "xlsx", "txt", "md", "csv"].map((t) => (
                  <option key={t} value={t}>
                    {t.toUpperCase()}
                  </option>
                ))}
              </select>
              <select
                aria-label="文献状态"
                value={filter}
                onChange={(e) => filterBy(e.target.value)}
              >
                <option value="">全部文献</option>
                {["综述", "已启用", "已停用"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            {!!items.length && (
              <p className="hint">
                显示 {rows.length} / {items.length} 份文献
              </p>
            )}
            {!items.length ? (
              <button className="drop" disabled={busy} onClick={pick}>
                <Upload />
                <b>点击上传或拖入文件</b>
                <span>PDF、DOCX、XLSX、TXT、MD、CSV · 单份上限 100 MB</span>
              </button>
            ) : !rows.length ? (
              <div className="blank">没有符合筛选条件的文献</div>
            ) : (
              rows.map((d) => (
                <div
                  className={"file row" + (d.active ? "" : " paused")}
                  key={d.id}
                >
                  <button
                    className="filename"
                    onClick={() => view(d.id)}
                    title={d.name}
                  >
                    <DocIcon ext={d.ext} />
                    <span className="truncate">{d.name}</span>
                    {!!d.review && <small>综述</small>}
                  </button>
                  <span className="meta">{fmt(d)}</span>
                  <button
                    className="toggle"
                    onClick={() => update(d, { active: +!d.active })}
                    title={d.active ? "停用，不参与检索" : "恢复检索"}
                  >
                    <Power />
                    {d.active ? "已启用" : "已停用"}
                  </button>
                  <a
                    href={original(d.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="icon"
                    title="打开原文"
                  >
                    <ArrowUpRight />
                  </a>
                  <button
                    className="icon danger"
                    onClick={() => update(d)}
                    title="删除文献"
                  >
                    <Trash2 />
                  </button>
                </div>
              ))
            )}
          </>
        )}
        {error && !edit && <p className="notice">{error}</p>}
        {edit && (
          <Modal
            title={edit.id ? "重命名知识库" : "创建知识库"}
            close={() => setEdit(null)}
          >
            <form
              className="form"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <label>
                知识库名称
                <input
                  maxLength={60}
                  autoFocus
                  placeholder="例如，论文精读"
                  value={edit.name}
                  onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                />
              </label>
              {error && <p className="notice">{error}</p>}
              <div className="row actions">
                {edit.id && !docs.some((d) => d.folderId === edit.id) && (
                  <button
                    type="button"
                    className="danger"
                    disabled={saving}
                    onClick={() => save(true)}
                  >
                    删除空知识库
                  </button>
                )}
                <button
                  className="primary"
                  disabled={saving || !edit.name.trim()}
                >
                  {edit.id ? "保存" : "创建"}
                </button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    </div>
  );
}

type PickerProps = {
  retrieval: string;
  folders: Collection[];
  models: Model[];
  modelId: string;
  folderIds: string[];
  model: (id: string) => void;
  choose: (ids: string[]) => void;
  manage: () => void;
  settings: () => void;
  locked: boolean;
};
export function Pickers({
  retrieval,
  folders,
  models,
  modelId,
  folderIds,
  model,
  choose,
  manage,
  settings,
  locked,
}: PickerProps) {
  const [popup, show] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const click = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) show("");
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") show("");
    };
    document.addEventListener("pointerdown", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", click);
      document.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    if (locked) show("");
  }, [locked]);
  const active = folders.filter((f) => folderIds.includes(f.id));
  const label =
    active.length > 1
      ? active.length + " 个知识库"
      : active[0]?.name || "选择知识库";
  const selected = models.find((m) => m.id === modelId)?.label || "无模型";
  return (
    <div className="pickers row" ref={ref}>
      <div className="picker">
        <button
          className="trigger"
          title="切换模型"
          aria-expanded={popup === "models"}
          disabled={locked}
          onClick={() => show(popup === "models" ? "" : "models")}
        >
          <Bot />
          <span className="truncate">{selected}</span>
          <ChevronDown />
        </button>
        {popup === "models" && (
          <div className="popup">
            {[
              { id: "", label: "无模型", model: "仅检索 · " + retrieval },
              ...models,
            ].map((m) => (
              <button
                key={m.id}
                role="menuitemradio"
                aria-checked={m.id === modelId}
                onClick={() => {
                  model(m.id!);
                  show("");
                }}
              >
                <div className="truncate">
                  <b>{m.label}</b>
                  <span className="modelHelp">
                    {m.id
                      ? modelHelp({ model: m.model, kind: "chat" })
                      : noChat + " " + m.model}
                  </span>
                </div>
                {m.id === modelId && <Check />}
              </button>
            ))}
            <button
              className="manage"
              onClick={() => {
                show("");
                settings();
              }}
            >
              <Settings2 />
              管理模型
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <div className="picker">
        <button
          className="trigger"
          title="选择知识库"
          aria-expanded={popup === "folders"}
          disabled={locked}
          onClick={() => show(popup === "folders" ? "" : "folders")}
        >
          <LibraryBig />
          <span className="truncate">{label}</span>
          <ChevronDown />
        </button>
        {popup === "folders" && (
          <div className="popup folderMenu">
            <div className="row menuHeading">
              知识库 · 可多选<button onClick={() => choose([])}>清空</button>
            </div>
            {folders.map((f) => (
              <button
                key={f.id}
                role="menuitemcheckbox"
                aria-checked={folderIds.includes(f.id)}
                onClick={() =>
                  choose(
                    folderIds.includes(f.id)
                      ? folderIds.filter((id) => id !== f.id)
                      : [...folderIds, f.id],
                  )
                }
              >
                <Folder />
                <span className="truncate">{f.name}</span>
                {folderIds.includes(f.id) && <Check />}
              </button>
            ))}
            <button
              className="manage"
              onClick={() => {
                show("");
                manage();
              }}
            >
              <Plus />
              {folders.length ? "管理知识库" : "创建知识库"}
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
