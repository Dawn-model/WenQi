# 文栖 Windows x64 构建

只想安装文栖？[下载 Windows 安装包（.exe）](https://github.com/Dawn-model/WenQi/releases/download/v1.4.2-r1/Wenqi-Setup-1.4.2-x64.exe)，双击后按向导安装。以下内容供需要自行编译源码的开发者使用。

## 开发预览

在 Windows 10 / 11 x64 上准备 Node.js 24 x64（推荐 24.16.0）和 [Microsoft Edge WebView2 运行库](https://developer.microsoft.com/microsoft-edge/webview2/)。用 VS Code 打开包含根目录 `package.json` 的源码文件夹。选择「终端 → 新建终端」，运行

```powershell
npm run dev
```

首次启动会按锁文件安装前端和检索服务依赖，下载并校验 WebView2 SDK，再编译「文栖 · 开发预览」窗口。以后直接运行同一条命令即可。若 PowerShell 提示无法加载 npm.ps1，改用 `npm.cmd run dev`。保持终端运行，关闭预览窗口或在终端按 Ctrl+C 即可结束。

### 试着改一句话

1. 打开 [main.tsx](../client/src/local/main.tsx)，用 Ctrl+F 搜索「今天想读点什么？」。
2. 把这句话改成「今天想读哪篇论文？」，保留前面显示昵称的代码。按 Ctrl+S，在「新对话」里看效果。
3. 按 Ctrl+Z 再按 Ctrl+S，恢复原来的文字。更多组件见[文件导航](../docs/FILES.md)。

| 修改位置 | 保存后的效果 |
| --- | --- |
| `client/src/local/*.tsx`、`styles.css` | 自动更新界面。修改组件结构时可能重新加载页面 |
| `client/local/` 中的 server、library、model、inference、hybrid、search、extract 模块 | 自动重启本机服务并刷新窗口，正在进行的对话或导入会中断 |
| `desktop/Wenqi.cs`、开发启动脚本 | 关闭窗口后重新运行 `npm run dev` |
| `desktop/installer.nsi` | 重新构建安装包后查看安装向导 |

预览使用项目内的 `local-data/preview/` 保存测试知识库、设置和窗口数据，与已安装的文栖分开。重开预览可继续使用开发库。若启用外部模型，请使用适合发往该接口的测试文献。

只改界面无需先下载模型。全新源码在缺少本地模型时可以使用 BM25。要体验混合检索，请先关闭预览，再依次运行 `npm.cmd --prefix client run models:setup` 和 `npm run dev`。如有需要，在「设置 → 检索设置」选择「使用本机推荐配置」。

在已准备好依赖的机器上，运行 `npm run dev:test` 可用 Edge 在临时副本中测试热更新。开发预览只反映当前源码，发布给其他用户时仍需构建 EXE。

## 对外分发与数字签名

普通 `release:desktop` 命令生成未签名的测试包。打包时写入的公司名称不会使 Windows 识别发布者。对外直接分发 EXE 时，使用受 Windows 信任的代码签名证书。请勿随软件分发私钥或要求收件人信任自签名根证书。

1. 安装 Windows SDK 中的 [SignTool](https://learn.microsoft.com/zh-cn/windows/win32/seccrypto/signtool)。将代码签名证书配置在当前用户的个人证书存储区中，确保其私钥可由签名提供程序使用。
2. 在构建电脑设置以下环境变量。不要把证书密码、令牌或私钥粘贴到聊天或仓库里。

| 变量 | 内容 |
| --- | --- |
| WENQI_SIGNTOOL | Windows SDK 下 x64 版 signtool.exe 的绝对路径 |
| WENQI_CERT_SHA1 | 该证书的 40 位十六进制指纹，仅用于选择证书。文件摘要和时间戳摘要使用 SHA-256 |
| WENQI_TIMESTAMP_URL | 证书服务商提供的 HTTPS RFC 3161 时间戳服务地址 |

3. 在 client 目录运行 `npm.cmd run release:desktop:signed`。构建会先签名并验证 Wenqi.exe，再由 NSIS 打包，最后签名并验证安装程序。成功后才生成同目录下的 SHA256SUMS.txt。任何一步报错都不要分发中间文件。本流程不单独签署 NSIS 生成的卸载器。
4. 在安装程序的「属性 → 数字签名」里复核发布者和时间戳。对签名后的文件重新做安装测试、压缩并从独立可信渠道公布校验值。旧版未签名安装包的哈希不适用于新包。

[微软的 SmartScreen 说明](https://learn.microsoft.com/zh-cn/windows/apps/package-and-deploy/smartscreen-reputation)提醒，新文件可能仍有信誉提示。可考虑通过 Microsoft Store 提交 MSIX，由商店认证后签名。直接上传 EXE 不享受 MSIX 的自动签名。参见[微软的代码签名选项](https://learn.microsoft.com/zh-cn/windows/apps/package-and-deploy/code-signing-options)。

## 构建环境

在 Windows 10/11 x64 上安装 Node.js 24.16.0 x64。构建需要 Windows 的 .NET Framework 4.x 编译器、tar.exe 和 NSIS Unicode 3。脚本默认读取 electron-builder 中的 NSIS 3.0.4.1 工具缓存，也可以通过 MAKENSIS_EXE 指向 makensis.exe。

在项目根目录打开 PowerShell，按锁文件安装依赖、校验模型并运行测试。

```powershell
npm.cmd --prefix client ci --ignore-scripts --no-audit --no-fund
npm.cmd --prefix client run models:setup
npm.cmd --prefix client test
```

在根目录建立 release/desktop-tools，放入三个上游文件。下载文件须与 desktop/build.cjs 固定的 SHA-256 一致。微软的运行库链接可能更新，如需升级请核对数字签名、版本和哈希并重新测试。

- [WebView2 SDK 1.0.3405.78](https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3405.78/microsoft.web.webview2.1.0.3405.78.nupkg) 保存为 WebView2.zip。
- [WebView2 x64 离线运行库](https://go.microsoft.com/fwlink/?linkid=2124701) 保存为 MicrosoftEdgeWebView2RuntimeInstallerX64.exe。
- [Visual C++ x64 运行库](https://aka.ms/vs/17/release/vc_redist.x64.exe) 保存为 VC_redist.x64.exe。

回到项目根目录，运行 `npm.cmd --prefix client run release:desktop`。安装程序位于 `release/build-随机名/Wenqi-Setup-版本号-x64.exe`。桌面窗口负责启动与结束检索服务。验证窗口可在单独的暂存目录编译 Wenqi.cs 与 Smoke.cs，并定义 SMOKE 条件符号。发布时不包含 Smoke.cs，也不定义该符号。

需要归档开发源码时，执行 `npm.cmd --prefix client run release:source`。归档仅含源文件和文档。
