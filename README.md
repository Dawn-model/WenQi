# 文栖 · WenQi

**在电脑里找回读过的论文。** 把文献放进不同的知识库，用中文提问，点击结果里的文件名就能回到原文。只查资料时，无需填写 API Key。

[Windows 发行页](https://github.com/Dawn-model/WenQi/releases) · [使用手册](./本地版使用说明.md) · [逐文件介绍](./docs/FILES.md) · [隐私说明](./PRIVACY.md) · [Code signing policy](./CODE_SIGNING.md)

![文栖桌面版，选择知识库后即可提问](./docs/home.png)

## 从第一篇文章开始

1. 在「知识库」中新建文件夹，上传 PDF、DOCX、XLSX、TXT、Markdown 或 CSV。扫描版 PDF 请先识别文字。
2. 回到「新对话」，保留「无模型」，勾选一个或多个知识库。试着问“这里有哪些适合入门的综述？”。
3. 点击文件名打开原文。PDF 会尝试跳到匹配页。需要比较研究方法、总结论点时，可以在「设置 → 模型管理」添加对话模型。

| 想做什么 | 文栖怎么查 |
| --- | --- |
| 记得论文标题或术语 | BM25 按词匹配 |
| 只记得大意，想用中文找英文段落 | Multilingual E5 Small 在本机检索语义相近的片段 |
| 兼顾术语和大意 | 默认混合检索，用 RRF 合并两路文献排名 |
| 把更切题的文献排到前面 | mMARCO MiniLM 在本机复核候选片段 |

「无模型」仅关闭对话生成。默认的两款检索模型均在本机运行。使用自定义云端接口前，请先阅读[数据传输说明](./PRIVACY.md)。第一次检索新文献需要建索引，计算完成后会保留本机缓存。

## 安装与运行

**Windows 桌面版**　适用于 Windows 10 / 11 x64，建议使用支持 AVX2 的处理器。在[发行页](https://github.com/Dawn-model/WenQi/releases)展开 **Assets**，选择以 `.exe` 结尾的安装程序。若暂未列出 EXE，请等首个发行版或使用下方源码方式。安装包包含本地模型和运行组件，安装说明见[桌面版指南](./desktop/安装与使用.txt)。首个测试包未签名，Windows 可能显示未知发布者。

**源码方式**　安装 [Node.js 24 x64](https://nodejs.org/zh-cn/download)，解压源码，双击根目录的 `启动文栖.cmd`。首次联网安装依赖、下载并校验约 271 MB 的模型。之后可从 [127.0.0.1:17321](http://127.0.0.1:17321/) 打开。双击 `停止文栖.cmd` 退出本地服务。源码版与桌面版使用独立的数据目录。

## 开发与测试

在项目根目录打开 PowerShell，依次执行以下命令。

```powershell
cd client
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run models:setup
npm.cmd run build
npm.cmd test
node local/ui-check.mjs
```

最后一项需要 Chrome，使用合成 PDF、独立测试库和本机模拟接口。查看[文件导航](./docs/FILES.md)、[桌面构建要求](./desktop/BUILD.md)和[发布流程](./docs/RELEASING.md)。

## 来源与许可

文栖基于 [zhanghang2017/AI-chat-rag 的 8866088 版本](https://github.com/zhanghang2017/AI-chat-rag/tree/88660882bc5464bac5c7e7499cbac8a51c07dc3a) 二次开发，沿用部分 React 会话、流式请求和 Markdown 渲染代码。此仓库保留文栖用到的部分，原作者和 [MIT 许可](./LICENSE) 随源码保留。请到原仓库查看原版三服务项目。

桌面版使用 Windows Forms、WebView2、Node.js、SQLite FTS5 和 ONNX Runtime。向量模型来自 [Multilingual E5 Small](https://huggingface.co/Xenova/multilingual-e5-small)，排序模型来自 [mMARCO MiniLM](https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1)。模型权重与运行库按各自的许可证分发，参见[第三方声明](./client/local/licenses/)及[模型来源](./本地版使用说明.md)。

**Dawn Wang** · 共路Party · [GitHub](https://github.com/Dawn-model) · [联系开发者](mailto:wdcchen@163.com)
