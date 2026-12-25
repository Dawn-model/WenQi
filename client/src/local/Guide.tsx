import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Mail,
  Github,
  Search,
} from "lucide-react";
import { useState } from "react";

import { Providers } from "./Providers";
import type { Model } from "./Panels";

const questions = [
  {
    section: "从第一篇文献开始",
    items: [
      [
        "第一次使用，要先买 API 吗？",
        "可以先免费在本机查文献。进入「知识库」，创建并打开文件夹，上传一份带文字的 PDF。回到「新对话」，左下角选「无模型」，旁边勾选刚建的库。保留推荐的本机混合检索和重排序，输入“推荐几篇适合我阅读的综述”，就能看到文件名和原文片段。",
      ],
      [
        "换电脑或下载项目后，怎么装好内置模型？",
        "桌面版双击 Wenqi-Setup-1.4.1-x64.exe，按提示安装，向量和重排序模型已包含在内。免安装版解压后运行「启动文栖.cmd」。源码版需先安装 Node.js 24 x64，再运行同名脚本联网下载依赖和模型。打开「模型管理」，分别在向量和重排序分类测试内置模型。需要恢复默认组合时，在「检索设置」选择「使用本机推荐配置」并保存。",
      ],
      [
        "显示未安装、下载中断或重排序失败怎么办？",
        "可以先用关键词检索并关闭重排序。桌面版请退出后重新运行安装包，免安装版请完整解压。源码版请停止服务后联网重启。若仍无法测试，请确认电脑支持 AVX2 并已安装微软 Visual C++ x64 运行库。",
      ],
      [
        "为什么没有找到我上传的文件？",
        "先检查输入框下方是否选对了知识库，再打开文件夹检查文献是否启用。点击文件名能查看解析后的正文。如果是扫描件，请先做文字识别（OCR）再上传。找综述时，还可以在文献详情中手动标记或取消综述。",
      ],
      [
        "如何只查某几组资料？",
        "点击输入框底部的知识库按钮，可勾选多个文件夹。文栖只查所选库里已启用的文件。改变选库范围后，以前的消息仍可见，但不会带给本轮模型。清空选库后，可以直接和对话模型聊天。",
      ],
      [
        "怎样查看引用和继续追问？",
        "点击回答下方的文件名，PDF 链接会定位到匹配页。点击片段编号可以在文献内搜索。保持选库不变，再问“第一篇用了什么方法？”。生成的回答可能出错，写论文时请核对原文和页码。",
      ],
    ],
  },
  {
    section: "认识 RAG",
    items: [
      [
        "RAG 是什么？几个模型分别做什么？",
        "RAG 指检索增强生成。文栖先从知识库找出相关段落，再交给对话模型组织回答。向量模型负责按意思找段落，重排序模型负责比较候选材料，对话模型负责解释、总结和比较。只想找到文件时，可以不用对话模型。",
      ],
      [
        "BM25、向量检索和混合检索怎么选？",
        "记得术语、作者或论文标题时，先用 BM25 按词匹配。只记得大意时，可选向量检索。例如搜索“减轻模型编造事实”，也有机会找到写着“缓解幻觉”的原文。需要兼顾术语和近义表达时，选混合检索。它用 RRF 合并两路排名，同一篇文献只显示一次。",
      ],
      [
        "Embedding 为什么第一次比较慢？",
        "向量模型会把问题和文献片段转成数字向量。文栖逐批处理本次检索范围内尚未建立索引的片段，按余弦相似度找出接近的内容。向量保存在本机。点击停止后，已完成的批次会保留。更换向量模型或其接口地址后需要重新计算。",
      ],
      [
        "Reranker 什么时候值得开？",
        "当结果看起来都相关，但最有用的一篇排在后面时，可以在「检索设置」选择重排序模型。它会读取问题和最多 20 篇候选的文件名及代表片段，重新评分。三种检索方式都能搭配它。它不会找回初次检索遗漏的候选。",
      ],
      [
        "智能检索和混合检索有什么区别？",
        "「通用」里的智能检索让对话模型先理解追问、补充中英文关键词，通常多一次模型调用。「检索设置」里的混合检索决定如何从知识库查资料。两项可独立开关。",
      ],
    ],
  },
  {
    section: "连接模型与数据使用",
    items: [
      [
        "只填对话模型的 API 可以吗？",
        "可以。文栖已内置 Multilingual E5 Small 向量模型和 mMARCO MiniLM 重排序模型。在「检索设置」点「使用本机推荐配置」再保存即可恢复默认组合。这两项无需密钥，离线也能用。新文献首次参与检索时会在本机建索引。",
      ],
      [
        "在哪里找可选的检索 API？",
        "请在帮助顶部搜索服务商名称，或直接展开「其他模型」下的服务商。点击模型旁的「填入」即可带入地址、模型 ID 和正确的类型。切换后可上传一份公开的样本文档，选择该知识库并提问，检查相关文献旁是否显示向量与重排序标记。需要切回时，在检索设置中恢复本机推荐配置并保存。",
      ],
      [
        "API 地址、模型 ID 和 API Key 在哪里填？",
        "在模型服务商的控制台获取接口地址、模型 ID 和密钥。进入「模型管理」，选对模型类型，点击添加。显示名称可以自己起，模型 ID 需要与服务商提供的完全一致。地址可填到版本号或对应的完整接口。点击「测试连接」再保存。测试会发送示例请求，可能产生费用。",
      ],
      [
        "接入模型后，在哪里切换？",
        "对话模型在聊天框左下角选择。向量和重排序模型在「检索设置」分别选择，点「保存设置」生效。想同时使用三项时，选择「混合检索」，指定一个向量模型，再选一个重排序模型。",
      ],
      [
        "支持哪种接口？连接失败怎么办？",
        "对话和向量接口分别使用 /chat/completions 和 /embeddings。重排序使用 /rerank，接受 query、documents 和 top_n，返回 results 中的 index 和 relevance_score 或 score。401 通常要检查密钥，404 请检查地址和模型 ID，429 请检查额度或稍后再试。向量接口失败时会改用 BM25，重排序失败时保留之前的顺序。",
      ],
      [
        "哪些数据会发送到模型服务？",
        "对话接口会收到问题、近期同范围对话、个人简介、阅读偏好和命中材料。内置向量和重排序模型在本机运行。若改用自定义服务，向量接口会收到检索文本及需要建索引的文件名和分段原文，可能覆盖整篇文献。重排序接口会收到检索文本及候选片段。个性化检索文本可能包含偏好。选择“无模型”只关闭对话模型。想完全离线，请选择“无模型”，搭配本机检索模型，或只用 BM25。",
      ],
      [
        "API Key 和文献保存在哪里？",
        "密钥使用当前 Windows 账户加密保存。桌面版在文件资源管理器地址栏输入 %APPDATA%\\WenqiDesktop\\library 可找到文献、索引、设置和聊天数据库。桌面版卸载后会保留这些数据。源码和免安装版使用项目的 local-data 目录。请先完全退出，再备份整个目录。换 Windows 账户后需要重新填写密钥。",
      ],
    ],
  },
];
export function Help({ select }: { select: (model: Model) => void }) {
  const [filter, change] = useState("");
  const q = filter.toLowerCase().trim();
  const groups = questions
    .map((g) => ({
      ...g,
      items: g.items.filter((pair) =>
        [g.section, ...pair].join(" ").toLowerCase().includes(q),
      ),
    }))
    .filter((g) => g.items.length);
  return (
    <div className="help">
      <label className="search">
        <Search />
        <input
          type="search"
          value={filter}
          aria-label="搜索帮助"
          placeholder="搜索问题，例如 API Key"
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <Providers q={q} select={select} />
      {groups.map((group) => (
        <section key={group.section}>
          <h4>{group.section}</h4>
          {group.items.map(([title, answer]) => (
            <details key={title}>
              <summary>
                {title}
                <ChevronDown />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      ))}
      {!groups.length && (
        <p className="blank noHelp">没有匹配的问题，试试其他关键词。</p>
      )}
    </div>
  );
}
export function About() {
  return (
    <section className="about">
      <div className="signature">
        <div className="aboutIcon">
          <BookOpen />
        </div>
        <div>
          <h2>文栖</h2>
          <p>本地文献助手</p>
        </div>
        <span>v1.4.1</span>
      </div>
      <dl>
        <div>
          <dt>开发时间</dt>
          <dd>
            <time dateTime="2026-12-24">2026 年 12 月 24 日</time>
          </dd>
        </div>
        <div>
          <dt>开发者</dt>
          <dd className="author">Dawn Wang</dd>
        </div>
        <div>
          <dt>所属集体</dt>
          <dd>共路Party</dd>
        </div>
      </dl>
      <div className="contacts">
        <a href="mailto:wdcchen@163.com">
          <Mail />
          wdcchen@163.com
          <ArrowUpRight />
        </a>
        <a
          href="https://github.com/Dawn-model"
          target="_blank"
          rel="noreferrer"
        >
          <Github />
          GitHub · Dawn-model
          <ArrowUpRight />
        </a>
      </div>
    </section>
  );
}
