# 发布 Windows 版

1. 按[构建指南](../desktop/BUILD.md)准备环境。运行 `npm run dev:test` 和 `npm.cmd --prefix client test`，检查预览、检索和文件导入。
2. 在项目根目录运行 `npm.cmd --prefix client run release:desktop` 构建安装包。也可在 GitHub Actions 中手动运行 Windows 构建工作流。
3. 用 `Get-FileHash -Algorithm SHA256 -LiteralPath <安装包路径>` 核对文件。记录生成安装包的提交、版本和[签名状态](../CODE_SIGNING.md)。
4. 在 [GitHub Releases](https://github.com/Dawn-model/WenQi/releases) 选择对应提交的新标签，上传 EXE。测试版勾选 **Set as a pre-release**。源码使用 GitHub 自动生成的 **Source code (zip)**。
5. 核对首页、安装指南和发行页的 EXE 地址与源码标签。下载源码，在干净目录验证 `npm run dev`。源码单独修订时，注明沿用的安装包版本和构建提交。
