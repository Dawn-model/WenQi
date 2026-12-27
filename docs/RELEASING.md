# 从 GitHub 首次发布到申请 SignPath

[项目主页](https://github.com/Dawn-model/WenQi) · [签名策略](../CODE_SIGNING.md) · [隐私说明](../PRIVACY.md)

## 1. 发布 Windows 测试版

按[桌面构建说明](../desktop/BUILD.md)生成 EXE。只分发与当前提交匹配、完成验证的构建。首次测试版允许明确标为未签名。申请 SignPath 时，项目须已按希望签名的形态发布，例如提供可下载的 Windows 安装程序。

1. 用仓库所有者账号登录 GitHub，打开 [新建发行版](https://github.com/Dawn-model/WenQi/releases/new)。也可从仓库右侧 **Releases** 进入 **Draft a new release**。
2. 在 **Choose a tag** 输入 `v1.4.2`，选 **Create new tag**。**Target** 指向生成安装包的提交。如果 main 自构建后未变，可以选 main。
3. **Release title** 填 `文栖 v1.4.2 · Windows x64 公开测试版`。说明里写明功能、适用系统、安装方式、签名状态和校验值，并链接 [Code signing policy](../CODE_SIGNING.md)。
4. 附件区只上传 Windows EXE 安装程序。GitHub 会自动提供该标签的源码。把对应的 SHA-256 和[安装指南](../desktop/安装与使用.txt)链接放入说明，让 README 的安装入口直达该版本的 EXE，源码入口使用同一标签的 `archive/refs/tags/v1.4.2.zip`。更换版本时同步更新两个链接。
5. 测试阶段勾选 **Set as a pre-release**。先用 **Save draft** 核对文件名和标签，确认后点 **Publish release**。不要用相同标签替换内容不同的二进制文件。
6. 用未登录窗口打开 [该版本页面](https://github.com/Dawn-model/WenQi/releases/tag/v1.4.2)，展开 **Assets**，重新下载 EXE，在下载文件所在目录的 PowerShell 里执行下方命令。比对校验值。核对首页源码链接与 **Source code (zip)** 地址完全一致，解压后检查没有 `.cmd` 脚本。草稿不对外开放。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\Wenqi-Setup-1.4.2-x64.exe
```

名称和按钮以 [GitHub 发行版文档](https://docs.github.com/zh/repositories/releasing-projects-on-github/managing-releases-in-a-repository) 为准。不要把 API Key、证书私钥、用户数据库或未授权文献放进附件。

## 2. 先核对申请资格

打开 [SignPath Foundation 条款](https://signpath.org/terms)。免费服务要审核，开源或拥有 GitHub 账号不代表自动获批。

- 仓库、许可证、维护者和发行包应公开可核对。持续维护项目，在下载页说明功能、依赖和隐私处理方式。
- 所有参与发布的成员在 GitHub 和 SignPath 启用多因素认证。按实际团队列出提交、审查和批准人员，确认 [签名策略](../CODE_SIGNING.md) 描述准确。
- 如实列明 [AI-chat-rag 上游来源](https://github.com/zhanghang2017/AI-chat-rag/tree/88660882bc5464bac5c7e7499cbac8a51c07dc3a)。文栖使用独立仓库并复用了部分代码。基金会对修改上游软件的构建有额外要求，涉及可见的 fork 关系、上游签名和分支来源。请先向基金会确认文栖的具体适用条件。
- 披露打包的 WebView2、Visual C++ 运行库、Node.js、ONNX Runtime 和模型权重。向基金会确认系统库例外及第三方许可范围。不要申请用文栖的身份单独签署第三方二进制文件。
- v1.4.2 发行附件在本地构建。申请前请核对下方自动构建记录。正式签名还需要接入 SignPath 并逐次批准签名申请。

### 从源码自动构建 Windows 测试包

1. 打开 [Windows 构建工作流](https://github.com/Dawn-model/WenQi/actions/workflows/windows-build.yml)，选择 **Run workflow** 和 `main` 分支，确认运行。
2. 核对提交编号、测试和打包日志。若微软更新了运行组件导致哈希不符，先验证新版本的来源和数字签名，再审查更新固定哈希的改动并复测。
3. 成功后在运行记录的 **Artifacts** 下载 `WenQi-Windows-x64-unsigned`，解压后核对其中的安装包与 SHA256SUMS.txt。产物保留 3 天。此流程不会签名、创建标签或更新 Releases。

## 3. 提交免费签名申请

打开 [官方申请表](https://signpath.org/apply)，按页面实际字段填写，项目名用 WenQi。准备以下资料。

| 资料 | 内容 |
| --- | --- |
| 项目仓库 | https://github.com/Dawn-model/WenQi |
| 公开发行链接 | https://github.com/Dawn-model/WenQi/releases/tag/v1.4.2 （发布并验证后使用） |
| 许可证 | [MIT](../LICENSE)，第三方组件各自遵循上游许可 |
| 联系人 | Dawn Wang，使用本人可收信的邮箱 |
| 签名策略和隐私说明 | [CODE_SIGNING.md](../CODE_SIGNING.md) 和 [PRIVACY.md](../PRIVACY.md) |
| 签名文件 | 文栖自身的桌面主程序与安装器 |

**英文项目说明草稿**。请确认信息与申请时的实际状态相符。

WenQi is a Windows desktop application for searching personal research papers. It supports offline keyword retrieval, multilingual semantic search, reranking, and optional user-configured chat APIs. It adapts parts of the MIT-licensed AI-chat-rag project. The project repository documents the upstream revision, dependencies, build process, and privacy policy.

We would like to request signing for our Windows desktop application and installer. The installer bundles third-party open-source components, model weights, and Microsoft runtime redistributables. Please advise whether the upstream relationship and these components meet the Foundation’s requirements, and what changes are required for a verifiable GitHub Actions build.

填写后确认条款并自行提交。若当前条件不符合，请按基金会反馈补充资料或调整构建流程。不要声称已得到资助或拥有证书。

## 4. 获批后在 GitHub Actions 中接入 SignPath

1. 根据审核邮件创建或加入 SignPath 组织并设置多因素认证。在 SignPath 项目中关联 GitHub.com，按要求安装官方 GitHub App，只授权所需仓库。
2. 依据 [SignPath GitHub 集成说明](https://docs.signpath.io/trusted-build-systems/github)，准备干净的 Windows 构建任务。锁定源码提交、下载来源和哈希，先上传未签名构建产物，再引用其 GitHub Artifact ID 提交签名。不要把个人电脑里生成的 EXE 当作 GitHub Actions 可验证产物。
3. 配置组织 ID、项目、签名策略、产物规则和元数据约束。属于机密的 API Token 仅写入 GitHub 的 **Settings → Secrets and variables → Actions → New repository secret**，按官方示例命名为 `SIGNPATH_API_TOKEN`。不在聊天、公开文档、日志或代码中传递。
4. 由授权成员人工审核提交和构建产物，再批准签名。按基金会要求更新主页和发行页上的 Code signing policy，添加官方指定的签名服务及证书归属说明。
5. 核对新文件的数字签名、时间戳及版本，复测安装和卸载，重新生成 SHA-256。使用新版本号发布已签名包，保留历史测试包的真实状态。

基金会证书的发布者为 SignPath Foundation。有效的签名不能保证每次消除新文件的 SmartScreen 信誉提示。参见[微软说明](https://learn.microsoft.com/zh-cn/windows/apps/package-and-deploy/smartscreen-reputation)。
