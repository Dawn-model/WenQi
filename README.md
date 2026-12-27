# 文栖 · WenQi

文栖是一款 Windows 本地知识库与 RAG 阅读助手，专为论文、报告和资料整理设计。它把你的文献集中到可管理的知识库中，支持中文提问、语义检索和原文定位，让阅读与查找更加高效。

## 功能亮点

- 创建多个独立知识库，上传 PDF、DOCX、XLSX、TXT、Markdown 和 CSV 文献
- 支持 BM25 关键词检索、Multilingual E5 Small 语义检索和 mMARCO MiniLM 重排序
- 混合检索自动结合关键词与语义，适合中英文论文资料
- 检索模型在本机运行，支持离线查找文献
- 可在对话框中同时选择多个知识库
- 搜索结果显示文件名称和来源，点击即可打开原文
- 通过设置添加自己选择的对话模型 API，用于摘要、比较和深入讨论

## 下载

在 [GitHub Releases](https://github.com/Dawn-model/WenQi/releases) 下载 Windows x64 安装程序。GitHub 页面自动提供的 **Source code** 压缩包是源码版本。

## 安装与使用

1. 下载 `Wenqi-Setup-1.4.1-x64.exe`，双击安装并启动文栖。
2. 打开「知识库」，创建一个文件夹并上传文献。
3. 回到「新对话」，在输入框底部选择要使用的知识库。
4. 选择「无模型」即可进行本地检索。需要生成摘要或分析内容时，在「设置 → 模型管理」中添加对话模型 API，再在对话框底部选择它。

## 源码运行

安装 [Node.js 24 x64](https://nodejs.org/zh-cn/download)，下载源码后在项目根目录运行：

```powershell
cd client
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run models:setup
npm.cmd run build
npm.cmd test
```

随后双击根目录的 `启动文栖.cmd`，即可打开本地服务。使用结束后双击 `停止文栖.cmd`。

## 项目信息

文栖基于 [AI-chat-rag](https://github.com/zhanghang2017/AI-chat-rag) 二次开发，采用 MIT 许可。开发者为 [Dawn Wang](https://github.com/Dawn-model)，所属集体为共路Party。
