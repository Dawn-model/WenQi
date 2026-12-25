# Code signing policy

**当前状态**　文栖首个公开测试构建未签名。项目尚未获得 SignPath Foundation 的签名批准。安装包中微软组件的签名只涵盖相应组件。SHA-256 用于核对内容一致性，不证明发布者身份。

## 维护与审批

- 项目维护、提交和代码审查由 [Dawn Wang / Dawn-model](https://github.com/Dawn-model) 负责。外部贡献由维护者审核后合并。
- 签名申请获批后，发布申请及逐次人工批准由仓库所有者负责。启用签名前需在 GitHub 和 SignPath 使用多因素认证并核对审批权限。
- 发布者应核对源提交、构建记录、依赖来源、文件版本和签名结果。不得用本项目的签名身份为其他项目的二进制文件单独签名。

## 范围与来源

计划申请签名的自有产物为 Wenqi.exe 和文栖安装程序。项目复用了 [AI-chat-rag](https://github.com/zhanghang2017/AI-chat-rag) 的部分代码。Node.js、ONNX Runtime、微软运行库、第三方模块及模型来自各自上游。签名前应向基金会如实说明二次开发及重新分发情况，并确认是否符合资格。

用户可从 [GitHub Releases](https://github.com/Dawn-model/WenQi/releases) 获取发行说明、签名状态及校验值。来源不明、校验不符或设备策略阻止运行时，请停止安装并联系维护者或设备管理员。

[隐私说明](./PRIVACY.md) · [发布步骤](./docs/RELEASING.md) · [SignPath Foundation 条款](https://signpath.org/terms)
