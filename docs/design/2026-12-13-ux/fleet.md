# Fleet 工作台与待办审查

2026-12-13 · [v0.35.0](../../RELEASE_v0.35.0.md) · **已确认** · [分支实测](./index.html?view=implemented#F1) · [实施记录](implementation.md) · [交互评审](./index.html#F1)

Fleet 在 Web 和 Mac 本机工作区共用一套页面。这一版已经具备并行执行、隔离分支、逐轮检查点、评论、PR、验证、终端和预览。当前风险主要在进入工作台之前，以及点击按钮后指令到底发给谁。原型聚焦控制中心内容区。沿用现有颜色、字体和图标，不重新设计其余页面。

## [F1　本机也能开始](./index.html#F1) · P1

[控制中心](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L6750)把本机观察会话和「远程 Mac」分开。进入第二项后，[首屏文案](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/index.html#L12)强调「另一台 Mac」，[实际设备列表](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L331)已经能显示「本机 · 直接运行」。只有一台电脑的人需要点进看似不适用的入口才能发现这个能力。

- **提案**　控制中心区分「本机会话」「Fleet 工作台」和 F2 的「需要我」。按设备显示已登记项目。选本机时无需先配对，离线设备不能开始任务。工作区的名称和执行位置保留到确认指令时。
- **对照**　[带本机设备的当前页](current/control.webp) → [选择位置](fleet.html#F1)。选 Mac Studio 看离线提示，回本机点 LISA，再核对具体任务。示例预设两台设备与已登记项目，Atlas 演示空列表。
- **验收**　保留现有 `#control/remote` 入口和独立 `/fleet` 路径。[本机权限检查](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/server.ts#L3143)仍然决定是否能进入。切换设备使旧请求失效，不能继承另一台的项目、草稿或控制权。保留本机设置、登记、配对、取消授权与维护功能，原型未复刻这些未调整的页面。

## [F2　让待办直达原请求](./index.html#F2) · P0

[聚合接口](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/server.ts#L3767)只对本机所有者开放。它按 needs-me 计数，Fleet 侧取[本机至多 50 条候选记录](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/remote/fleet/host-service.ts#L658)。[当前页面](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L1642)取前 12 个非运行中条目，混入已完成和失败项。拉取失败时整个区块消失。仅有结果时也可能显示「需要我 · 0」。

[各来源链接](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/needs-me.ts#L97)并不都指向具体对象。Warden 返回 `/#warden`，但[主视图表](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L6324)没有 warden，且[路由处理](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L7523)只认已有视图。审批浮层是[单独挂载](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L7577)的。Tasks 和会话只指向页面。

- **复现**　在简中 Chromium 进入 `/#control/remote`，让 `/api/needs-me` 返回一条 Warden 请求、一项失败和一项完成。[标题显示 1，下面有三行](current/needs.webp)。点击 Warden 行，地址变成 `/#warden`，`#viewControl` 仍是活动视图。这验证了路由缺口，不能据此断定独立浮层也不可用。
- **提案**　[待处理与最近动态](fleet.html#F2)分列，只统计待处理。点周报进入对应原请求，用「重新核对请求状态」模拟它已在另一窗口处理，再返回核对计数。点「刷新」模拟读取失败，保留时间和重试。失败时直接进入 Fleet 条目可以检查已过期状态。
- **验收**　以来源、宿主和对象 ID 定位，Warden 打开现有完整请求，任务定位任务详情，会话定位对应会话，Fleet 重新核对执行机和运行。不要把预览正文放进 URL。保持各来源原有权限和审批路径，过期或找不到时不可提交、不可误开第一项。13 条以上所有待处理项都应可到达。整次刷新失败与确实为空分开。服务端目前会将部分来源错误降级为空列表，若要可靠判空须先补每个来源的读取结果，旧版返回不完整时不能断言所有来源均已清空。

## [F3　在上下文中审批](./index.html#F3) · P0

[当前审批卡](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L787)直接列出工具、JSON 和单次操作。完整输入已有保留价值。用户要自行核对附近的设备、工作区、任务与输入中的改动。P0 是因为批准会产生真实影响，未发现错误执行的证据。

- **对照**　[现有 Edit 卡](current/approve.webp) → [设备、工作区、文件差异与原文](fleet.html#F3)。与 [I4](index.html#I4) 使用同一个任务 `5c4d291a` 和同一份输入。演示时钟为 09:41，请求在 09:43 到期。两个原型独立模拟，决定不会跨页同步。
- **验收**　只有可准确解析的 Edit 输入才派生差异。始终保留原文，长行可完整读取，不能隐藏其他参数。依据[当前审批能力与时限](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/remote/fleet/host-service.ts#L876)判定可用动作。提交后分清「收到决定」与「执行成功」。过期、权限撤销、换机、回执不明、换一轮请求均不能沿用旧决定。手机另按[每项分享权限](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L1564)判断。

## [F4　分开新建与追加](./index.html#F4) · P0

[命令面板的「新建任务」](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L1671)只聚焦输入框。[等待追加时](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L737)同一个表单隐藏启动按钮并改成继续任务，[提交分支](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L1354)会转到当前任务的 messages。切换[任务](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L772)或[工作区](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L1392)会清空文本。

- **复现**　对执行机响应注入一条 waiting 且 append 为真的任务。按 ⌘K 并点击「新建任务」，[实测标题仍为「继续当前任务」](current/follow.webp)，追加按钮仍可见。未向真实任务发送文本。
- **提案**　[输入草稿](fleet.html#F4)，按 ⌘K 或点击右上角新建。写另一份草稿，来回切换。比较目标、任务 ID、上下文、分支选项与回执。命令面板的按钮也可用鼠标打开。
- **验收**　新建只走 `/runs`，追加只走目标 `/runs/{id}/messages`。按当前账号、设备、项目、模式和运行隔离内存草稿。收到明确回执只清相应草稿，未决操作沿用[收据核对机制](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L899)。权限变化和轮次结束不能把正在编辑的追加转换成新建。保持多方案、先计划、脚本信任、逐次许可和费用提示原有语义。

## 实施边界

本轮保留[逐轮差异与还原](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/index.html#L42)、[PR 与验证](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L1203)、[预览和终端](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/fleet/fleet.js#L1089)等专业能力。将其作为回归路径，检查切换任务时结果与选中对象同步，尤其要验证旧预览不能写入、未通过验证不能标成完成。命令面板只演示与本轮相关的命令。合入时在[控制中心用例](../../../tests/e2e/control-fleet.spec.ts)和[时间线用例](../../../tests/e2e/fleet-timeline.spec.ts)补上述场景，并在真实已授权的设备上验收。
