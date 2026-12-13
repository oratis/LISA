# LISA 三端交互评审 · 2026-12-13

**[查看实际界面](index.html?view=implemented)** · [交互原型](index.html) · [实施与测试](implementation.md)　[评审结论](../../REVIEW_UX_v0.35.0.zh-CN.md) · [实施顺序和验收条件](../../archive/plans/PLAN_UX_2026-12-13.zh-CN.md) · [功能覆盖与回归](coverage.md) · [docs 索引](../../README.md)

下载仓库后用浏览器直接打开本目录的 `index.html`，无需启动 Lisa。GitHub 的文件浏览页只显示源码。离线单文件副本可以独立打开，目录版还提供通向 Markdown 和源码的链接。建议在桌面查看 Mac 与 Fleet，在 Web 页使用宽窄切换。窄窗口下通过下拉列表选项和信息按钮看步骤。

| 分组 | 直达提案 | 审查证据 |
|---|---|---|
| Web | [W1 开场](index.html#W1) · [W2 历史](index.html#W2) · [W3 连接](index.html#W3) · [W4 新建](index.html#W4) · [W5 操作与结果](index.html#W5) | [Web 工作台](web.md) |
| Mac | [M1 工作区](index.html#M1) · [M2 状态](index.html#M2) · [M3 委派](index.html#M3) · [M4 配对](index.html#M4) · [M5 房间](index.html#M5) | [Mac 原生窗口](mac.md) |
| iOS | [I1 首次连接](index.html#I1) · [I2 房间](index.html#I2) · [I3 草稿](index.html#I3) · [I4 审批](index.html#I4) · [I5 交付物](index.html#I5) | [Lisa Pocket](ios.md) |
| Web 与 Mac 共用 | [F1 本机](index.html#F1) · [F2 待办](index.html#F2) · [F3 审批](index.html#F3) · [F4 指令](index.html#F4) | [Fleet 工作台](fleet.md) |

## 如何查看和复核

2026-12-13 已在对话中确认全部 19 项。实现纳入 [Lisa 0.36.0 与 Pocket 1.6](../../RELEASE_v0.36.0.md)。原型和基线沿用原审查资料。「实测」是当前分支的产品界面截图，按编号展示一处代表性状态。预览宿主、模拟器及故障注入的范围见[实施记录](implementation.md)。

1. 「原型」可操作，「基线」是改动前的静态对照，标题标出来源。W1 和 W3 可切换模拟的日历配置。复位、换配置、换主题或切换评审项会重置演示数据。「放大」会暂时隐藏评审控件。
2. 「确认」「需调整」「暂缓」互斥，重复点击取消选择。意见可单独保存。在演示区模拟批准、删除、配对或启动任务均不会更改真实产品或评审决定。
3. 右上角「复核记录」可检查漏项、复制或下载 Markdown。记录只保存在当前浏览器，不能自动同步到仓库、另一份文件或聊天。浏览器可能限制本地文件存储，关闭前请导出。此处记录本次打开页面后的复核意见，空白项不改变已确认的实施范围。

## 基线和方法

- **版本**　`275d36acc12af6b00f7a4cc954a8ecd8547f6fb4`。本次仅审查主线，不含另一个分支的本地未提交变动。角色、场景和字体来自仓库。操作对象、指令、时钟和账号均为示例。未接入真实模型、OAuth、支付、推送或生产中继。
- **Web**　执行 `npm ci` 和 `npm run build` 后，在 [隔离测试实例](../../../tests/e2e/helpers/lisa-server.ts)运行 Chromium。桌面 1220 × 788，手机 390 × 790。采用简中和 Calm，另有 [Nebula 对照](current/chat-dark.webp)及[概览](current/dashboard.webp)。[Web](web.md#复现与验证)和[Fleet](fleet.md)记录注入的失败、延迟、主机和审批示例。当前 Fleet 操作图来自独立页，入口图来自嵌入页。
- **Mac**　原生对照来自临时调试宿主中的 SwiftUI / AppKit 视图，包含欢迎、菜单、委派和[离线账号](current/mac-offline.webp)及[配对预览数据](../../../packaging/mac-client/Sources/Lisa/CloudPreview.swift)。用视图缓存导出，不包含真实桌面或用户账户。预览宿主的默认图标、窗口尺寸和系统材质可能不同。M5 用 [560 × 560 本机房间页面](current/room.webp)作正常状态参考。
- **iOS**　由 XcodeGen 生成工程并构建 Debug 版，在新建 iPhone 17、iOS 26.4 模拟器采集[欢迎](current/ios-welcome.webp)、[房间](current/ios-0.webp)、[对话](current/ios-1.webp)和[我的 Mac](current/ios-2.webp)。后三者使用[测试配对参数](../../../packaging/ios-companion/Sources/AppState.swift#L155)连接一次性本机实例。I3–I5 的对照为相邻入口，不是故障现场。HTML 设备框、菜单和状态栏用于模拟布局。
- **覆盖限制**　改动前的截图和原型仅用于解释原始决策。当前分支的测试和剩余实机检查单独记录。未改动的导航、工具和系统菜单有些只作视觉参照。

## v0.35.0 评审时执行的检查

| 对象 | 结果 |
|---|---|
| 产品 Web | 52 项 Chromium E2E 通过。涉及 birth、key-gate、main-shell、mobile-shell、chat-controls、tasks-ui、design-review、control-fleet、fleet-timeline。另做的故障注入暴露了现有测试未覆盖的问题。 |
| Mac 工程 | `swift test --package-path packaging/mac-client` 通过 48 项，包括安装、云端、工作区与房间相关逻辑。 |
| Pocket 工程 | LisaPocket scheme 147 项单测和 3 项键盘界面测试通过。真实中继与局域网恢复用例因缺实机测试配置跳过 1 项。 |
| 交互评审页 | [检查脚本](check.mjs)覆盖 19 项的两套外观、对照图、窄屏、Fleet 决定和草稿、评审意见保存与导出。可用 Chromium 和 WebKit 独立运行。 |

在仓库根目录安装项目依赖和对应的 Playwright 浏览器后，执行以下命令。脚本使用临时浏览器上下文，不访问真实应用。

~~~sh
node docs/design/2026-12-13-ux/check.mjs chromium
node docs/design/2026-12-13-ux/check.mjs webkit
~~~
