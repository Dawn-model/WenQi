# 文栖 · WenQi

文栖是一款 Windows 本地文献助手。记不清论文标题时，用中文描述你想找的内容，就能从自己的中英文资料里找到相关段落，点开文件名回到原文。

**[下载 Windows 安装包（x64）](https://github.com/Dawn-model/WenQi/releases/download/v1.4.1/Wenqi-Setup-1.4.1-x64.exe)**　·　[下载源码（ZIP）](https://github.com/Dawn-model/WenQi/archive/refs/heads/main.zip)　·　[安装与使用](#安装与使用)

## 用一句话找回论文

「推荐两篇城市热岛综述」——文栖从「城市气候」和「景观生态」两个示例知识库里各找出一篇。先浏览原文片段和页码，再决定读哪篇。

![文栖用中文提问，在两个示例知识库中找到中英文综述，并列出原文片段、文件链接和页码](./docs/search.png)

## 和文栖聊聊正在读的论文

接入对话模型 API 后，试着跟文栖打个招呼。选好知识库，还可以围绕刚找到的论文追问「这两篇综述对绿地降温的看法有什么不同？」

![配置对话模型 API 后，用户发出“你好”，文栖回应并邀请用户讨论书籍或文章](./docs/chat.png)

## 按课题整理资料

把论文、观测数据和组会笔记放进同一个知识库。可以搜索文件名或正文，再按文件类型筛选，或只看综述。暂时用不到的资料，点一下「已启用」就能将它移出检索范围，文件仍留在库里。

![城市气候知识库中的 PDF 论文、CSV 观测记录和 Markdown 笔记，以及关键词、文件类型和文献状态筛选](./docs/library.png)

## 只记得大意，也能离线查

搜「城市热岛」时，BM25 会找出包含这个术语的段落，语义检索还能找到讨论同一话题的英文资料。默认的混合检索会合并两路结果，再把更切题的片段排到前面。

安装包内置 Multilingual E5 Small 和 mMARCO MiniLM，两款检索模型都在本机运行。离线查文献，无需 API Key。

![深色模式下的检索设置，已选择混合检索、本地向量模型和重排序模型](./docs/retrieval.png)

## 安装与使用

1. **安装文栖**　在 Windows 10 或 11（x64）上双击 [EXE 安装包](https://github.com/Dawn-model/WenQi/releases/download/v1.4.1/Wenqi-Setup-1.4.1-x64.exe)，按向导安装后打开文栖。
2. **导入资料**　进入「知识库」，创建文件夹并拖入 PDF、DOCX、XLSX、TXT、Markdown 或 CSV 文件。
3. **查找原文**　回到「新对话」，在输入框左下角勾选一个或多个知识库，保留「无模型」即可提问。
4. **对照阅读**　需要总结或比较论文时，在「设置 → 模型管理」添加对话模型 API，再从输入框左下角选择模型。

**从源码运行**　安装 [Node.js 24 x64](https://nodejs.org/zh-cn/download)，解压源码后双击 `启动文栖.cmd`。首次启动会联网安装依赖并下载模型。用完后双击 `停止文栖.cmd`。

---

[Dawn Wang](https://github.com/Dawn-model) · 共路Party　｜　基于 [AI-chat-rag](https://github.com/zhanghang2017/AI-chat-rag) 二次开发 · [MIT 许可](./LICENSE)
