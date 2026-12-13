# Lisa Pocket 体验审查

2026-12-13 · [v0.35.0](../../RELEASE_v0.35.0.md) 仓库内的 [Pocket 1.5 工程](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/project.yml#L17) · **已确认** · [分支实测](./index.html?view=implemented#I1) · [实施记录](implementation.md)。依据 SwiftUI 视图、状态和模型代码，未以 App Store 构建或真机行为作结论。下文点击编号可在浏览器打开独立原型，查看原型请到[三端评审页](./index.html#I1)。

保留 [Room、对话、我的 Mac 三个标签](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/App.swift#L20)及其分工。Room 让人知道 Lisa 在做什么，对话用来表达意图，我的 Mac 用来看电脑上的工作。最容易误判的是**切换后内容去哪里、这里究竟能做什么、空白是否代表没有工作**。五项改动沿现有路径回答这些问题。

## 首次连接与日常使用

### [I1　首次连接少选一次](./ios.html#I1) · P1

- **现状**　[欢迎页](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/Onboarding/OnboardingFlow.swift#L80)选云端直接登录，选 Mac 却跳到 [相同的二选一](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/Onboarding/OnboardingFlow.swift#L93)。拿着已打开二维码的电脑，还要经过安装、启动、出码才能扫码。欢迎页说明了功能，数据去向主要见于[隐私说明](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/AssistantViews.swift#L38)。
- **提案**　同屏标出对话分别存放在哪里，保留 AI 服务商提示。Mac 直接进入配对页，把安装指导放进按需展开的入口。已装用户从欢迎页点两次即可开始扫码，未装用户仍可走 Mac app、Homebrew、npm 的[原有引导](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/Onboarding/OnboardingModel.swift#L16)。
- **演示**　连接我的 Mac → 扫描二维码 → Mac 拒绝 → 扫描新配对码 → 进入 Room。可改走手动输入、稍后再说或云端入口。这里演示的是局域网二维码，远程安全配对另有校验流程。
- **验收**　取消回到选择页，稍后设置可重新进入。保持[手动输入与扫码互斥](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/Onboarding/OnboardingFlow.swift#L221)和[真实连接校验](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/Onboarding/OnboardingFlow.swift#L366)，被拒绝的凭据不盲重试。云端登录不经过 Mac 引导。直接扫码分支须同步修改 [步骤进度](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/Onboarding/OnboardingModel.swift#L10)的计算，不能暗示已完成安装向导。

### [I2　房间先看待办](./ios.html#I2) · P1

- **现状**　[主视图](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/RoomView.swift#L64)先展示插画与九宫格，随后是记忆和待办。插画下的[数量只含待授权会话](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/RoomView.swift#L167)，[待办总数](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/RoomBriefing.swift#L55)还计入收件箱请求、错误和等待输入等会话。同屏两个数量的含义不同。查日常交付物通常还要经过[总览](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/HomeView.swift#L39)。
- **提案**　在阳光房与九宫格之间放一行待办摘要，点击进入明细。只用现有 `RoomBriefing` 的同一份快照，区分全部成功、部分来源不可读和真正空白。下一行直达任务与交付物。已远程配对的场景展示共享 Fleet 入口，数据和数量始终单列，不宣称实现了 Web 的全局队列。
- **演示**　点待办，在一次来源加载失败时重试。查看回信提醒，移除后返回 Room。也可以先移除再重试，观察摘要仍保留未知状态。
- **验收**　390 点宽、标准字号的示例首屏能看见两行。局部失败时保留已知请求，只有所有适用来源都返回成功且为零才显示暂无待办。移除的是 `handoff` 提醒，不发送邮件。授权请求沿用[完整字段和摘要绑定](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/RoomBriefing.swift#L170)。保留现有设备选择、未读回顾、场景热点、全部九个入口和记忆阅读路径。在 iPad 双栏与辅助字号下验证相同阅读顺序。

### [I3　切换前保护草稿](./ios.html#I3) · P0

- **现状**　用户在 Mac 对话里输入未发送的内容，离开 Wi-Fi 后点[横幅中的云端按钮](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/App.swift#L79)。[切换](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/AppState.swift#L346)触发 [activate](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/AppState.swift#L371) 并通过 [config 身份](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/App.swift#L31)重建视图。[草稿属于 ChatView 本地状态](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/ChatView.swift#L270)，[已有暂存逻辑](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/ChatView.swift#L338)针对会话过期，不能推断主动切云也有同样保障。存在未提示丢失的风险。
- **提案**　先提供原连接重连。切换前说明对话和记忆独立，若有草稿，主按钮留在当前 Mac，破坏性操作明确写出丢弃。取消时保留手机输入框中的原文，未上传或持久化到 Mac。清空文本再点切换可见无草稿版本。
- **演示**　编辑草稿 → 切换 → 留下并保留草稿 → 重连。再次进入 I3 可查看丢弃并切换后的独立云端登录页。
- **验收**　横幅从其他标签进入也检查当前对话是否有未发送输入。确认前不改配置，取消后原文逐字不变，恢复网络不自动发送。确认后旧对话、草稿、接收方许可均不跨连接。保留[会话内、按目的和接收方校验的 AI 许可](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/AISharingConsent.swift#L27)。同账户过期重登逻辑单独回归。

## 在手机上处理工作

### [I4　辨明 Fleet 审批权限](./ios.html#I4) · P0

- **现状**　[列表已经有访问标签](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/FleetView.swift#L39)，但 [accessLabel](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/FleetModels.swift#L34) 将「没有审批权限」和「本次请求已过期」都归入只读。把后者引向 Mac 再批，会让用户误以为同一请求仍有效。完整审批输入和单次授权已经存在。
- **提案**　仅对当前 Mac 主动分享且可观察的任务分组。满足现有条件的请求列在上方。仅查看、已过期、已发送等待更新分别给出下一步。首屏只呈现任务、工具、目标和期限，决定按钮仍在核对完整输入之后。与 Fleet 示例共用 `MacBook Pro / LISA / 5c4d291a`。
- **演示**　分别进入只读和过期任务。回到顶部，查看任务时间线 → 查看完整请求 → 仅允许本次或拒绝。返回列表后不能再次作答。
- **验收**　[能力、请求完整性和截止时间](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/FleetModels.swift#L36)全部满足才可审批。只有[主机返回了可判定的期限](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/remote/fleet/host-service.ts#L3777)才显示过期，缺少有效证据时不推断。点击时仍校验同一主机、任务、摘要和[当前时间线](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/FleetModels.swift#L149)。请求变化、退后台或换机后旧页不能提交。[结果未知与回执丢失](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/FleetModels.swift#L168)保留原有不同处理。已接收不等同于已执行。Pocket 不新增发起、改写或取消 Fleet 任务的能力。

### [I5　找回任务与交付物](./ios.html#I5) · P1

- **现状**　[任务列表](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/TasksView.swift#L47)的错误与空数组是两个独立条件，首次请求失败可能同时看到错误和「还没有任务」。筛选无匹配也出现首次引导。交付物藏在[最近执行记录](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/TasksView.swift#L197)中，排在执行控制之后。
- **提案**　按能力、加载、错误、成功空列表、筛选无匹配、正常结果的顺序选择状态。读取成功后把最近执行结果和可预览文件提前，保留历史及现有管理操作。
- **演示**　重新加载 → 目标 → 查看全部 → 每日阅读简报 → 阅读简报.md。首次空列表可从 I1 完成配对后进入 Room → 任务与交付物。
- **验收**　首次读取失败不显示创建指导，重试保留筛选。无匹配时一键清除筛选，不重跑任务。遵循[能力与旧版本回退](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/TasksView.swift#L109)，不把禁用解释为空。预览只使用[已有客户端接口](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/TasksView.swift#L298)，不扩大文件访问范围。

## 覆盖与回归边界

| 检查面 | 本轮结论 | 上线前回归 |
|---|---|---|
| 视觉与可达性 | 保留 [纸色、植物绿、深色适配和衬线标题](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/Theme.swift#L4)，复用[同源阳光房、肖像与贴纸](../../../src/web/assets/visuals/soft-ink-v1/manifest.json)。状态同时有文字和图形。 | 中英文、长设备名、动态字体、VoiceOver、减少动态效果、窄屏和 iPad 分栏。 |
| 个人助理 | 对话已有[回复重试](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/ChatView.swift#L498)、停止和[可编辑建议](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/ChatView.swift#L530)，本轮只改连接中断时的决策。 | 本地与云端对话分离，额度耗尽与普通网络故障分开，取消共享保留草稿。 |
| Mac 控制与隐私 | 保留[会话事件重连与小组件快照](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/RosterView.swift#L34)、[切后台遮盖](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/ios-companion/Sources/App.swift#L49)、锁屏及独立的 AI 授权。 | 在真实主机上验证断网重连、共享撤回、锁屏、通知跳转和账号切换。 |
| 辅助界面 | 总览、控制台、感知、记忆、知识库、回顾、账户、购买和通知不提独立改版。 | 保留原有入口、授权、管理能力和返回路径。 |

原型只模拟上述决策。登录、扫码、网络响应、许可和审批回执均为本页固定样例，不调用摄像头、服务端或支付系统。相邻的未改页面用摘要表示，未复刻所有操作。代码基线与演示状态相互独立。确认后建议先做 I3、I4，再做 I1 与 I2，最后用 I5 串起任务入口和结果。五项均优先使用现有客户端状态与 API，各自可独立回退至原入口。
