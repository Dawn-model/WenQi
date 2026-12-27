# 文栖文件导航

[返回项目首页](../README.md) · [开发预览](../desktop/BUILD.md#开发预览) · 共 69 个源码和文档文件。运行时生成的文献库、模型权重和发行包不在此表中。

## 根目录

| 文件 | 用途 |
| --- | --- |
| [README.md](../README.md) | 文栖的功能、下载入口和首次使用指南 |
| [package.json](../package.json) | 在项目根目录运行 npm run dev 开发预览和 npm run dev:test 测试 |
| [LICENSE](../LICENSE) | 保留原项目的 MIT 授权和版权声明 |
| [.gitignore](../.gitignore) | 排除本地知识库、模型、密钥和构建产物 |
| [.gitattributes](../.gitattributes) | 统一 .mjs 文件的换行格式 |
| [CODE_SIGNING.md](../CODE_SIGNING.md) | 说明签名状态、审批角色和第三方组件边界 |
| [PRIVACY.md](../PRIVACY.md) | 说明文献和密钥的存储位置及对外传输范围 |

## .github/workflows

| 文件 | 用途 |
| --- | --- |
| [windows-build.yml](../.github/workflows/windows-build.yml) | 手动运行 Windows 测试并生成未签名安装包和校验文件 |

## docs

| 文件 | 用途 |
| --- | --- |
| [search.png](../docs/search.png) | 展示跨知识库检索中英文综述与原文定位 |
| [chat.png](../docs/chat.png) | 展示接入对话模型 API 后的聊天界面 |
| [library.png](../docs/library.png) | 展示文献列表、筛选和启用状态 |
| [retrieval.png](../docs/retrieval.png) | 展示深色模式下的混合检索和本地模型配置 |
| [usage.md](../docs/usage.md) | 介绍文献管理、模型配置、检索与阅读方法 |
| [RELEASING.md](../docs/RELEASING.md) | 说明 Windows 构建、GitHub 发行和下载链接核验流程 |
| [FILES.md](../docs/FILES.md) | 按目录列出每个文件的用途和源码链接 |

## desktop

| 文件 | 用途 |
| --- | --- |
| [BUILD.md](../desktop/BUILD.md) | 列出 Windows 打包工具与原始组件来源 |
| [dev.cjs](../desktop/dev.cjs) | 准备预览依赖、编译和启动独立的开发窗口 |
| [Wenqi.cs](../desktop/Wenqi.cs) | 创建桌面窗口、管理本机服务和打开原文 |
| [Smoke.cs](../desktop/Smoke.cs) | 在独立测试库中验证桌面窗口和跨语言检索 |
| [build.cjs](../desktop/build.cjs) | 校验运行库、编译 Windows 客户端并生成安装程序 |
| [installer.nsi](../desktop/installer.nsi) | 定义中文安装向导、快捷方式和卸载行为 |
| [sign.cjs](../desktop/sign.cjs) | 用本地证书调用 SignTool 签名、加时间戳并验签 |
| [sign.test.cjs](../desktop/sign.test.cjs) | 测试签名参数检查和失败停止行为 |
| [wenqi.ico](../desktop/wenqi.ico) | 提供应用窗口和安装向导的图标 |
| [安装与使用.txt](../desktop/安装与使用.txt) | 指导用户安装桌面版、导入文献和迁移数据 |

## client

| 文件 | 用途 |
| --- | --- |
| [local.html](../client/local.html) | 加载桌面窗口内的 WebView2 界面 |
| [package.json](../client/package.json) | 声明项目版本、依赖和构建命令 |
| [package-lock.json](../client/package-lock.json) | 锁定依赖版本和下载完整性信息 |
| [postcss.config.cjs](../client/postcss.config.cjs) | 配置 CSS 处理和浏览器前缀 |
| [tailwind.config.cjs](../client/tailwind.config.cjs) | 配置样式扫描范围和字体 |
| [tsconfig.json](../client/tsconfig.json) | 配置 TypeScript 严格类型检查 |
| [vite.local.ts](../client/vite.local.ts) | 构建本地界面并使用同源 API |

## client/local

| 文件 | 用途 |
| --- | --- |
| [dev.mjs](../client/local/dev.mjs) | 启动 Vite，转发本机请求并在后端文件改变时重启服务 |
| [dev.test.mjs](../client/local/dev.test.mjs) | 使用临时源码副本测试热更新、会话检查和知识库保留 |
| [download-models.mjs](../client/local/download-models.mjs) | 下载两个检索模型和分词器并校验文件 |
| [extract.mjs](../client/local/extract.mjs) | 在工作线程中解析 PDF、Office 和文本 |
| [hybrid.mjs](../client/local/hybrid.mjs) | 缓存向量、融合检索排名并调用重排序 |
| [import.mjs](../client/local/import.mjs) | 从命令行批量导入指定目录中的 PDF |
| [index-local.mjs](../client/local/index-local.mjs) | 为指定知识库预先计算本机文献向量 |
| [inference.mjs](../client/local/inference.mjs) | 在 CPU 上运行 E5 和 MiniLM 量化模型 |
| [library.mjs](../client/local/library.mjs) | 管理 SQLite 文献、文件夹、索引和数据迁移 |
| [model.mjs](../client/local/model.mjs) | 管理模型配置、密钥保护、检索规划和回答生成 |
| [release.mjs](../client/local/release.mjs) | 按文件清单构建 Windows EXE 或归档桌面端源码 |
| [search.mjs](../client/local/search.mjs) | 实现中文分词、BM25 排序、综述筛选与追问 |
| [server.mjs](../client/local/server.mjs) | 提供本机 HTTP 接口、原文读取和流式对话 |
| [test.mjs](../client/local/test.mjs) | 自动测试解析、知识库隔离、检索、缓存和回退 |
| [ui-check.mjs](../client/local/ui-check.mjs) | 用合成文献和模拟接口验证桌面与手机布局 |

## client/local/licenses

| 文件 | 用途 |
| --- | --- |
| [Apache-2.0.txt](../client/local/licenses/Apache-2.0.txt) | 附上 mMARCO 等组件使用的 Apache 2.0 许可 |
| [E5-MIT.txt](../client/local/licenses/E5-MIT.txt) | 保留 E5 项目的 MIT 许可 |
| [Node-24.16.0.txt](../client/local/licenses/Node-24.16.0.txt) | 附上 Node.js 运行时许可及第三方声明 |
| [ONNX-Runtime-1.22.txt](../client/local/licenses/ONNX-Runtime-1.22.txt) | 附上 ONNX Runtime 的 MIT 许可 |
| [ONNX-ThirdParty.txt](../client/local/licenses/ONNX-ThirdParty.txt) | 列出 ONNX Runtime 所含第三方组件声明 |

## client/src

| 文件 | 用途 |
| --- | --- |
| [vite-env.d.ts](../client/src/vite-env.d.ts) | 声明 Vite 构建环境的类型 |

## client/src/api

| 文件 | 用途 |
| --- | --- |
| [chat.api.ts](../client/src/api/chat.api.ts) | 定义会话请求、引用字段和流式消息事件 |
| [httpClient.ts](../client/src/api/httpClient.ts) | 统一处理本机 API 地址、响应和错误 |
| [index.ts](../client/src/api/index.ts) | 集中导出聊天和网络请求接口 |

## client/src/components/chat

| 文件 | 用途 |
| --- | --- |
| [ChatMarkdown.tsx](../client/src/components/chat/ChatMarkdown.tsx) | 渲染回答中的 Markdown 列表、表格和代码 |

## client/src/hooks

| 文件 | 用途 |
| --- | --- |
| [useChatSubmit.ts](../client/src/hooks/useChatSubmit.ts) | 管理消息发送、流式更新与停止生成 |

## client/src/workservice

| 文件 | 用途 |
| --- | --- |
| [chatWorkservice.ts](../client/src/workservice/chatWorkservice.ts) | 封装会话创建、加载、删除和提问 |
| [userId.ts](../client/src/workservice/userId.ts) | 保存当前浏览器的本机用户标识 |

## client/src/local

| 文件 | 用途 |
| --- | --- |
| [Guide.tsx](../client/src/local/Guide.tsx) | 提供可搜索的帮助问答和开发者信息 |
| [Library.tsx](../client/src/local/Library.tsx) | 管理文件夹、上传筛选和对话框中的选择菜单 |
| [main.tsx](../client/src/local/main.tsx) | 组织对话、历史记录、知识库和设置的界面状态 |
| [entry.tsx](../client/src/local/entry.tsx) | 把 React 主界面挂载到窗口，方便单独热更新界面组件 |
| [documentUtils.ts](../client/src/local/documentUtils.ts) | 生成文献原文链接、格式化文件信息、提交表单数据 |
| [modelHelp.ts](../client/src/local/modelHelp.ts) | 为各个模型提供通俗易懂的功能说明 |
| [Panels.tsx](../client/src/local/Panels.tsx) | 编辑阅读偏好、检索策略和模型连接 |
| [Providers.tsx](../client/src/local/Providers.tsx) | 展示服务商教程并预填模型地址与 ID |
| [styles.css](../client/src/local/styles.css) | 定义浅色深色主题、布局和移动端样式 |
