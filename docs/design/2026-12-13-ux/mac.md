# Lisa Mac 体验审查

2026-12-13 · [v0.35.0](../../RELEASE_v0.35.0.md) · **已确认** · [分支实测](./index.html?view=implemented#M1) · [实施记录](implementation.md) · [打开三端评审](./index.html#M1)

Mac 的独特价值在于桌面工作中随时看见 Lisa、调用本机工具，离开电脑后还能连接 Pocket。最值得先解决的两个问题都发生在刷新失败时。菜单栏可能把未知误报为空闲，设备窗口可能让人继续核对过时的信息。先纠正这两处反馈，再优化首次选择、委派与房间恢复。

下列结论来自原生代码、接口及对照视图。故障路径由代码推演，尚未用真实账户、远程设备或模型复现。点击编号可在评审页确认，点击「演示」可独立打开 HTML。所有操作都用模拟数据。窗口下方的本机聊天和云端登录使用静态底图，后者取自[上次设计审查](../2026-11-13-mac-web-review/current/cloud-login-calm-1200x800.png)，仅示意切换后的落点。菜单和系统桌面只演示相关入口。

## 首次使用与切换

### [M1　选择工作区](./index.html#M1) · P1

[欢迎视图](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/Workspace.swift#L33)给云端默认回车动作，使用本机的说明排在次要按钮下方。此后[窗口右侧](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/MainWindow.swift#L67)和[工作区菜单](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/AppDelegate.swift#L389)只列名字。用户可能误以为同账号即可同步历史，或没料到切到云端会关闭独立房间、隐藏 Island 并撤销截图热键和菜单栏状态项。[实际切换逻辑](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/AppDelegate.swift#L47)也没有主动结束本机后端，文案不应承诺本机任务停止。

- **提案**　欢迎页并列两个选择，保留 Soft Ink 角色。选项下直接说明历史分开保存。切换时在目标项内预告影响，当前项打勾。无需增加一次确认。
- [演示](./mac.html#M1)　选「我的 Mac」，点窗口右上的工作区选择器切至 LISA Cloud，再从菜单栏切回。观察本机状态菜单的变化。
- **验收**　两处切换结果相同。首启需主动选择，取消展开不改变偏好。保留[老用户恢复策略](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/Workspace.swift#L13)、[云端独立 WebView](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/CloudWorkspace.swift#L4)和本机功能的作用域。回归 721 × 500 最小主窗、双语长文本和键盘选择，必要时允许滚动。

## 菜单栏与工作委派

### [M2　菜单栏状态](./index.html#M2) · P0

[每十秒轮询](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/MenuBarController.swift#L90)分别请求服务状态和助手会话。后者失败时回退为空数组，是否离线只由前者判定。若服务可达，空数组在[聚合逻辑](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/MenuBarController.swift#L136)中会显示空闲。等待用户的请求可能从摘要里消失。

- **提案**　上方报告本机服务是否在线，列表独立报告新鲜度。读取失败时以警告取代实时计数，按上次成功时间明确标示历史记录并弱化其颜色。刷新按钮放在标题侧。保持助手状态顺序、最近想法与委派、配对、打开聊天入口。
- [演示](./mac.html#M2)　比较右上角警告和 10:21 的记录，点「刷新」查看等待确认与运行中的助手。可从同一菜单进入 M3、M4。
- **验收**　分别注入服务在线且列表超时、列表成功为空、列表恢复有数据、服务离线四种结果。只有成功返回空数组才判列表为空。首次失败时沿用同一警告并省去历史记录。快照仅存当前工作区内存，切换时清空。防止迟到响应覆盖新数据，刷新打开的弹层时保持键盘焦点。后端离线仍保留[原有启动和设置路径](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/MenuBarController.swift#L285)。不把会话数解释为整个 Fleet 待办数。

### [M3　委派前检查](./index.html#M3) · P1

[原生弹窗](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/MenuBarController.swift#L670)固定显示三项，空输入会直接关闭，提交失败后仅弹出错误。相比之下，[Web 弹窗](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L5091)已经接入可用性检查并保留失败输入。原生端可直接复用[同一接口](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/server.ts#L4929)。

- **提案**　按行展示托管方式和本机命令。未检查或不可用的终端项给出原因并禁止选择，检查或更换助手都保留草稿。启动中锁定重复操作，明确失败时原位恢复，成功后给出回执和返回列表的路径。
- [演示](./mac.html#M3)　编辑描述并检查可用性。Claude Code 缺失，Codex 可选。首次选择 Codex 启动会模拟命令失效。换 Lisa 或重新检查后再次手动开始，核对原文和回执。清空输入也可检查禁用态。
- **验收**　同时依据[终端总开关与单个助手可用性](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/agents/pty.ts#L269)，不推断登录、额度或执行成功。未收到明确结果时禁止自动重发。成功仅指启动被接受，不能标成任务完成。保持现有托管和 PTY 路径，Fleet 的分支、审批与验收另在工作台完成。

## 远程设备和陪伴窗口

### [M4　核对配对请求](./index.html#M4) · P0

[连接模型](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/CloudConnectionModel.swift#L107)刷新失败时标记不可用，但保留此前的 pending。设备窗口仍会[逐项绘制请求](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/RemoteDevicesWindow.swift#L100)，[卡片](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/RemoteDevicesWindow.swift#L184)仅按 busy 禁用。已有[服务端旧码拒绝测试](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/remote/host.test.ts#L898)。这里关注的是界面可能引导人重复核对失效请求，没有发现凭旧码绕过授权的证据。

- **提案**　本机状态读取失败时，保留上次看到的设备名，隐藏旧码，暂停核对。读到有效请求后再显示完整三组字符。二次确认继续说明设备、作用范围和旧版配对风险，允许取消或忽略。
- [演示](./mac.html#M4)　点「重新检查」，核对林的 iPhone，先取消，再允许或忽略。此处为同账号远程配对，[Pocket 首启](./index.html#I1)展示的局域网扫码是另一条路径。
- **验收**　打开确认框后继续监听刷新，读取失败或设备、核对码发生变化就撤销当前确认。只有一次新的人工核对可以提交。设备已撤回时沿用空列表，409 时保留现有错误。不能仅按中继在线状态判定局域网可用性。保留[旧版警告及授权、移除确认](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/RemoteDevicesWindow.swift#L160)。

### [M5　房间恢复](./index.html#M5) · P1

[独立房间窗口](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/RoomWindow.swift#L56)首次创建时加载页面，再次打开复用现有实例。[导航代理](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/RoomWindow.swift#L127)处理放行和完成，没有像[云端主窗](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/CloudWorkspace.swift#L119)一样处理导航失败。若首次加载失败，重复打开可能仍没有房间内容。

- **提案**　原生窗口内使用随包静态插画与简短说明，提供重试和返回主窗口。成功后撤下遮罩，恢复房间原有内容。
- [演示](./mac.html#M5)　重试后点红色关闭钮，再通过「显示 → 打开房间窗口」复用已加载场景。也可从失败页直接返回主窗。
- **验收**　模拟导航前失败、加载中失败、重试成功和切云取消。重复点击只允许一次在途请求。取消导航不弹错误。补充[房间窗口测试](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Tests/LisaCloudTests/RoomWindowTests.swift#L4)，维持本机地址限制、最小化暂停、关闭后停止渲染。360 × 360 最小尺寸也应能操作两个按钮。

## 保留并回归

- [设置与屏幕建议](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/PreferencesController.swift#L54)继续按用户选择开启。[Island](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/Island/IslandController.swift#L31)只在本机工作区生效。[建议仅预填、截图成功再前置](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/AppDelegate.swift#L84)，不自动发送。
- 保留[本机自动启动](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/BackendController.swift#L100)和[离线重试](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/WebContent.swift#L334)。不要把单次列表读取失败升级为重启服务。
- 保留[本机账号应用和退出前的中断提示](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/AccountWindow.swift#L71)。账号登录、授权手机、切换工作区各自独立。网页内的聊天和任务界面参见 [Web 审查](./web.md)。
- 沿用[原生浅深色语义色](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/packaging/mac-client/Sources/Lisa/CloudComponents.swift#L4)。在五项范围内同步中英文文案，验证 VoiceOver 对状态、设备名、核对码与禁用原因的朗读。关闭弹窗后将焦点交还入口。
