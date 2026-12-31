import { unzipSync, strFromU8 } from "fflate";
import { SaxesParser } from "saxes";
import { arrayBuffer } from "node:stream/consumers";
import { fileURLToPath } from "node:url";

function office(bytes, ext) {
  let remaining = 40 * 1024 ** 2;
  const zip = unzipSync(bytes, {
    filter(entry) {
      const wanted =
        ext === "docx"
          ? entry.name === "word/document.xml"
          : /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(entry.name);
      if (wanted && (remaining -= entry.originalSize) < 0)
        throw Error("解压后文档过大");
      return wanted;
    },
  });
  const strings = [],
    pages = [];
  for (const name of Object.keys(zip).sort((a, b) =>
    a.localeCompare(b, "en", { numeric: true }),
  )) {
    const xml = new SaxesParser();
    let line = "",
      cell = "",
      shared = false,
      read = false;
    xml.on("doctype", () => {
      throw Error("不支持含 DTD 的文档");
    });
    xml.on("opentag", ({ name, attributes }) => {
      if (name === "c") {
        shared = attributes.t === "s";
        cell = "";
      }
      if (["t", "w:t", "v"].includes(name)) read = true;
    });
    xml.on("text", (value) => {
      if (read) cell += value;
    });
    xml.on("closetag", ({ name: tag }) => {
      read = false;
      if (tag === "si") {
        strings.push(cell);
        cell = "";
      }
      if (tag === "c") line += (shared ? (strings[+cell] ?? "") : cell) + "\t";
      if (tag === "w:t") {
        line += cell;
        cell = "";
      }
      if (tag === "row" || tag === "w:p") line += "\n";
    });
    xml.write(strFromU8(zip[name])).close();
    if (!name.endsWith("sharedStrings.xml")) pages.push(line);
  }
  return pages;
}

async function parse(bytes, ext) {
  if (ext === "pdf") {
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const dir = fileURLToPath(
      new URL("../node_modules/pdfjs-dist/", import.meta.url),
    );
    const doc = await getDocument({
      data: new Uint8Array(bytes),
      cMapUrl: dir + "cmaps/",
      cMapPacked: true,
      standardFontDataUrl: dir + "standard_fonts/",
      isEvalSupported: false,
      verbosity: 0,
    }).promise;
    const pages = [];
    try {
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const { items } = await page.getTextContent();
        pages.push(
          items.map((t) => (t.str || "") + (t.hasEOL ? "\n" : " ")).join(""),
        );
        page.cleanup();
      }
    } finally {
      await doc.destroy();
    }
    return pages;
  }
  if (["docx", "xlsx"].includes(ext)) return office(bytes, ext);
  try {
    return [new TextDecoder("utf-8", { fatal: true }).decode(bytes)];
  } catch {
    return [new TextDecoder("gb18030").decode(bytes)];
  }
}

export async function extract(bytes, ext) {
  const pages = await parse(bytes, ext);
  const chunks = [];
  for (let i = 0; i < pages.length; i++) {
    const text = pages[i]
      .normalize("NFKC")
      .replaceAll("\0", "")
      .replace(/-\s*\n(?=[a-z])/g, "")
      .replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu, "")
      .replace(/\s+/g, " ")
      .trim();
    for (let pos = 0; pos < text.length; pos += 800) {
      chunks.push({
        page: ext === "pdf" ? i + 1 : null,
        text: text.slice(pos, pos + 950),
      });
      if (chunks.length > 15000) throw Error("文档过长，请拆分后上传");
      if (pos + 950 >= text.length) break;
    }
  }
  if (!chunks.length) throw Error("没有可提取的文字，扫描件请先做 OCR");
  return { chunks, pages: ext === "pdf" ? pages.length : null };
}
if (import.meta.main && process.send) {
  process.once("disconnect", () => process.exit(1));
  let result;
  try {
    const bytes = new Uint8Array(await arrayBuffer(process.stdin));
    result = await extract(bytes, process.argv[2]);
  } catch (e) {
    result = { error: e.message };
  }
  process.send(result, (error) => process.exit(error ? 1 : 0));
}
