<h1 align="center">文栖 · WenQi</h1>

<p align="center">
  <strong>Windows 本地文献助手</strong><br>
  支持离线检索、跨库查找和文献对话。
</p>

<p align="center">
  <a href="https://github.com/Dawn-model/WenQi/releases/download/v1.4.2-r1/Wenqi-Setup-1.4.2-x64.exe"><strong>下载 Windows 安装包（.exe）</strong></a>
  &nbsp; · &nbsp; <a href="#安装与使用">安装与使用</a>
  &nbsp; · &nbsp; <a href="https://github.com/Dawn-model/WenQi/releases/tag/v1.4.2-r1">v1.4.2</a><br>
  <sub>Windows 10 / 11 x64　·　双击 EXE 即可安装，无需下载源码</sub>
</p>

<p align="center">
  <a href="./docs/search.png"><img src="./docs/search.png" width="650" alt="文栖在两个知识库中找到中英文综述，显示原文片段、文件名和页码"></a>
</p>

<p align="center"><em>「推荐两篇城市热岛综述」</em><br>一次搜索「城市气候」和「景观生态」两个示例库。先读片段，再点文件名打开 PDF。</p>

## 阅读与整理

### 围绕原文接着问

接入对话模型后，可以聊聊正在读的文章。找到两篇综述后，试着追问「它们对绿地降温的看法有什么不同？」

<p align="center">
  <a href="./docs/chat.png"><img src="./docs/chat.png" width="580" alt="配置对话模型 API 后，文栖向读者问好"></a>
</p>

### 一个课题，一个知识库

论文、观测数据和组会笔记可以放在一起。按正文关键词或文件类型筛选，也可以只看综述。对话时勾选哪些库，文栖就只查哪些库。

<p align="center">
  <a href="./docs/library.png"><img src="./docs/library.png" width="600" alt="城市气候知识库中的 PDF、CSV 和 Markdown 文件及筛选选项"></a>
</p>

### 只记得大意，也能找到英文段落

文栖默认用 BM25 匹配术语，用 Multilingual E5 Small 查找语义相近的段落，再由 mMARCO MiniLM 把更切题的结果排到前面。检索模型随安装包提供，离线查文献无需 API Key。

<p align="center">
  <a href="./docs/retrieval.png"><img src="./docs/retrieval.png" width="560" alt="深色模式下的混合检索设置和两款内置模型"></a>
</p>

## 安装与使用

1. **下载**　点击 [Wenqi-Setup-1.4.2-x64.exe](https://github.com/Dawn-model/WenQi/releases/download/v1.4.2-r1/Wenqi-Setup-1.4.2-x64.exe)。如果已经下载了 ZIP，直接点这里获取安装包，源码里不含 EXE。
2. **安装**　双击下载的 EXE，按中文向导完成安装。运行环境和离线检索模型已包含在内。
3. **启动**　从桌面或开始菜单打开「文栖」。

<details>
<summary><strong>下载或安装时遇到「不常下载」或「Windows 已保护你的电脑」？</strong></summary>

v1.4.2 安装包尚未签名。仅当文件来自[文栖官方发行页](https://github.com/Dawn-model/WenQi/releases/tag/v1.4.2-r1)、你信任该来源，且提示仅涉及下载次数少或应用无法识别时，才按对应步骤继续。

- **Edge 下载时**　按 <kbd>Ctrl</kbd> + <kbd>J</kbd> 打开下载列表。右键单击安装包或点文件旁的「…」，选择「保留」→「显示更多」→「仍然保留」。
- **双击 EXE 后**　如果 Windows 显示「Windows 已保护你的电脑」，点击「更多信息」，核对应用名称后选择「仍要运行」。

如果提示检测到病毒、文件校验不符或设备策略禁止运行，请停止安装。遇到单位设备限制时请联系管理员。

[安装包校验方法](./desktop/安装与使用.txt) · [微软 Edge 下载说明](https://learn.microsoft.com/zh-cn/troubleshoot/microsoft-edge/development/download-failures) · [Windows SmartScreen 说明](https://learn.microsoft.com/zh-cn/windows/apps/package-and-deploy/smartscreen-reputation)

</details>

### 第一次查找文献

1. **导入文献**　打开「知识库」，创建文件夹，拖入 PDF、DOCX、XLSX、TXT、Markdown 或 CSV 文件。
2. **查找原文**　回到「新对话」，在输入框左下角选择知识库，保留「无模型」即可离线提问。
3. **对话阅读**　需要总结或比较论文时，在「设置 → 模型管理」添加对话模型 API，再从输入框左下角选中它。

## 开发预览

1. 在 Windows 上安装 Node.js 24 x64，下载并解压[源码 ZIP](https://github.com/Dawn-model/WenQi/archive/refs/tags/v1.4.2-r1.zip)。
2. 在解压后的项目根目录打开终端，运行 `npm run dev`。首次启动会联网准备依赖并打开「文栖 · 开发预览」。
3. 修改 [main.tsx](./client/src/local/main.tsx) 中的「今天想读点什么？」，按 **Ctrl + S** 即可看到变化。关闭窗口即可退出。

---

<p align="center">
  <a href="./docs/usage.md">使用指南</a> · <a href="./PRIVACY.md">隐私说明</a><br>
  <a href="./docs/FILES.md">源码导航</a> · <a href="./desktop/BUILD.md">构建指南</a><br>
  Dawn Wang · 共路Party &nbsp; ｜ &nbsp; 基于 <a href="https://github.com/zhanghang2017/AI-chat-rag">AI-chat-rag</a> 二次开发 · <a href="./LICENSE">MIT 许可</a>
</p>
