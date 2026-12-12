# LISA 工作台改进方案：先补齐标配，再以治理胜出

> 状态：0.35.0 已实现六期的大部分；未完成项见[发布说明的「Not in this release」](RELEASE_v0.35.0.md#not-in-this-release)。日期：2026-12-11。代码基线：`f45c07c`（v0.34.0）。
> 依据：[T4 类编程 agent 工作台调研](RESEARCH_T4_AGENT_WORKSPACES_2026-12-11.md)。文中的能力编号（A1、B2 等）指向该调研的能力对照表。本方案接续[从 T3 Code 引入的 Fleet](PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md)。

"T4 类"编程 agent 工作台已经收敛到同一条回路——导入任务、建隔离工作区、并行运行并盯住 agent、审 diff、开 PR、合并、归档——竞争点转向 agent 在哪里跑、从哪些终端够得着、PR 生命周期自动化到什么程度；LISA v0.34.0 在这条回路上**治理最强、工作台最弱**。按[调研](RESEARCH_T4_AGENT_WORKSPACES_2026-12-11.md)对同类 21 项标配的逐项核对，LISA 完整具备 4 项、部分具备 10 项、缺失 7 项：完全缺失的是工作区生命周期脚本、行内评论回传、可交互终端、内嵌预览、内置文件查看和"在 IDE 打开"，而每任务 worktree、任务界面里的提交/PR/合并只在局部路径上存在。根因是 LISA 把能力放在两条互不相通的轨道上：能力最深的 Fleet（时间线、每轮检查点、交接、恢复、合并、沙箱与逐次审批）只支持 Claude Code 与 Codex、只能跑在另一台配对的 Mac 上、且只收 API key；覆盖最广的 dispatch 能以用户自己的订阅登录无头启动七种 CLI，却是发出即不管，没有后续轮次、审批和 diff。竞品一侧，Orca 的主打已从并行 worktree 换成由 Slack/Linear/GitHub 触发的 Bots，Mira 主打多人共享空间、"需要我"分诊和多账号轮换，T3 Code 一个月内把对外 MCP、跨机器联动和工作流做深，T4 Code（现名 Omperator）自 2026 年 7 月后未再发版，只有设计参考价值。建议分六期：前三期把 Fleet 的审查闭环开放给本机，并补齐隔离、审查交付、终端/预览/通知三组标配；后三期做可编程控制面与工单入口、best-of-N 与目标编排、多人与 IM Bots。五十项主打卖点全部有落点，其中六类不建议照搬——默认跳过权限、多账号自动轮换、积分转售、厂商托管云、成员以主人身份无沙箱操作、完整 IDE 与内置协作套件——各给出替代做法。同类产品的共同短板（无系统级沙箱、worktree 不隔离端口与数据库、人工审查成瓶颈、订阅计费与厂商存续风险）正好对着 LISA 已有的 Seatbelt 沙箱、Warden 签名审批、长期记忆和开源本地优先，这是 LISA 应当放大的差异。

## 六期路线：前三期补标配，后三期做差异化

排序原则是先让一个只有一台 Mac 的用户走通完整回路，再去追别人的差异点。每一期都沿用 LISA 已有的安全语义：对外写操作过 Warden、不确定的结果如实标为未知、自主运行默认不启动 agent。

### 第 1 期：把 Fleet 开放给本机，做到一任务一 worktree

**目标。** 单台 Mac 的用户也能用上时间线、检查点、合并；每个任务自动获得自己的 worktree 与分支；仓库内声明生命周期脚本与端口；新 agent 靠配置接入而不是改五处代码。覆盖 A1、A3 至 A10、B1、B2、B3、B5、C5 的 agent 范围、D8。

**设计。** 复用上，第一步是放开 owner API 对本机的过滤 ([src/remote/fleet/api.ts:83-88](../src/remote/fleet/api.ts))，代码盘点认为这是让单机用户拿到完整审查闭环的最小改动。第二步在 `FleetHostService.createWorktree` 与 `createCheckpointWorkspace` 上把"主人手动建一个长期 worktree workspace"改成"每个任务自动建一个具名分支的 worktree"，并允许选基线分支 ([host-service.ts:1179-1205](../src/remote/fleet/host-service.ts), [checkpoints.ts:73-106](../src/remote/fleet/checkpoints.ts))。第三步把 `hostBusy()` 的单槽闸门放宽为可配置的 N 槽并排队，锁沿用 `cwd-lock.ts` ([host-service.ts:483-489](../src/remote/fleet/host-service.ts), [cwd-lock.ts](../src/integrations/cwd-lock.ts))。新增的是一份仓库内配置（setup、run、teardown、共享目录），并直接读取 Codex、Claude Code Desktop、Orca 三家共用的 `.worktreeinclude`；向脚本注入根路径、工作区路径、工作区名和**每工作区唯一端口**，同时提供 `CONDUCTOR_*` 别名——Orca 自己也是这么接住 Conductor 用户的 ([orca.yaml](https://orca.dev/docs/model/orca-yaml), [Codex worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees))。脚本在 `workspace-write` 沙箱档内运行，首次运行与内容变更后都经 Warden 审批并保存信任 ([sandbox.ts:100-137](../src/sandbox/sandbox.ts))。运行器分两档：现有的严格档不变（只有 Read/Edit/Write、逐次审批、API key）；新增工作台档，在 Seatbelt 把读写限定于 worktree 与私有 scratch 的前提下，给 agent 一个经审批的命令工具，使其能装依赖、跑测试 ([claude.ts:104-182](../src/remote/fleet/claude.ts), [src/sandbox/macos.ts](../src/sandbox/macos.ts))。agent 接入收敛为一份声明式描述符（命令模板、会话存储位置、能力位），扩展 `capabilities.ts` 与 `registry.ts`，顺手补上 `compare_agents`、`scheduled_dispatch` 对 Cursor、Gemini 的缺口并加入 Pi ([capabilities.ts](../src/orchestrator/capabilities.ts), [registry.ts:13](../src/integrations/registry.ts))。每个任务卡明示计费通道（订阅或 API key），不做静默回退，这是 Mira 值得照搬的一条规则 ([docs: models](https://mira.pro/docs/models))。

**验收场景。** （一）在一台 Mac 的同一仓库同时发起三个任务，分别用 Claude Code、Codex 和一个仅靠描述符注册的 CLI：出现三个 worktree 与三个分支，各有独立时间线与检查点；并发上限设为 2 时第三个显示排队，前一个结束后自动开始。（二）仓库带列出 `.env` 的 `.worktreeinclude` 与 setup 脚本：新 worktree 里 `.env` 已复制、依赖已装好，两个 worktree 的 dev server 监听各自端口且互不冲突。（三）首次运行仓库脚本弹出 Warden 审批；改动脚本后再次要求审批。（四）工作台档下 agent 试图写 worktree 之外的路径，被沙箱拒绝并在时间线留下 `tool_blocked`。（五）后端在任务中途重启，任务按现有语义标记 `outcome_unknown`，不静默恢复。

**风险与取舍。** 让 agent 跑命令会扩大攻击面，所以用"沙箱加档位"而不是照搬同类的跳过权限。订阅登录需要读到厂商 CLI 自己的配置目录，而现有沙箱整体拒绝 `/Users`，代码盘点明确指出这两者冲突；应先做技术验证，验证不通过就让订阅任务继续走 PTY 路径。多槽之后原来为单槽写的恢复逻辑要重写。worktree 会吃磁盘，保留策略（最近 N 个、运行中与固定的不删）必须同期上线，Codex 的默认值是保留最近 15 个 ([Codex worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees))。

### 第 2 期：在任务界面里走完评论、提交、PR、合并

**目标。** 任何任务都能在界面里看 diff、逐行评论并一次性回传、提交、推送、开 PR、看 CI、合并、归档，并能跳到本机 IDE。覆盖 D1 至 D7、A12 的合并守卫、F5、F6、F7。

**设计。** 数据基础已经在：每轮的文件标识与限量 diff 由检查点提供，追加轮接口可承载反馈 ([checkpoints.ts:108-123](../src/remote/fleet/checkpoints.ts), [host-service.ts:700-702](../src/remote/fleet/host-service.ts))。新增行内评论的存储与锚定，把一批评论序列化成一次追加轮，未解决的下次重发，做法与 Orca 的批注一致 ([Annotate AI Diff](https://orca.dev/docs/review/annotate-ai-diff))。在合并预览旁增加"推送并创建 PR"，复用 `github` 工具已有的 `gh` 参数构造，标题与正文由该任务所用的 agent 自己生成，不引入代理模型 ([merge.ts](../src/remote/fleet/merge.ts), [github.ts:1-40](../src/tools/github.ts))。PR 状态卡复用 `pr_status` 与 `github-pr` 观察者 ([pr_status.ts:68-72](../src/tools/pr_status.ts), [github-pr/observer.ts:1-22](../src/integrations/github-pr/observer.ts))。把目前无人调用的完成证据闸接到"标记完成"与"合并"之前，要求测试通过、截图与 PR 链接 ([evidence.ts:1-13](../src/orchestrator/evidence.ts))。单文件签名恢复扩成 T4 式的按文件保留或丢弃 ([restore.ts](../src/remote/fleet/restore.ts))。再加一条仅限 loopback 的"在编辑器打开"路由、只读文件树加轻量编辑、工作区内容搜索，以及 PR 合并或关闭后的自动归档与 worktree 清理。

**验收场景。** （一）在某一轮 diff 的两个文件上留三条行内评论，点一次发送：agent 收到一轮带文件与行锚点的消息，下一轮 diff 对应修改，未解决的评论在下次发送时重发。（二）任务结束后创建 PR：先预览分支、标题、正文与草稿状态，审批后推送并创建，任务卡显示 CI 通过、失败或进行中以及评审结论。（三）没有测试通过记录时，完成按钮被证据闸拦下并说明缺哪一项。（四）远端 PR 与本地 worktree 不一致时合并被阻断并提示原因。（五）PR 合并后任务自动归档，worktree 经二次确认后清理。（六）在检查器里点"在编辑器打开"，对应 worktree 在本机 IDE 打开。

**风险与取舍。** Fleet 的合并会并入 worktree 创建以来的全部差异而非仅 agent 的改动，PR 路径要沿用同样的如实标注 ([FLEET.md](FLEET.md))。推送与建 PR 是对外写操作，必须过 Warden。Fleet 合并禁用 Git 钩子，而 PR 推送是否触发本地钩子需要显式选择；T3 的做法是低于 Full access 时每次询问 ([T3 permission modes doc](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/permission-modes.md))。64 KiB 的单 diff 上限对大改动不够，需要懒加载。编辑器只做查看与轻改，不追 LSP。

### 第 3 期：可交互终端、预览面板与一条"需要我"队列

**目标。** 终端可交互且会话在后端重启后仍在；worktree 的 dev server 有预览面板；Fleet 事件进入推送、灵动岛与 Live Activity；所有来源的待办并成一条队列；用量与限额可见。覆盖 A11、B4、B6、B7、B9、B11、C1、C2、E6、F1、F4、F9 至 F15、F17。

**设计。** 终端在现有 PTY 流之上加 xterm.js 与原始按键输入端点，并把目前只对 Claude 生效的 resume-adopt 朝 T4 式的 TUI 与 GUI 交接扩展（Codex 一侧受限于缺少存活信号） ([pty.ts:347-380](../src/agents/pty.ts), [PTY_AGENTS.md](PTY_AGENTS.md))。PTY 进程交给独立守护进程持有，后端重启后重连并回放滚动缓冲。状态探测在读磁盘会话文件之外增加钩子与 OSC 标题通道，替换 4 秒静默推断，但钩子只注入 LISA 自己启动的会话。通知侧把 Fleet 的事件记录接到 `PushBridge`，于是 Fleet 审批也能走 ntfy/APNs、灵动岛和 Live Activity ([push.ts:203-253](../src/web/push.ts), [agent-roster.ts:50-66](../src/web/agent-roster.ts))；dispatch 与 PTY 会话反过来写入 Fleet 的持久时间线。"需要我"队列聚合 advisor 检测器、Warden 收件箱、Fleet 待批与 Task Engine 的 `awaiting_approval`，排序固定为需要我、失败、已完成未读、运行中 ([detectors.ts:36-224](../src/advisor/detectors.ts), [docs: sessions](https://mira.pro/docs/sessions))。预览面板指向第 1 期分配的端口；截图与窗口上下文接入追加轮 ([capture.ts:1-35](../src/vision/capture.ts))。用量从 `plan-usage.ts` 已解析的转录 `usage` 字段派生每任务成本，展示限额窗口与重置时间，触限后在重置时自动续跑 ([plan-usage.ts:1-27](../src/model/plan-usage.ts), [Conductor 0.99.0](https://www.conductor.build/changelog/0.99.0-auto-resume-for-claude-code-and-codex))。命令面板在现有 ⌘K 会话切换器上扩成可执行动作的面板并允许改键；计划模式与子 agent 卡片随终端和时间线一并呈现，这两项 LISA 目前都没有 ([main.js:3680-3710](../src/web/assets/client/main.js))。

**验收场景。** （一）在 Web 或 Mac 端打开某任务的终端，能运行全屏 TUI 并正确响应按键；重启 LISA 后端后终端重连，能看到重启期间的输出。（二）Fleet 任务请求审批而 Mac 未聚焦时，灵动岛转为等待态，Pocket 收到只含元数据的推送，点开直达审批；若已在别处处理则显示已处理。（三）队列里同时有一条 Fleet 审批、一条 Warden 审批、一条 PTY 等待输入，排序正确，逐条处理后清零。（四）任务面板显示该任务的 token 与估算成本以及 Claude 约 5 小时窗口的用量，不显示编造的剩余百分比。（五）点运行启动 dev server，预览面板显示该 worktree 的页面，截图可作为下一轮附件送达 agent。（六）触及订阅限额的任务在窗口重置后自行继续，并在时间线留痕。

**风险与取舍。** 守护进程的版本化、接管与退役是 Orca 缺陷最集中的地方（升级后旧代进程残留、更新杀掉会话），必须先设计再实现 ([Issue #9138](https://github.com/stablyai/orca/issues/9138))。推送坚持只含元数据；Orca 的推送可能带项目与 agent 文本 ([Notifications](https://orca.dev/docs/notifications))。APNs 需要 Apple 推送密钥，否则只有 ntfy。内嵌预览会增加内存占用，并发上限要与之联动。

### 第 4 期：让 Lisa、外部 agent、脚本和手机都能发起任务

**目标。** 补齐可编程控制面和任务入口：CLI、MCP、聊天工具、Pocket 都能发起并驾驶任务；工单成为任务来源；Task Engine 可以在审批下开编程任务；记忆与知识库进入任务上下文。覆盖 B2 的 ACP、C4、C7、C8、C9、C11、C12、E4、E5、E7、E8、E9。

**设计。** 现在 `src/tools`、`src/tasks`、`src/mcp`、`src/cli` 无一引用 Fleet，所以先给 Lisa 加一组 Fleet 聊天工具，再加 `lisa fleet` 子命令，语义对齐 T3 的 `--wait`、`--json` 与"等待输入"专用退出码 ([tools/registry.ts:170-182](../src/tools/registry.ts), [cli.ts:296-742](../src/cli.ts), [outside-agents.md](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/outside-agents.md))。在 Portable MCP 的工具目录下新增列出 agent、发起、读取、等待、追加消息等工具和只读、受监督、完全三档 scope，外部调用者不得超出被授予的档位，并提供事件订阅 ([mcp/server.ts:89-148](../src/mcp/server.ts))。agent 间消息照搬 Mira 的五个工具、大小上限与四道断路器，投递方式用 Orca 的投信加唤醒 ([docs: messaging](https://mira.pro/docs/messaging), [Orchestration](https://orca.dev/docs/cli/orchestration))。工单入口把连接器的资源选择器接到任务发起载荷，持久化工单与任务的关联，分支名取自工单 ([connectors/service.ts](../src/connectors/service.ts), [linear-driver.ts:44](../src/connectors/linear-driver.ts))。自动化方面，routine 或 watcher 命中后生成"待审批的编程任务草稿"，用 Task Engine 的 `awaiting_approval` 与 Warden 的任务审批把关，逐步替换只有次数上限的 `scheduled_dispatch`；闸门脚本借鉴 T3 的零 token 闸门 ([tasks/policy.ts:66-135](../src/tasks/policy.ts), [scheduled-dispatch.ts:1-34](../src/integrations/scheduled-dispatch.ts), [T3 workflows doc](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/workflows.md))。记忆与知识库在任务发起时注入项目约定与历史决定，或在工作台档向 agent 开放 Portable MCP。通用 ACP 接入补在第 1 期的描述符之上。

**验收场景。** （一）在 Claude Code 里经 LISA 的 MCP 发起任务，任务出现在 LISA 时间线；等待工具在需要审批时返回"需要输入"；只读 scope 的调用者无法发起。（二）`lisa fleet` 的发起命令可在脚本里用，退出码区分成功、失败与等待输入。（三）从 Linear 或 GitHub 的工单列表选一条，生成带工单链接、分支名和提示的任务草稿，确认后启动，任务卡显示关联工单。（四）每周 PR 巡检的 routine 命中后产生待审批草稿，未审批时不启动任何 agent。（五）对 Lisa 说让 Codex 复查昨天的任务，Lisa 调 Fleet 工具给出交接预览。（六）新任务首轮提示里有来自记忆或知识库的项目约定，时间线可见其来源并可关闭。（七）在 Pocket 上发起一个任务并全程跟进到审批。

**风险与取舍。** 连接器只读，README 明示通用写连接器尚未实现，所以先不把状态回写到工单，只在审批下经 `gh` 评论 ([README.zh-CN.md:99-102](../README.zh-CN.md))。外部 agent 获得发起权是新的攻击面，靠 scope、审批与审计三层约束。自主运行默认不启动 agent 的原则不变，只开"草稿到审批"这一条通道。记忆注入可能把个人信息带给第三方模型，必须可见、可关、按仓库白名单。

### 第 5 期：把审查瓶颈当主战场——best-of-N、目标室、自动修复、Design Mode

**目标。** 做同类里只有一两家有的能力，并且都指向"减少人工审查负担"：多方案比较选优、规格先行的目标编排、CI 与评审的自动回路、UI 上下文采集、会话分叉。覆盖 A12、B8、C5、C6、C10、D9、D10、D11、D13、F2、F3、F16。

**设计。** `compare_agents` 去掉按 agent 种类去重、worktree 路径改按"agent 加序号"，Control 里做并排比较界面（数据源是 `comparisons.json`），选中一份合并、其余清理；胜负依据是 `run_checks` 结果与证据闸而不是 diff-stat ([compare_agents.ts:96-211](../src/tools/compare_agents.ts), [comparisons.ts:32-38](../src/integrations/comparisons.ts), [run_checks.ts:66-70](../src/tools/run_checks.ts))。目标室建在 Task Engine 的 goal（里程碑加证据）之上，阶段照 Mira：对齐、确认规格、按任务图执行、只为四类决定打断、按证据验收，工人就是 Fleet 任务 ([tasks/types.ts:20-90](../src/tasks/types.ts), [docs: orchestrate](https://mira.pro/docs/orchestrate))。PR 回路接上尚未接线的 `buildPrPatrolSummary`：轮询、检查失败或新评审时唤醒对应任务，重试有上限并升级给人，停止条件参照 T3 的 PR watch；自动合并默认关闭，须证据闸通过并经签名审批 ([evidence.ts:1-13](../src/orchestrator/evidence.ts), [T3 source control doc](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/source-control.md))。审查导览复用 `review_diff`。Design Mode 在第 3 期的预览面板里加元素拾取，采集外层 HTML、计算样式、裁剪截图与源码位置作为一条附件 ([Design Mode](https://orca.dev/docs/browser/design-mode))。会话分叉与回退建在检查点上。模拟器面板与 computer use 排在本期末尾（LISA 的 agent 一侧目前没有这项能力），并沿用逐应用授权。最后把审查决定（批准、拒绝、恢复、合并）写入 Rêve 与记忆，让下一次任务带着"这个仓库里什么行得通"出发。

**验收场景。** （一）同一提示对同一 agent 跑三份、另一 agent 跑一份：并排看到四份 diff 与各自的检查结果，选一份合并，其余 worktree 清理。（二）目标室里规格未确认前没有任何 agent 动作；执行中只有范围、安全、权限、不可逆四类问题会打断用户；验收页逐条对照证据。（三）PR 的 CI 失败后，对应任务自动收到失败日志并尝试修复，达到重试上限仍失败则进入"需要我"。（四）在预览里点选一个按钮并写一句备注，agent 收到带源码位置的附件并修改。（五）一周后同仓库的新任务提示里出现上次被拒原因的记忆条目，Rêve 可查看并回滚这条记忆。

**风险与取舍。** 并行多份直接放大订阅消耗与审查量，需要每任务预算上限；笔记没有在任何同类产品里找到任务级成本预算，这既是风险也是空白。自动修复可能失控循环，停止条件必须写死。这些能力在同类里也都不成熟：Orca 的编排是实验特性，Cursor 的 best-of-N 有回退成单 agent 的用户报告 ([Orchestration](https://orca.dev/docs/cli/orchestration), [Cursor forum](https://forum.cursor.com/t/best-of-n-does-not-run-parallel-model-worktrees-falls-back-to-single-agent/156550))。

### 第 6 期：受限的多人协作、IM 里的 Bots 与更远的运行面

**目标。** 让少数可信的人能观察、协作与审批；在 IM 与工单里 @Lisa 派活；执行端扩到 Linux 与 SSH 主机；支持多仓库任务和更多 forge。覆盖 A13、A15、C13、D12、E2、E10、G4。

**设计。** 现有设备授权模型（workspace 范围、control 标志、按任务分享、可选审批权）已经是一个小型角色系统，把它从"我的设备"扩到"他人账号"要改配对与中继的按账号命名空间，后者目前禁止跨账号路由 ([fleet/types.ts:7-14](../src/remote/fleet/types.ts), [remote/host.ts](../src/remote/host.ts))。规则取 Mira 的结构化防冲突：回合署名、同一任务单写者、只有发起人能回答，角色分观察者与协作者。Bots 的等价物建在已有的 Telegram、Discord、Slack、飞书、iMessage 与 webhook 渠道上：渠道里 @Lisa 生成任务草稿，发起人签名审批后才成为 Fleet 任务，结果回帖 ([tools/registry.ts:249-282](../src/tools/registry.ts), [GUIDE.md:410-432](GUIDE.md))。Linux 执行端用 LISA 自身工具已有的 bubblewrap 沙箱，SSH 引导安装参照 Orca 的托管 server 与 T3 的桌面托管 SSH ([sandbox.ts:100-137](../src/sandbox/sandbox.ts), [SSH](https://orca.dev/docs/ssh))。多仓库任务照 Orca 的任务文件夹：每个 git 成员一个同名分支的 worktree，PR 汇总成一个徽标 ([Multi-repo](https://orca.dev/docs/model/multi-repo-projects))。Windows 与 Android 不单独做原生客户端，建议让已配对设备的浏览器经现有加密中继访问 web 工作区，这是本方案的设计设想，笔记中没有现成实现 ([REMOTE_CONNECTIONS.md](REMOTE_CONNECTIONS.md))。

**验收场景。** （一）邀请另一账号为观察者：能看时间线摘要，看不到工具输入与 diff；升为协作者后可追加一轮且回合带署名；移除后其连接立即断开。（二）在 Slack 或飞书频道 @Lisa 修某个工单：频道里出现任务草稿链接，发起人在 Pocket 上签名批准后任务启动，PR 链接回帖。（三）一台 Linux 主机配对后可作为执行端跑沙箱任务；没有 bubblewrap 时拒绝运行而不是裸跑。（四）一个含两个仓库的任务生成两个同名分支的 worktree，PR 汇总显示两项状态。

**风险与取舍。** 跨账号是对单主人安全模型的根本改动，范围应限定为"分享给少数可信的人"，不做组织、席位与计费。IM 渠道是提示注入面，所以渠道消息只能生成草稿。这一期不做厂商托管的云算力。

### 五十项主打卖点各有落点，六类不照搬

下表把各产品自述的主打卖点去重后对到分期。圈码是该产品 README 或主页的自述顺序；处理方式分照搬、以 LISA 既有能力承接、替代做法和不照搬。

| 主打卖点 | 谁在主打 | LISA 落点 | 处理方式 |
|---|---|---|---|
| 并行 worktree、每任务隔离工作区 | Orca⑧、Conductor①②、Paradev①、Emdash①②、Mira、T3⑤、Sculptor①（容器） | P1 | 照搬，并加端口与沙箱 |
| 自带 agent、订阅与机器，不转售 token | Orca、T3①、Paradev、Emdash、Mira 免费档 | 已有；P1 标注计费通道 | 既有能力承接 |
| 任意 CLI 或 ACP agent 接入 | T3②、Paradev、Emdash、Orca、Mira | P1 描述符；P4 ACP | 照搬 |
| 项目自定义命令与脚本 | cmux⑨、Orca Quick Commands、T3 scripts | P1 | 照搬 |
| 一键导入其他工具的配置 | Mira、Orca（Conductor 迁移） | P1 读取通用文件与别名 | 替代：兼容而非导入 |
| 能力协商、禁用并说明原因 | T4 | P1 | 照搬 |
| 性能与开源可分叉 | T3⑥、cmux | 开源已有；P1 并发上限 | 既有能力承接 |
| 审 AI 产出：diff 行内批注回传 | Orca⑥、Conductor④、Paradev③、Emdash④ | P2 | 照搬 |
| Git 集成：提交、推送、PR、CI、合并 | Orca⑦、T3⑤、Conductor④、Paradev③、Emdash④ | P2 | 照搬，推送与 PR 过 Warden |
| 每轮改动按文件保留或丢弃 | T4 | P2 | 照搬 |
| 文件编辑器、富预览 | Orca、Emdash、Conductor | P2 轻量查看与编辑 | 替代：外部 IDE 为主 |
| Pairing Mode：agent 改动进本地 IDE | Sculptor② | P2 在 IDE 打开 worktree | 替代，不做双向同步 |
| 一眼看清状态、通知环与通知面板 | Conductor③、Paradev②、cmux②③ | 已有；P3 | 既有能力承接并增强 |
| "需要我"分诊 | Mira、T3 | P3 | 照搬 |
| 聊天或终端双形态、可分屏终端 | Orca②⑬、cmux①⑤ | P3 | 照搬 |
| 关掉应用或崩溃后会话仍在 | Orca、cmux、T4 | P3 | 照搬，先设计守护进程生命周期 |
| TUI 与 GUI 协作交接 | T4 | P3 | 照搬 |
| 子 agent 与 agent 团队可视 | cmux⑦、Orca、T3、Conductor | P3 | 照搬 |
| 内嵌浏览器预览 | Paradev④、cmux④、Orca、T3 | P3 | 照搬 |
| 用量、成本、限额与自动续跑 | Conductor⑨、Orca、Mira、Emdash | P3 | 照搬展示与续跑 |
| 手机 app：看、回、批、合并 | Orca⑤、T3③、Conductor⑧、Paradev⑦、Mira | Pocket 已有；P3 推送；P4 发起 | 既有能力承接并增强 |
| CLI、SDK、MCP 控制面，agent 自驱 | Orca⑪、Conductor⑦、Paradev⑧、cmux⑩、T3、Mira | P4 | 照搬 |
| 跨会话 @ 交接与 agent 间消息 | Mira、Orca③、T3、Conductor | P4 | 照搬 Mira 的断路器规格 |
| 调度 bot 与具名助手 | Mira Bot、cmux Chief、Agent Orchestrator | P4 接通 Fleet 工具 | 替代：Lisa 本体即调度者 |
| GitHub 与 Linear 原生、工单入口 | Orca⑩、Emdash③、T3、Mira | P2 的 PR 与 CI；P4 工单 | 照搬，暂不回写状态 |
| 定时与事件自动化 | Conductor⑥、Paradev⑤、T3、Orca、Mira | P4 | 替代：Task Engine 草稿加审批 |
| 技能库与 MCP 统一管理 | Emdash、Orca、T3、Mira | P4 | 照搬 |
| 内置数据工具与连接器市场 | Mira（35 个平台）、Orca Bots | 已有 22 种只读连接器 | 既有能力承接，不做计费数据工具 |
| 数据在自己机器上、纯文件 | Mira、T3、Orca | 已有 | 既有能力承接 |
| 中途换模型或换 agent、便携交接 | T3②、Orca、Agent Orchestrator | Fleet 交接已有；P5 运行中切换 | 既有能力承接并增强 |
| 编排多个 agent | Orca③、Agent Orchestrator、Warp | P5 | 照搬，建在 Task Engine 上 |
| 目标室、规格先行 | Mira | P5 | 照搬 |
| best-of-N 比较选优 | Cursor、Orca、Emdash | P5 | 照搬，胜负看检查结果 |
| 自动修 CI、PR watch、审查导览 | T3、Claude Code Desktop、Agent Orchestrator、Orca | P5 | 照搬，自动合并默认关 |
| Design Mode 与 agent 驱动浏览器 | Orca⑨、Paradev、Cursor、T3 | P5 | 照搬；cookie 导入不照搬 |
| 冲突交回 agent、Suggestions、分叉 | Sculptor③④⑤、Orca | P5 | 照搬 |
| agent 产物页 | Conductor⑩、Paradev、Orca | P5 | 照搬，沿用产物沙箱 |
| Bots：从 Slack、Linear、GitHub 派活，带记忆 | Orca①、Cursor | P6 | 替代：IM 渠道加签名审批，记忆用 LISA 既有 |
| 多人：队友进同一会话 | Mira、Conductor、Cursor | P6 | 替代：受限分享 |
| 随处运行：SSH、自有服务器 | Orca④、T3④、Emdash⑤、cmux⑥ | 配对 Mac 与加密中继已有；P6 Linux 与 SSH | 照搬 |
| 多仓库、堆叠 PR、非 GitHub forge | Orca、Conductor⑩、T3、Emdash | P6 | 照搬 |
| 插件市场 | Orca⑫、Nimbalyst | P6 | 替代：Improve LISA 与 recipes |
| 语音、听写 | Orca、Cursor、Conductor、T3 | 语音模块已有，经对话层使用 | 既有能力承接 |
| 模拟器面板、computer use | Orca、Claude Code Desktop、Mira | P5 | 照搬，置于沙箱与逐应用授权之下 |
| 厂商托管云工作区 | Conductor⑤、Paradev⑥、Mira、Cursor | 不做 | 不照搬 |
| 默认跳过权限的全自动 | Orca、T3、Claude Squad | P1 工作台档 | 不照搬 |
| 多账号自动轮换 | Orca、Mira | P3 只做展示与续跑 | 不照搬 |
| 一个套餐用所有模型、积分 | Mira、cmux、Conductor | 不做 | 不照搬 |
| 成员、手机或 bot 以主人身份操作 | Mira、Orca | P6 受限分享 | 不照搬 |
| LSP、看板、内置频道与文档发布 | Emdash、Vibe Kanban、Nimbalyst、Mira | 不做 | 不照搬 |

六类不照搬的理由与替代做法如下。默认跳过权限把"worktree 即沙箱"当前提，而 Paradev 自己都写明 worktree 不沙箱进程也不沙箱权限；LISA 的替代是在 Seatbelt 限定的 worktree 内给自治，而不是取消审批 ([Supported agents](https://orca.dev/docs/agents/supported), [Paradev home](https://paradev.com/))。多账号自动轮换踩在厂商服务条款的边上，T3 Code 以此为由明确不做；LISA 只展示限额窗口与重置时间、允许手动切换并在重置后续跑 ([T3 FAQ](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/faq.md))。积分转售与代理模型同 LISA"不提取订阅 token、不代理模型"的既有立场相悖 ([CODING_PLANS.md](CODING_PLANS.md))。厂商托管云与 LISA Cloud 明确不暴露主机 agent 能力的边界冲突，Conductor 关停又撤回的九天也说明托管算力会把存续风险转嫁给用户；替代是自带远程主机 ([edition.ts:38-44](../src/edition.ts), [Conductor changelog p2](https://www.conductor.build/changelog/page/2))。让成员、手机或 bot 以主人身份无沙箱操作，是 Mira 与 Orca 为了便宜而付出的信任代价；LISA 保留按任务授权、默认只读摘要的模型 ([docs: attach](https://mira.pro/docs/attach), [Bot security](https://orca.dev/docs/bots/security), [FLEET.md](FLEET.md))。完整 IDE 与内置协作套件不是这一档的标配——以看板命名的产品正在日落，Orca 自己也不做 LSP——LISA 用外部 IDE、现有 IM 渠道、知识库和 Task Engine 承接 ([Monaco](https://orca.dev/docs/editing/monaco), [Vibe Kanban shutdown post](https://vibekanban.com/blog/shutdown))。实现手法上另有三条不跟：不读别家工具的凭据文件来取身份或用量（T3 为此付出过声誉代价），不向用户自己的 agent 配置写钩子，不默认开启遥测 ([Magica](https://magica.com/news/t3-code-stops-reading-claude-codex-auth-files))。

## 五个共同短板，正对着 LISA 已有的七项资产

LISA 的差异化全在 agent 周围而不在工作台本身，代码盘点的原话是这些能力"几乎都还没有接到编程 agent 的运行上"：LISA 启动的编程 agent 今天只收到一串任务文本。兼容同类卖点的过程，同时就是把这七项资产逐一接线的过程。**长期记忆与身份**以文件形式跨会话保存，接法是第 4 期的任务上下文注入，让每个任务带着项目约定与历史决定出发 ([README.zh-CN.md:63](../README.zh-CN.md))。**Rêve** 会列出每次记忆变更的来源对话并可恢复旧版本，接法是第 5 期把审查决定沉淀为可回滚的仓库经验；Orca 的 bot 记忆只是每晚整理的 Markdown，Mira 的共享记忆机制只有厂商自述 ([README.zh-CN.md:73](../README.zh-CN.md), [Bots](https://orca.dev/docs/bots))。**知识库**是带链接图与 Git 历史的个人 wiki，可经 Portable MCP 供工作台档的 agent 查询 ([GUIDE.md:371-391](GUIDE.md))。**22 种只读连接器**带逐资源授权，在第 4 期成为工单入口；只读恰好意味着工单内容进来、写操作不出去 ([README.zh-CN.md:66](../README.zh-CN.md), [connectors/catalog.ts](../src/connectors/catalog.ts))。**Warden 签名审批与沙箱**贯穿每一期：脚本信任、推送与建 PR、外部 MCP 调用者、IM 草稿转任务都由它把关；需要注意签名校验目前要靠开关启用，硬件 Keychain 与 Face ID 登记在原生客户端里尚未默认开启 ([signed-approval.ts:1-17](../src/warden/signed-approval.ts), [DESIGN_WARDEN.md:169](DESIGN_WARDEN.md))。**Pocket 与 Mac 灵动岛**在第 3 期接上 Fleet 事件，在第 4 期获得发起权；Orca 的手机能做的更多，但它是一台不受沙箱约束的遥控器 ([agent-roster.ts:50-66](../src/web/agent-roster.ts), [Mobile](https://orca.dev/docs/mobile))。**Task Engine** 的草稿再启用、`awaiting_approval` 和带证据的 goal，是第 4 期自动化与第 5 期目标室的底座 ([tasks/types.ts:20-90](../src/tasks/types.ts))。

五个共同短板各自对应一个机会。第一，**没有系统级沙箱且默认跳过权限**：Orca 默认带跳过权限参数，T3 Code 新线程默认 Full access，Mira 的协作成员就是主机系统用户，Orca 用户在 issue 里要 Docker 沙箱 ([Supported agents](https://orca.dev/docs/agents/supported), [T3 permission modes doc](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/permission-modes.md), [docs: attach](https://mira.pro/docs/attach))。LISA 已经有沙箱不可用时拒绝运行而非裸跑的实现和五分钟过期的逐次审批，可以成为这一档里唯一"自治但受限"的选项。但 LISA 自己也有同样的洞：无头 dispatch 不带沙箱包装、不加权限参数，完全沿用厂商 CLI 的设置 ([dispatch_agent.ts:107-137](../src/tools/dispatch_agent.ts))。第 1 期必须先把这个洞补上，否则这项优势只在 Fleet 内成立。

第二，**worktree 不隔离端口与数据库**：Orca 明确不分配端口，用户在讨论区追问每个 worktree 的 Docker 与多服务环境怎么办，笔记没有找到任何厂商文档讲共享服务隔离 ([Migrate from Conductor](https://orca.dev/docs/migrate-from-conductor), [HN Launch HN Superset](https://news.ycombinator.com/item?id=48236770))。第 1 期的端口注入只追平了 Conductor 与 Emdash；把同一机制延伸为每工作区的数据库名与 compose 项目名变量，才是别人没有的东西。这一步目前只是设计设想，没有同类实现可参照。

第三，**人工审查成为瓶颈**：Conductor 与 Superset 的讨论帖里，用户和创始人都承认限制因素是记住每个 agent 在做什么以及人工审查，而不是生成速度 ([HN Launch HN Superset](https://news.ycombinator.com/item?id=48236770))。同类的回应是更好看的 diff 与自动修复；LISA 多三样别人没有的东西：一个已经写好但没接线的完成证据闸、能记住上次为什么拒绝的记忆，以及能在手机和灵动岛上只推"需要我"的那一条的触达面。笔记也没有在任何同类产品里找到任务级成本预算、跨分支集成测试或带依赖的任务图。

第四，**订阅计费风险**：据报道 Anthropic 自 2026-06-15 起把程序化使用（Agent SDK、`claude -p`、第三方应用）划入单独的月度额度，用完按 API 价计费；该政策此后是否调整，笔记未能确认 ([The Decoder](https://the-decoder.com/claude-subscriptions-get-separate-budgets-for-programmatic-use-billed-at-full-api-prices/), [InfoWorld](https://www.infoworld.com/article/4171274/anthropic-puts-claude-agents-on-a-meter-across-its-subscriptions.html))。按这一描述，LISA 的 dispatch 用的正是 `claude -p`，属于被单独计量的一侧——这是本方案的推断，实际计费未经验证。机会在于如实：每个任务明示走订阅还是 API key、显示每任务成本、不静默回退、不替用户轮换账号。Fleet 现成的 API key 通道在这里反而是优势。

第五，**厂商存续风险**：一年之内 Conductor 被收购、Vibe Kanban 失去东家、Cursor 与 Superset 改名、T4 Code 停更，Mira 改名才九天且一周内整体换过界面 ([TechCrunch](https://techcrunch.com/2026/11/04/meta-acquires-ai-coding-startup-conductor/), [Mira changelog](https://mira.pro/changelog))。用户与评测给出的对策是把工作区配置放进仓库 ([Lightsprint](https://lightsprint.ai/blog/conductor-alternatives))。LISA 是开源、本地文件优先的个人助手，第 1 期又选择读取通用的 `.worktreeinclude` 与别家变量别名而不是发明私有格式，等于把"换工具不丢东西"做成卖点。

## 结论

这一档产品的重心已经从隔离移到触达与 PR 生命周期的自动化：worktree 在 Orca 的自述里排第八，Mira 把它做成一个可选的勾选框。LISA 因此不必在 IDE 的宽度上追赶，它真正要做的第一件事不是新功能，而是**合轨**——让 dispatch 的广度与 Fleet 的深度落在同一个任务对象上，并让这个对象能在本机运行。合轨之后，后面每一期都是把一项已有资产接到编程任务上，而不是从零造一个工作台。

三个判断会左右这条路线能否成立，都应在第 1 期用技术验证回答：受沙箱约束的命令工具能否与订阅登录共存，多槽并发后 Fleet 的恢复语义是否还能保持"结果未知就说未知"，以及 dispatch 路径的订阅计费实际落在哪一侧。另外，这份快照老化得很快：Orca 每天一个稳定版，Mira 一天数个构建，T3 Code 一天三个 nightly，每一期动工前都应重新核对对应条目。同类产品至今没有人做任务级成本预算、跨分支集成验证和工作区级的服务隔离，这三处空白与 LISA 的证据闸、Warden 和沙箱同属一个方向，是比追平卖点更值得投入的地方。
