# T4 类编程 agent 工作台调研：Orca、Mira 与同类产品

> 调研日期：2026-12-11。对象为 Orca、Mira（mira.pro，原 Mirasim）、T4 Code（现名 Omperator）、T3 Code 自 2026-11-10 基线以来的变化，以及 Conductor、Paradev（原 Superset）、Emdash、cmux、Sculptor 等同类产品。"T4 类"指 T3 Code 之后这一波并行编程 agent 工作台；Telegram 里的同名 Mira 与本文无关，只在调研笔记里留了简述。
> 代码基线：LISA `f45c07c`（v0.34.0）。本次没有安装或运行任何竞品，LISA 一侧只读代码与文档，没有构建或测试。
> 配套文档：[LISA 工作台改进方案](PLAN_T4_AGENT_WORKSPACES_2026-12-11.md)。分项调研笔记与 LISA 能力盘点见 [research/t4-agent-workspaces-2026-12](research/t4-agent-workspaces-2026-12/README.md)。

这一档产品已经收敛到同一条回路——导入任务、建隔离工作区、并行运行并盯住 agent、审 diff、开 PR、合并、归档——竞争点转向 agent 在哪里跑、从哪些终端够得着、PR 生命周期自动化到什么程度。Orca 的主打已从并行 worktree 换成由 Slack、Linear、GitHub 触发的 Bots；Mira 主打多人共享空间、"需要我"分诊和多账号轮换；T3 Code 一个月内把对外 MCP、跨机器联动和工作流做深；T4 Code 自 2026 年 7 月后未再发版，只有设计参考价值。对照同类 21 项标配，LISA v0.34.0 完整具备 4 项、部分具备 10 项、缺失 7 项：**治理最强，工作台最弱**。

## 同一条回路，三种打法：逐产品的卖点与实现机制

这类产品的定义本身来自厂商：Paradev 在 2026-12-08 的对比页把"agent development environment"界定为以 agent 为基本工作单元、覆盖"导入任务、建隔离工作区、启动并跟踪 agent、保留终端与浏览器上下文、审 diff、提交推送合并或开 PR"这条回路的工作台 ([Paradev best-ADE](https://paradev.com/compare/best-agent-development-environment))。回路相同，打法分三路：打包好 worktree 与审查流的工作台（Conductor、Paradev、Emdash、Orca、Mira、T3 Code），只给监督原语、隔离留给用户的复用器（cmux、Claude Squad），以及想把人从 PR 回路里拿掉的自治编排器（Agent Orchestrator、Warp Oz、Cursor 云 agent）。下文每组论断带一个证据标记：〔核实〕指已从官方文档、仓库文件、发布说明或 GitHub API 等一手资料读到；〔自述〕指只见于落地页、发布帖或创始人言论；〔竞品〕指只见于另一家厂商的对比页；〔二手〕指第三方评测或媒体。

### Orca：主打已从并行 worktree 换成 agent IDE 里的 Bots

Orca（stablyai/orca，orca.dev）是免费、MIT 许可的 Electron 桌面应用，面向已经在用 CLI agent 并自己审 diff 的开发者〔核实〕([GitHub repo](https://github.com/stablyai/orca), [Docs: What is Orca](https://orca.dev/docs))。2026-03-27 的 Show HN 把它介绍为开源版的 Conductor 加 Ghostty，卖点是 worktree、通知和 PR 状态 ([HN](https://news.ycombinator.com/item?id=47549197))；到 12 月，README 的标题已改为 agent IDE 里的 Bots，十三项功能的自述顺序是 Orca Bots、聊天或终端、编排 agent、随处运行、手机 app、审查 AI 产出、Git 集成、并行 worktree、Design Mode、GitHub 与 Linear 原生集成、Orca CLI、插件、任意分屏〔核实〕([README](https://raw.githubusercontent.com/stablyai/orca/main/README.md))。**并行 worktree 排到第八**，说明团队已把隔离当成标配，把 Bots、远程与手机当成差异点。发布节奏极快：稳定版从 9 月 8 日的 v1.4.198 走到 12 月 11 日的 v1.4.305，约一天一版〔核实〕([Releases](https://github.com/stablyai/orca/releases))。

核心回路的实现都很具体。每个工作区是一个真实的 `git worktree` 加独立分支，在后台从仓库基线（默认 `origin/main`）或任意分支、SHA、远端分支创建；仓库级 `orca.yaml` 提供 setup/archive 脚本、默认标签页、工单命令模板和共享目录，`.worktreeinclude` 把被忽略的文件复制过去（每个新 worktree 上限 2 GiB、5 万个文件系统条目）；setup 脚本取自新 worktree，archive 脚本与包含清单取自主检出，共享 YAML 里的命令要经过带保存信任的审批〔核实〕([orca.yaml](https://orca.dev/docs/model/orca-yaml), [Worktrees](https://orca.dev/docs/model/worktrees))。**Orca 不给 worktree 分配端口**，迁移文档明说 Conductor 的 `CONDUCTOR_PORT` 没有对应物；合并回主干靠托管 PR，而不是本地合并按钮〔核实〕([Migrate from Conductor](https://orca.dev/docs/migrate-from-conductor), [Hosted reviews](https://orca.dev/docs/review/github))。agent 方面内置约 40 个 CLI 预设，**默认以跳过权限的参数启动**（Claude 的 `--dangerously-skip-permissions`、Codex 的 `--dangerously-bypass-approvals-and-sandbox`、多家的 `--yolo`），文档给的理由是 worktree 充当沙箱〔核实〕([Supported agents](https://orca.dev/docs/agents/supported))。状态靠两条通道判定：终端 OSC 标题，加上向本地端点回报 working/waiting/done 的托管钩子〔核实〕([Agents & sessions](https://orca.dev/docs/model/agents-sessions), [Hooks & memory](https://orca.dev/docs/agents/hooks-memory))。终端是 xterm.js 加 node-pty，PTY 由后台守护进程持有，所以 agent 能熬过退出、崩溃和自动更新，重启电脑才会丢〔核实〕([Session restore](https://orca.dev/docs/model/session-restore))。审查是完整闭环：diff 默认对比 worktree 的起点，行内 Markdown 批注攒成一条提示发给 agent，未解决的批注下次重发；提交信息和 PR 描述由"action recipes"调用用户自己的 agent 生成；Git 钩子失败有 Fix with AI，CI 失败有 Fix broken checks，合并支持 auto-merge、合并队列与堆叠 PR〔核实〕([Annotate AI Diff](https://orca.dev/docs/review/annotate-ai-diff), [Commit & push](https://orca.dev/docs/review/commit-push), [Hosted reviews](https://orca.dev/docs/review/github))。

差异化能力集中在五处。其一是 2026-11-19 上线的 Bots：一个 bot 有名字、职责、Markdown 记忆和自动化，可由 Orca 对话、Slack、GitHub、Linear、日程、事件规则或 webhook 触发，写代码时把活交给新 worktree 里的 Claude Code 或 Codex 工人；Slack、GitHub、Linear 与 webhook 事件经 Orca Cloud 排队、由本机向外轮询，因而必须登录 Orca 账号〔核实〕([Bots](https://orca.dev/docs/bots), [Bot connectors](https://orca.dev/docs/bots/connectors))。其二是每个 worktree 自带的 Chromium 标签页与 Design Mode：agent 用 `orca snapshot`、`click`、`fill` 等 CLI 动词驱动与用户相同的会话；人用批注面板点选元素，把外层 HTML、计算后的 CSS、裁剪截图和（有 source map 时的）源码位置作为一条附件送进当前 agent〔核实〕([Browser](https://orca.dev/docs/browser/overview), [Design Mode](https://orca.dev/docs/browser/design-mode))。其三是手机与远程：Orca Mobile 经 6768 端口的 WebSocket RPC 直连或经 Orca Relay 连接，可读写终端、答复审批、提交、评审 PR、建工作区；SSH 模式自 v1.4.224 起在远端自动安装托管的 Orca server，另有可多客户端接入的 `orca serve` 和按工作区拉起的云 VM 配方，Orca 自己不卖算力〔核实〕([Mobile](https://orca.dev/docs/mobile), [SSH](https://orca.dev/docs/ssh), [Ways to run](https://orca.dev/docs/ways-to-run))。其四是面向 agent 的控制面走"CLI 加技能"而非 MCP：几乎所有应用动作都有 `orca` 子命令，agent 通过可安装技能学会建 worktree、启动并给其他 agent 发消息；实验性的编排层用 Run/Task/Dispatch/Message/决策闸的数据模型，消息靠投信加唤醒而不是往终端里打字；文档没有 Orca 自己的 MCP 服务〔核实〕([CLI reference](https://orca.dev/docs/cli/reference), [Orchestration](https://orca.dev/docs/cli/orchestration), [MCP servers](https://orca.dev/docs/agents/mcp-servers))。其五是用量与账号：14 家订阅的用量表、多账号免重登热切换，以及可选的触限自动换号〔核实〕([Usage tracking](https://orca.dev/docs/agents/usage-tracking), [Codex hot-swap](https://orca.dev/docs/agents/codex-hot-swap))。

Orca 的短板同样清楚。文档承认 bot 没有沙箱、以用户身份行事，若干安全规则只是不强制的指令，配对的手机也不受沙箱约束〔核实〕([Bot security](https://orca.dev/docs/bots/security), [Mobile](https://orca.dev/docs/mobile))。第三方评测在一次测试里看到 agent 未经提示就做了全盘 `find`，另一篇指出 worktree 隔离文件但不隔离端口、数据库和服务〔二手〕([Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/), [Better Stack](https://betterstack.com/community/guides/ai/orca-ai/))。issue 区呼声最高的是多窗口、LSP、Docker 沙箱、按 worktree 绑定账号，讨论最多的缺陷围绕守护进程与自动更新的生命周期〔核实〕([Issues by reactions](https://github.com/stablyai/orca/issues?q=is%3Aissue+is%3Aopen+sort%3Areactions-%2B1-desc), [Issue #9138](https://github.com/stablyai/orca/issues/9138))。

### Mira：把一台主机变成多人空间，用"需要我"分诊管住并行 agent

Mira（mira.pro）是 Mirasim, Inc. 的产品，2026-12-02 才从 Mirasim 改名，本周登上 Product Hunt 日榜第一〔核实〕([Mira changelog](https://mira.pro/changelog), [Product Hunt](https://www.producthunt.com/posts/1321414))。它没有公开仓库，笔记据此推断为闭源；桌面端覆盖 macOS、Windows、Linux，另有 iOS、Android、网页和 CLI〔核实〕([docs: surfaces](https://mira.pro/docs/surfaces))。在自己机器上用自己的 agent 账号免费，收入来自 token 积分、按空间订阅（Space Plus 每空间每月 19 美元起）、托管云空间（每月 49 美元起）和企业席位（每席每月 30 美元起）〔核实〕([pricing](https://mira.pro/pricing))。定位是给高频出货的个人与小团队做吞吐倍增器，明确对着 T3 Code、Conductor、Cursor 这类单人工具打〔自述〕([mira.pro](https://mira.pro/), [mira.pro/compare](https://mira.pro/compare))。**目前没有任何独立评测**，可见反馈只有发布日的几条友好评论。

机制上，Mira 的基本对象是"空间等于主机"：agent、文件、worktree、会话历史和日程都落在一台主机上，空间之上叠一层类 Slack 的频道、私信和线程〔核实〕([docs: concepts](https://mira.pro/docs/concepts))。多人协作靠结构而非检测来避免冲突：会话默认私有，创建者打开共享后别人才能发言；**每条提示带发送者署名，同一会话一次只跑一轮**；委派给助手的活只有发起人能回答；角色分 Owner、Admin、Collaborator、Observer 四档〔核实〕([docs: team](https://mira.pro/docs/team), [docs: bots](https://mira.pro/docs/bots))。发布页上"冲突会在共享线程里浮现"只是创始人的回复，文档没有任何冲突检测功能〔自述〕([Product Hunt product page](https://producthunt.com/products/mirasim))。把自己的电脑变成协作空间只需一个开关，经端到端加密中继对外、不开入站端口；代价是**成员以运行 Mira 的系统用户身份行事**，可执行命令、读写文件，按工作区的权限隔离要在自托管 Linux 上以 root 配合 bubblewrap 才有〔核实〕([docs: attach](https://mira.pro/docs/attach))。并行隔离是可选的：在输入框下勾选 worktree，会话才会在 `~/mirasim-worktrees` 下拿到自己的检出；审查在内置 Git 面板里做，文档没有应用内建 PR 或合并按钮，合并交给人〔核实〕([docs: branches](https://mira.pro/docs/branches), [docs: workspace](https://mira.pro/docs/workspace))。Mira 不实现自己的 agent 循环，而是包装 11 个厂商 CLI；所谓关联订阅就是在主机上登录厂商 CLI，Mira 再读配额窗口并在多个登录之间自动轮换；付费来源分 agent 账号、个人积分、空间积分三种，且**彼此不自动回退**〔核实〕([docs: models](https://mira.pro/docs/models))。

撑起定位的是三样东西。第一是 Mira Bot 加"需要我"分诊：Mira Bot 只负责协调，把请求拆给有职责描述的具名助手，每个接下的活生成一个会话和一个编号工作项；所有在等人的条目排在最前，Bot 还会按周期巡检并私信相关人（每日简报、重复劳动、危险命令、停滞任务）〔核实〕([docs: bots](https://mira.pro/docs/bots))。这套分诊主要是对"卡在某个具名的人身上"这一状态的确定性排序，复制成本很低。第二是带四道断路器的跨会话消息工具：列出、读摘要（最近四轮、2 KB 上限）、发消息（8 KB 上限）、读消息、启动会话，外加突发限流、30 秒去重、24 跳上限和乒乓熔断，全部消息本地留痕 90 天〔核实〕([docs: messaging](https://mira.pro/docs/messaging))。第三是规格先行的 Goal room：对齐、确认某个规格修订（此前不做任何 agent 工作）、按任务图执行、只为范围/安全/权限/不可逆四类决定打断人、按证据逐条验收〔核实〕([docs: orchestrate](https://mira.pro/docs/orchestrate))。发布文案与文档有出入：一键导入 Cursor、Orca、T3 Code 的说法，文档只确认了 Claude Code、Codex、Conductor 与 CC Switch；"无限 agent"受并发设置与订阅配额约束〔自述〕([Product Hunt](https://www.producthunt.com/posts/1321414), [docs: migrate-from-conductor](https://mira.pro/docs/migrate-from-conductor), [docs: sessions](https://mira.pro/docs/sessions))。

### T4 Code 停在 7 月，T3 Code 一个月发了四个稳定版

T4 Code 不是 T3 Code 的分叉，而是给 Oh My Pi（OMP）这个编程 agent 做的 MIT 许可的 Electron 加 React 客户端，2026-07-13 建库，7 月 26 日改名 Omperator〔核实〕([T4 repo](https://github.com/LycaonLLC/t4-code), [Omperator repo](https://github.com/wolfiesch/omperator))。它**实际上已经停滞**：最新版本 v0.2.1 发布于 2026-07-26，主分支最后一次提交在 9 月 25 日，仓库 15 星，绑定的是 OMP 17.0.5 的一个分叉，而上游在 12 月 11 日已到 v19.5.0〔核实〕([Omperator latest release](https://api.github.com/repos/wolfiesch/omperator/releases/latest), [OMP latest release](https://api.github.com/repos/can1357/oh-my-pi/releases/latest))。它的价值在设计理念：客户端是纯投影器，会话、锁、凭据和接管决定全归运行时；能力经协商，不支持的操作以禁用态显示并说明原因；设置先本地暂存、主机确认后才生效；TUI 与 GUI 之间用 `/continue-in-t4` 协作交接，别处活跃的会话只读跟随；每轮改动可按文件保留或丢弃〔核实〕([Omperator README](https://raw.githubusercontent.com/wolfiesch/omperator/main/README.md), [T4 releases](https://github.com/LycaonLLC/t4-code/releases))。审批卡、通知、检查点回退和 worktree 管理只出现在设计矩阵里，文件自己声明那不是已发布功能清单；Devpost 上关于 Flutter 原生客户端的说法与仓库相反〔核实〕([Omperator FEATURE_MATRIX.md](https://raw.githubusercontent.com/wolfiesch/omperator/main/FEATURE_MATRIX.md), [Devpost](https://devpost.com/software/t4-code))。

T3 Code 才是这一档的功能标杆，也变化最快。以 2026-11-10 的提交为基线，它先后发了 v0.1.12（11-25，仅据二手来源 [Magica](https://magica.com/news/t3-code-stops-reading-claude-codex-auth-files)）、v0.1.13（11-26）、v0.1.14（12-05）、v0.1.15（12-08）四个稳定版，12 月 9 日至 11 日又出了十个 nightly〔核实〕([v0.1.13](https://api.github.com/repos/pingdotgg/t3code/releases/tags/v0.1.13), [v0.1.15](https://api.github.com/repos/pingdotgg/t3code/releases/tags/v0.1.15), [T3 releases](https://github.com/pingdotgg/t3code/releases))。新变化有六组。对外 agent 的 MCP 面从没有具名工具扩成 `t3_thread_launch`、`t3_thread_wait`、`t3_thread_read`、`t3_thread_list`，并加入可轮询、流式或经 HTTPS webhook 订阅的事件能力〔核实〕([outside-agents.md](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/outside-agents.md))。T3 Connect 变成以账号为中心：默认连上账号下每台机器，linked environments 脱离 Labs，线程可带着对话、未推送提交和未提交改动在机器间移动〔核实〕([T3 remote access doc](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/remote-access.md), [Releasebot](https://releasebot.io/updates/pingdotgg/t3code))。工作流与定时任务成熟起来：关联工单或 PR 的 subject、具名并发池与排队、用脚本决定是否运行的零 token 闸门〔核实〕([T3 workflows doc](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/workflows.md), [v0.1.13](https://api.github.com/repos/pingdotgg/t3code/releases/tags/v0.1.13))。接入面加了通用 ACP 通道，支持列表新增 Kiro、Pi、Muse Code、fx 和任意 ACP agent〔核实〕([T3 ACP providers doc](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/providers-acp.md), [T3 repo](https://github.com/pingdotgg/t3code))。审查侧新增 PR 审查导览、两次点击批准 PR，以及每两分钟轮询、在检查失败或有新评审时唤醒 agent 的 PR watch〔核实〕([T3 source control doc](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/source-control.md))。隐私侧，11 月 24 日合并的修复不再读取 `~/.codex/auth.json` 与 `~/.claude.json` 来生成分析标识〔二手〕([Magica](https://magica.com/news/t3-code-stops-reading-claude-codex-auth-files))。两点立场值得记住：**新线程的默认权限是 Full access**；它明确不做多账号自动切换，理由是规避服务条款风险〔核实〕([T3 permission modes doc](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/permission-modes.md), [T3 FAQ](https://raw.githubusercontent.com/pingdotgg/t3code/main/docs/user/faq.md))。

### Conductor、Paradev、Emdash、cmux、Sculptor 各占回路的一段

其余同类各自把回路的一段做深。Conductor 是 Mac 上并行 Claude Code、Codex、Cursor 的工作台，自述重点依次是并行 agent、每任务隔离工作区、一眼可见的状态、审查与合并、Conductor Cloud、Routines、API/CLI/MCP、手机、花费与限额、产物页；它是少数注入端口变量（`CONDUCTOR_PORT`）的产品，2026-11-16 的 0.95.0 让工作区里的 agent 能建工作区并给别的 agent 发消息，11 月下旬又加了成本面板和限额重置后自动续跑〔核实〕([Conductor docs](https://www.conductor.build/docs/), [Conductor changelog p2](https://www.conductor.build/changelog/page/2), [Conductor 0.99.0](https://www.conductor.build/changelog/0.99.0-auto-resume-for-claude-code-and-codex))。Paradev（原 Superset）主打本地优先和任意 CLI agent，README 顺序是并行工作区、agent 状态、审查与 PR、内置浏览器、自动化、云工作区、iOS 与 Android、CLI/SDK/MCP，并且自己写明 worktree 隔离不沙箱进程、不沙箱权限、也不保证无冲突集成〔核实〕([Paradev GitHub](https://github.com/superset-sh/superset), [Paradev home](https://paradev.com/))。Emdash 是 Apache-2.0 的跨平台桌面应用，卖点是每 agent 一个 worktree、从十种工单系统取任务、在一处完成审查/PR/CI/合并、本地或 SSH 远程；它注入 `$EMDASH_PORT`，并预建一批 worktree 把任务启动压到一秒以内〔核实〕([Emdash GitHub](https://github.com/generalaction/emdash), [HN Show HN Emdash](https://news.ycombinator.com/item?id=47140322))。cmux 是 macOS 原生的终端复用器，卖通知环、可脚本化的内置浏览器、约 900 条命令的 CLI/socket/MCP 控制面和名为 Chief 的协调助手，自己承认不是带内置 worktree 与审查流的打包工作台〔核实〕([cmux site](https://cmux.com/), [cmux compare](https://cmux.com/compare/best-terminal-for-ai-coding-agents))。Sculptor 的官网主打每 agent 一个容器，以及把 agent 改动双向同步进本地 IDE 的 Pairing Mode，但当前 README 把容器后端标为实验、默认仍是 worktree〔核实〕([Sculptor site](https://imbue.com/sculptor/), [Sculptor GitHub](https://github.com/imbue-ai/sculptor))。

这一档的厂商风险在 2026 年集中暴露：Conductor 在 11 月 4 日宣布团队加入 Meta 并计划关停 Cloud，9 天后撤回；Superset 改名 Paradev；Bloop 在 4 月关停后 Vibe Kanban 转为社区维护；Cursor 在 11 月 30 日改名 Grok Build ([Conductor changelog p2](https://www.conductor.build/changelog/page/2), [TechCrunch](https://techcrunch.com/2026/11/04/meta-acquires-ai-coding-startup-conductor/), [Vibe Kanban shutdown post](https://vibekanban.com/blog/shutdown), [TestingCatalog](https://testingcatalog.com/cursor-becomes-grok-build-with-a-rewritten-agents-window))。

## 21 项标配 LISA 只完整具备 4 项，短板在工作台而不在治理

LISA 触达编程 agent 有四条彼此差异很大的路径：只读观察别家 CLI 的磁盘会话并归一成花名册 ([src/integrations/hub.ts](../src/integrations/hub.ts))；由聊天工具无头、分离地启动厂商 CLI 并记入台账 ([src/tools/dispatch_agent.ts](../src/tools/dispatch_agent.ts))；LISA 自己的受管循环与实验性的 PTY ([src/agents/managed.ts](../src/agents/managed.ts), [src/agents/pty.ts](../src/agents/pty.ts))；以及对标 T3 Code 后上线的 Fleet——由控制端 Mac 在配对的执行端 Mac 上发起受审批、受沙箱约束的任务，带持久时间线、每轮检查点、交接、恢复与合并 ([src/remote/fleet/host-service.ts](../src/remote/fleet/host-service.ts), [docs/PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md](PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md))。代码盘点最重要的一句判断是：**能力最深的路径支持的 agent 最少，覆盖最广的路径发出即不管**。

研究笔记从同类产品里去重出 139 项能力，按拥有者多寡分为 21 项标配（几乎人人都有）、47 项常见（约半数）、60 项差异化（一两家）和 11 项新兴（2026 年 9 月以来上线或明显扩张）；分层依据是厂商页面和两篇带商业立场的综述，没有独立的带日期功能矩阵 ([Paradev best-ADE](https://paradev.com/compare/best-agent-development-environment), [Augment roundup](https://www.augmentcode.com/tools/open-source-agent-orchestrators))。下表把相近条目合并为 84 行，补入该清单未覆盖的 Orca、Mira、T3 Code 专属卖点，逐行对照 LISA 现状。"现状"一列只用已有、部分、缺失三档，笔记没有盘点到的三行（B11、F15、F16）已在成稿后直接检索代码补齐；"分期"指向[改进方案](PLAN_T4_AGENT_WORKSPACES_2026-12-11.md)的 P1 至 P6。各产品能力的出处见上一节引用。按这张表，21 项标配中 LISA 已有 4 项、部分 10 项、缺失 7 项；表中标为新兴的各行，LISA 没有一行达到已有。

标配、差异化与新兴各自是什么，可以先看结论。**标配**就是 worktree 回路加 diff/PR 界面加自带 agent：每任务 worktree、setup 与 run 脚本、多 agent 同台、自带订阅、给 agent 附文件、状态列表、diff 查看、行内评论回传、提交推送、建 PR、合并、桌面应用、内嵌预览、IDE 跳转、文件编辑器、集成终端、关注指示、系统通知、命令面板和个人免费的本地核心。**差异化**集中在三个方向：自治（自动修 CI、编排与审查 agent、best-of-N）、触达（云、手机、远程主机、IM 里的 Bots）和环境保真（容器、端口转发、模拟器）。**近三个月新出现**的有：工作区对 agent 开放并可互发消息（Conductor 0.95.0，11-16；T3 的事件与 webhook）、手机遥控本机会话（Conductor 10-23、Grok Build 11-30）、成本面板与限额后自动续跑（Conductor 11-18 至 11-23、Emdash 10-10）、agent 产物页（Conductor 11-19）、多仓库工作区（Conductor 11-25、Orca 12-07）、多人会话（Mira 10-01 起、Cursor 12-07）、Bots（Orca 11-19）、应用内统一管理 MCP（Orca 12-01）和触限自动换号（Orca 12 月） ([Conductor changelog p2](https://www.conductor.build/changelog/page/2), [Conductor 0.96.0](https://www.conductor.build/changelog/0.96.0-know-what-you-re-spending), [Emdash changelog](https://emdash.com/changelog), [Cursor changelog](https://cursor.com/changelog), [Orca changelog](https://orca.dev/changelog), [Mira changelog](https://mira.pro/changelog))。

### 隔离与环境：沙箱强于同类，工作区生命周期为空

| 编号 | 能力 | 层级 | 主要拥有者 | LISA 现状 | 依据 | 分期 |
|---|---|---|---|---|---|---|
| A1 | 每任务一个 worktree 加分支 | 标配 | 几乎全部 | 部分 | `compare_agents` 自动建分支 worktree；Fleet 由执行端主人手动建 detached worktree；dispatch、managed、PTY 都不建（[compare_agents.ts:105-157](../src/tools/compare_agents.ts)，[checkpoints.ts:73-106](../src/remote/fleet/checkpoints.ts)，[dispatch_agent.ts:58-80](../src/tools/dispatch_agent.ts)） | P1 |
| A2 | 可选在主检出里直接跑 | 常见 | Codex、Claude Code Desktop、Mira、T3 | 已有 | dispatch 在给定目录运行并加 cwd 排他锁（[cwd-lock.ts](../src/integrations/cwd-lock.ts)） | 保持 |
| A3 | 创建工作区时跑 setup 脚本 | 标配 | Conductor、Paradev、Emdash、Orca、T3、Codex | 缺失 | 在 `src/remote`、`src/tools`、`src/integrations`、`src/agents` 检索 setup、postCreate、端口分配、env 复制均无结果 | P1 |
| A4 | run 脚本与 dev server 按钮 | 标配 | Conductor、Paradev、Emdash、Claude Code Desktop、T3 | 缺失 | 同上 | P1、P3 |
| A5 | teardown/archive 脚本与注入路径变量 | 常见 | Conductor、Paradev、Emdash、Orca、T3 | 缺失 | 同上 | P1 |
| A6 | 每工作区端口变量或自动端口 | 常见 | Conductor、Emdash、Claude Code Desktop；Orca 与 Paradev 没有 | 缺失 | 同上 | P1 |
| A7 | 把被忽略的文件带进新 worktree（`.worktreeinclude`） | 常见 | Codex、Claude Code Desktop、Orca | 缺失 | Fleet worktree 不带未提交改动（[checkpoints.ts:73-106](../src/remote/fleet/checkpoints.ts)） | P1 |
| A8 | 进程级沙箱或容器隔离 | 差异化 | Sculptor（容器后端标为实验） | 部分，且强于同类 | Fleet 的 Seatbelt 档案与 LISA 自身工具的 Seatbelt/bubblewrap；dispatch 没有沙箱包装（[claude.ts:104-182](../src/remote/fleet/claude.ts)，[sandbox.ts:100-137](../src/sandbox/sandbox.ts)，[dispatch_agent.ts:107-137](../src/tools/dispatch_agent.ts)） | P1 |
| A9 | 保留策略、自动清理、磁盘占用可见 | 常见 | Codex、Claude Code Desktop、Conductor、Emdash、Orca、T3 | 部分 | Fleet 有检查点配额与每主机 32 个 workspace 上限；compare worktree 未见自动回收（[checkpoints.ts:17-19](../src/remote/fleet/checkpoints.ts)，[host-service.ts:420-451](../src/remote/fleet/host-service.ts)） | P1 |
| A10 | 基线分支与分支名控制 | 常见 | Emdash、Conductor、Codex、Orca | 缺失 | compare 与 Fleet 都固定从当前 HEAD 建（[compare_agents.ts:105-157](../src/tools/compare_agents.ts)） | P1 |
| A11 | 会话跨应用重启与崩溃存活 | 常见 | Orca、cmux、Paradev、Emdash | 缺失 | PTY 在进程内注册表；Fleet 重启后标 `outcome_unknown` 且不续跑（[pty.ts](../src/agents/pty.ts)，[FLEET.md](FLEET.md)） | P3 |
| A12 | 冲突检测并交回 agent、合并守卫 | 差异化 | Sculptor、Agent Orchestrator、Conductor、Orca | 部分 | 源分支移动即拒绝合并，没有冲突解决（[merge.ts](../src/remote/fleet/merge.ts)，[FLEET.md](FLEET.md)） | P2、P5 |
| A13 | SSH 或自有服务器作远程主机 | 常见 | Orca、Emdash、cmux、T3、Paradev | 部分 | 只支持同账号配对的 Mac；适配器要求 `darwin` 与 `sandbox-exec`（[claude.ts:73-101](../src/remote/fleet/claude.ts)） | P6 |
| A14 | 厂商托管的云工作区 | 常见 | Conductor、Paradev、Mira、Cursor、Claude Code Desktop、Warp | 缺失 | LISA Cloud 明确关闭 `pty`、`dispatch-local`、`agent-control`（[edition.ts:38-44](../src/edition.ts)） | 不照搬 |
| A15 | 多仓库工作区 | 新兴 | Conductor（11-25）、Orca（12-07）、Cursor | 缺失 | 无 | P6 |

### agent 与会话控制：广度够，深度只在 Fleet 的两种 agent 上

| 编号 | 能力 | 层级 | 主要拥有者 | LISA 现状 | 依据 | 分期 |
|---|---|---|---|---|---|---|
| B1 | 多种 agent 同台 | 标配 | 全部 | 部分 | 观察 6 种、无头启动 7 种，但后续轮次、审批、检查点只有 Fleet 里的 Claude Code 与 Codex（[capabilities.ts:10-134](../src/orchestrator/capabilities.ts)，[registry.ts:60-85](../src/integrations/registry.ts)，[fleet/types.ts:71-109](../src/remote/fleet/types.ts)） | P1 |
| B2 | 自定义 agent、通用 ACP、Pi | 常见 | T3、Paradev、Mira；Orca 仅能改命令 | 缺失 | 各层硬编码 agent 列表，没有 Pi（[capabilities.ts](../src/orchestrator/capabilities.ts)，[registry.ts:13](../src/integrations/registry.ts)） | P1、P4 |
| B3 | 自带订阅或 API key，不代理模型 | 标配 | 第三方工作台全部 | 已有 | coding plans 覆盖 claude、codex、copilot；Fleet 只收 API key（[plans.ts:27](../src/model/plans.ts)，[CODING_PLANS.md](CODING_PLANS.md)，[claude.ts:101](../src/remote/fleet/claude.ts)） | P1 标注计费通道 |
| B4 | 聊天视图与原生终端两种形态 | 常见 | Orca、Paradev、cmux、Emdash | 缺失 | 没有终端仿真依赖（[package.json:80-111](../package.json)） | P3 |
| B5 | 权限档位 | 常见 | Claude Code Desktop、T3、Orca | 部分 | Fleet 逐次审批；managed 为 ask-mutating；dispatch 沿用厂商 CLI 自己的设置（[claude.ts:41-66](../src/remote/fleet/claude.ts)，[managed.ts:62-66](../src/agents/managed.ts)） | P1 |
| B6 | 运行中引导、打断、排队 | 常见 | Conductor、Mira、Orca、Claude Code Desktop | 部分 | Fleet 只在 `waiting` 时可追加一轮；dispatch 没有后续轮（[host-service.ts:700-702](../src/remote/fleet/host-service.ts)） | P3 |
| B7 | 限额重置后自动续跑 | 新兴 | Conductor（11-23）、Orca | 缺失 | 无 | P3 |
| B8 | 会话分叉、回退、侧聊 | 常见 | Mira、Orca、T3、Claude Code Desktop | 部分 | 只有单文件签名恢复与"从已保存上下文继续"（[restore.ts](../src/remote/fleet/restore.ts)，[FLEET.md](FLEET.md)） | P5 |
| B9 | 给 agent 附图片与文件 | 标配 | Claude Code Desktop、Conductor、Emdash、cmux | 部分 | 截图只进 LISA 自己的对话；Fleet 一轮只收文本（[capture.ts:1-35](../src/vision/capture.ts)） | P3 |
| B10 | 多账号登录与自动轮换 | 差异化、新兴 | Orca、Mira；T3 明确不做 | 缺失 | 无 | 不照搬 |
| B11 | 计划模式、子 agent 可视 | 常见 | Claude Code Desktop、Conductor、T3、Orca | 缺失 | 在 `src/agents`、`src/remote/fleet`、`src/tools`、`src/integrations` 检索计划模式与子 agent 展示均无结果 | P3 |

### 编排与任务管理：Task Engine 与连接器都在，但都够不着编程 agent

| 编号 | 能力 | 层级 | 主要拥有者 | LISA 现状 | 依据 | 分期 |
|---|---|---|---|---|---|---|
| C1 | 实时状态列表与关注状态 | 标配 | 全部 | 已有 | hub 花名册六种状态；精确的待批权限只有 Claude Code 与 Gemini CLI（[integrations/types.ts:14-103](../src/integrations/types.ts)，[OBSERVER_FIDELITY.md](OBSERVER_FIDELITY.md)） | P3 提高保真度 |
| C2 | "需要我"统一分诊队列 | 差异化 | Mira、T3；Orca 为实验 | 部分 | advisor 检测器、Warden 收件箱、Fleet 待批各自为政（[detectors.ts:36-224](../src/advisor/detectors.ts)） | P3 |
| C3 | 看板 | 常见 | Vibe Kanban、Nimbalyst、Agent Orchestrator、Mira | 缺失 | 无 | 不照搬 |
| C4 | 外部工单变任务 | 常见 | Emdash（十种）、Orca、T3、Mira、Paradev | 缺失 | Linear、Jira、GitHub 连接器只读，不是任务来源（[linear-driver.ts:44](../src/connectors/linear-driver.ts)，[workspace/catalog.ts:75-85](../src/connectors/workspace/catalog.ts)） | P4 |
| C5 | 一条提示扇出多个 agent | 常见 | Emdash、Cursor、T3、Orca | 部分 | `compare_agents` 仅四种 agent 且按种类去重（[compare_agents.ts:96-211](../src/tools/compare_agents.ts)，[comparisons.ts:13](../src/integrations/comparisons.ts)） | P1、P5 |
| C6 | best-of-N 比较选优 | 差异化 | Cursor；Orca 的比较合并仅见竞品页面 | 部分 | `collect` 只回 diff-stat 文本，没有界面、选优与合并（[compare_agents.ts:96-211](../src/tools/compare_agents.ts)） | P5 |
| C7 | 定时自动化 | 常见 | 多数 | 部分 | Task Engine 明确禁止启动 agent；只有旧的 `scheduled_dispatch`（[policy.ts:66-135](../src/tasks/policy.ts)，[scheduled-dispatch.ts:1-34](../src/integrations/scheduled-dispatch.ts)） | P4 |
| C8 | 事件触发自动化 | 差异化 | Paradev、Conductor、Cursor、T3、Orca Bots | 部分 | watcher 有 web/RSS/mail 触发，但不能开编程任务（[tasks/types.ts:20-90](../src/tasks/types.ts)） | P4 |
| C9 | agent 可管理工作区并给其他 agent 发消息 | 新兴 | Conductor（11-16）、cmux、Orca、T3、Mira | 缺失 | Lisa 的工具无一引用 Fleet；MCP 没有 agent 工具（[tools/registry.ts:170-182](../src/tools/registry.ts)，[mcp/server.ts:89-148](../src/mcp/server.ts)） | P4 |
| C10 | 编排 agent 拆解派工、目标室 | 差异化 | Agent Orchestrator、Warp、Mira；Orca 为实验 | 部分 | goal 任务有里程碑与证据；`task` 子 agent 是 LISA 自己的循环（[tasks/types.ts:20-90](../src/tasks/types.ts)，[subagent.ts:64-107](../src/subagent.ts)） | P5 |
| C11 | 技能与 MCP 服务器统一管理 | 常见 | Emdash、Conductor、Orca（12-01）、T3 | 部分 | LISA 自己是 MCP 客户端；Fleet 以 `--strict-mcp-config` 禁用（[GUIDE.md:619](GUIDE.md)，[claude.ts:104-182](../src/remote/fleet/claude.ts)） | P4 |
| C12 | 跨 agent 共享记忆 | 差异化 | Warp（预览）、Orca Bots；Mira 为自述 | 部分，潜在优势 | 记忆与知识库可经 Portable MCP 查询，但不进入编程任务（[mcp/server.ts:89-148](../src/mcp/server.ts)） | P4 |
| C13 | 在 Slack、GitHub、Linear 里 @ 触发（Bots） | 差异化、新兴 | Orca（11-19）、Cursor（12-07）、Paradev | 部分 | IM 渠道已有，默认禁止 dispatch 与文件工具（[tools/registry.ts:249-282](../src/tools/registry.ts)） | P6 |

### 审查与交付：检查点扎实，缺行内评论与推送，PR 只能走聊天工具

| 编号 | 能力 | 层级 | 主要拥有者 | LISA 现状 | 依据 | 分期 |
|---|---|---|---|---|---|---|
| D1 | 内置 diff 查看器 | 标配 | 全部 | 部分 | 只有 Fleet 每轮限量 diff；本机 Control 没有 diff（[fleet/types.ts:51-70](../src/remote/fleet/types.ts)，[FLEET.md](FLEET.md)） | P2 |
| D2 | 行内评论回传 agent | 标配 | Orca、Vibe Kanban、Claude Code Desktop、Codex、Emdash、Conductor、T3 | 缺失 | 检索无行内评论处理；反馈只有自由文本追加轮（[host-service.ts:700-702](../src/remote/fleet/host-service.ts)） | P2 |
| D3 | 按文件保留或丢弃、逐块暂存回退 | 差异化 | T4、Codex、Nimbalyst、Conductor | 部分 | 单文件签名恢复（[restore.ts](../src/remote/fleet/restore.ts)） | P2 |
| D4 | 应用内提交与推送，AI 写提交信息 | 标配 | Paradev、Nimbalyst、Orca、Mira、T3 | 部分 | Fleet 合并生成一个本地 commit，不推送（[merge.ts](../src/remote/fleet/merge.ts)） | P2 |
| D5 | 应用内建 PR 并生成描述 | 标配 | Conductor、Paradev、Emdash、Orca、T3 | 部分 | 只有聊天工具 `github` 经 `gh` 的 `pr_create`；代码盘点把任务界面记为缺失（[github.ts:1-40](../src/tools/github.ts)） | P2 |
| D6 | PR 面板：检查、评审、合并状态 | 常见 | Paradev、Conductor、Emdash、Orca、T3 | 部分 | 有 `pr_status` 工具与 `github-pr` 观察者，没有面板（[pr_status.ts:68-72](../src/tools/pr_status.ts)，[github-pr/observer.ts:1-22](../src/integrations/github-pr/observer.ts)） | P2 |
| D7 | 应用内合并 | 标配 | Conductor、Paradev、Emdash、Orca | 部分 | 仅 Fleet 检查点 worktree：预览后合并为一个本地 commit（[merge.ts](../src/remote/fleet/merge.ts)，[FLEET.md](FLEET.md)） | P2 |
| D8 | 检查点与回滚 | 常见 | Conductor、Codex、T3、Orca、Mira | 已有（仅 Fleet） | 每轮起止快照存入私有裸仓库（[checkpoints.ts:108-123](../src/remote/fleet/checkpoints.ts)） | P1 扩到本机 |
| D9 | 自动修 CI、自动回应评审 | 差异化 | Claude Code Desktop、Agent Orchestrator、Cursor、T3 | 缺失 | `evidence.ts` 的 PR 巡检与完成证据闸没有任何调用方（[evidence.ts:1-13](../src/orchestrator/evidence.ts)） | P5 |
| D10 | 检查通过后自动合并 | 差异化 | Claude Code Desktop、Orca、T3；Agent Orchestrator 默认关 | 缺失 | 无 | P5，默认关 |
| D11 | AI 先审或审查导览 | 差异化 | Claude Code Desktop、Agent Orchestrator、Sculptor、T3 | 部分 | 对话里串 `review_diff` 与 `run_checks`（[review_diff.ts:61-129](../src/tools/review_diff.ts)，[run_checks.ts:66-70](../src/tools/run_checks.ts)） | P5 |
| D12 | 堆叠 PR、非 GitHub forge | 差异化 | Conductor、Orca、T3、Emdash | 缺失 | 无 | P6 |
| D13 | agent 产物页与分享 | 新兴 | Conductor（11-19）、Paradev、Cursor、Orca | 部分 | Task Engine 产物预览，2 MiB 上限与沙箱 CSP（[artifacts.ts:1-22](../src/tasks/artifacts.ts)） | P5 |

### 访问面与控制面：手机与审批已有，Fleet 没有 CLI 与 MCP 入口

| 编号 | 能力 | 层级 | 主要拥有者 | LISA 现状 | 依据 | 分期 |
|---|---|---|---|---|---|---|
| E1 | macOS 桌面应用 | 标配 | 全部 | 已有 | Lisa.app（[packaging/mac-client](../packaging/mac-client/Sources/Lisa)） | 保持 |
| E2 | Windows 与 Linux 桌面 | 常见 | Orca、Mira、Emdash、T3 | 缺失 | Fleet 适配器仅 macOS；CLI 与自托管 web 可在 Linux 运行（[claude.ts:73-101](../src/remote/fleet/claude.ts)，[GUIDE.md:210](GUIDE.md)） | P6 |
| E3 | Web 界面 | 常见 | Vibe Kanban、Mira、T3 | 已有 | 本地 web 工作区的 Control 视图（[main.js:6746-6792](../src/web/assets/client/main.js)） | 保持 |
| E4 | 手机伴侣与手机审批 | 常见 | Orca、Mira、T3、Conductor、Paradev | 已有（仅 iOS） | Pocket：花名册、managed 与 PTY 控制、Fleet 按任务授权审批（[LisaClient.swift:588-722](../packaging/ios-companion/Sources/LisaClient.swift)，[FLEET.md](FLEET.md)） | P4 增强 |
| E5 | 手机遥控本机会话并发起任务 | 新兴 | Conductor（10-23）、Grok Build、Orca、Mira | 部分 | Pocket 可启动 managed 与 PTY；对 Fleet 只能看与批（[fleet/types.ts:21-30](../src/remote/fleet/types.ts)） | P4 |
| E6 | 推送与 Live Activity | 差异化 | Agent Orchestrator、T3、Orca | 部分 | hub 会话有 ntfy/APNs 与 Live Activity；Fleet 没有推送生产者（[push.ts:203-253](../src/web/push.ts)，[LiveActivityController.swift](../packaging/ios-companion/Sources/LiveActivityController.swift)） | P3 |
| E7 | 控制工作区的 CLI | 常见 | Orca、Conductor、Paradev、cmux、T3、Mira | 部分 | 有 `lisa agents` 与 `lisa agents pty`，没有 `lisa fleet`（[cli.ts:296-742](../src/cli.ts)，[cli/agents.ts](../src/cli/agents.ts)） | P4 |
| E8 | 向外部 agent 暴露工作区的 MCP 服务 | 新兴 | Conductor、Paradev、cmux、T3；Orca 没有 | 缺失 | Portable MCP 只有 persona、记忆、知识库、任务（[mcp/server.ts:4-19](../src/mcp/server.ts)） | P4 |
| E9 | HTTP API 或 SDK | 差异化 | Paradev、Conductor、Cursor | 部分 | managed、PTY、dispatch 端点可脚本化；Fleet host API 只对配对控制端开放（[server.ts:4649-5124](../src/web/server.ts)） | P4 |
| E10 | 多人共享会话与按成员授权 | 新兴 | Mira、Conductor、Cursor、Nimbalyst | 缺失 | 单主人；分享只面向自己配对的手机（[fleet/api.ts:107-114](../src/remote/fleet/api.ts)，[fleet/types.ts:7-14](../src/remote/fleet/types.ts)） | P6 |

### 开发者便利：终端、预览、编辑器、IDE 跳转四项标配全缺

| 编号 | 能力 | 层级 | 主要拥有者 | LISA 现状 | 依据 | 分期 |
|---|---|---|---|---|---|---|
| F1 | 内嵌浏览器预览 | 标配 | 几乎全部 | 缺失 | web 客户端只有 Room 与 Fleet 两个 iframe（[main.js:1593,6760](../src/web/assets/client/main.js)） | P3 |
| F2 | 元素拾取与 Design Mode | 常见 | Orca、Paradev、Cursor、T3 | 缺失 | 无 | P5 |
| F3 | agent 可驱动浏览器 | 常见 | Orca、cmux、Claude Code Desktop、T3 | 缺失 | 非测试代码中检索不到 playwright、puppeteer | P5 |
| F4 | 端口探测与转发 | 常见 | cmux、Conductor、Emdash、Orca | 缺失 | 无 | P3、P6 |
| F5 | 在外部 IDE 打开 | 标配 | 几乎全部 | 缺失 | 检索不到 `vscode://`、`cursor://` 或同类辅助 | P2 |
| F6 | 内置文件查看与编辑 | 标配 | Paradev、Emdash、Conductor、Orca | 缺失 | 没有文件树与编辑器 | P2 |
| F7 | 工作区内容搜索 | 常见 | Conductor、Emdash、Orca | 缺失 | 现有搜索只面向 LISA 自己的数据（[GUIDE.md:258](GUIDE.md)） | P2 |
| F8 | LSP 代码智能 | 差异化 | Emdash；Orca 明确没有 | 缺失 | 无 | 不照搬 |
| F9 | 每工作区集成终端 | 标配 | 全部图形界面产品 | 缺失 | PTY 是实验开关：行输入加 4,000 字符尾部（[pty.ts:179-180](../src/agents/pty.ts)，[PTY_AGENTS.md](PTY_AGENTS.md)） | P3 |
| F10 | 应用内关注指示与未读导航 | 标配 | cmux、Conductor、Orca、Emdash | 部分 | Control 的计数排序与灵动岛聚合态；没有未读跳转（[agent-roster.ts:50-66](../src/web/agent-roster.ts)） | P3 |
| F11 | 系统通知与提示音 | 标配 | 几乎全部 | 部分 | hub 会话有通知；Fleet 不在其内（[push.ts:1-60](../src/web/push.ts)，[Notifier.swift](../packaging/mac-client/Sources/Lisa/Island/Notifier.swift)） | P3 |
| F12 | 从钩子或终端转义码取状态 | 差异化 | Orca、cmux、Emdash | 缺失 | 观察者读磁盘会话文件，PTY 靠 4 秒静默推断（[pty.ts:179-180](../src/agents/pty.ts)） | P3 |
| F13 | 上下文与每任务成本面板 | 新兴 | Conductor（11-18）、Orca | 部分 | 花名册有 token 数；Fleet 没有任何计量（[integrations/types.ts:57](../src/integrations/types.ts)） | P3 |
| F14 | 订阅限额窗口跟踪 | 新兴 | Conductor、Emdash（10-10）、Orca、Mira | 部分 | 只有 Claude 的约 5 小时与当日 token，不估余量（[plan-usage.ts:1-27](../src/model/plan-usage.ts)） | P3 |
| F15 | 命令面板与可改快捷键 | 标配 | Conductor、cmux、Orca | 部分 | Web 端有 ⌘K 会话切换、⌘/ 聚焦输入、⌘F 查找和 ? 快捷键列表，按键写死不可改；没有执行动作的命令面板（[main.js:3680-3710](../src/web/assets/client/main.js)） | P3 |
| F16 | 模拟器面板、computer use | 差异化 | Orca、Claude Code Desktop、Agent Orchestrator、Mira | 缺失 | agent 一侧没有模拟器或 computer use（在 `src/agents`、`src/remote/fleet`、`src/tools`、`src/integrations` 检索无结果）；只有用户主动截图与前台窗口无障碍文本（[capture.ts:1-35](../src/vision/capture.ts)，[GUIDE.md:835-839](GUIDE.md)） | P5 |
| F17 | 保持唤醒 | 差异化 | Conductor、Orca、Mira | 缺失 | 远程连接要求 Mac 醒着，没有保活设置（[REMOTE_CONNECTIONS.md](REMOTE_CONNECTIONS.md)） | P3 |

### 信任与商业模式：LISA 唯一不落后的一组

| 编号 | 能力 | 层级 | 主要拥有者 | LISA 现状 | 依据 | 分期 |
|---|---|---|---|---|---|---|
| G1 | 开源、个人免费的本地核心 | 标配 | Orca、T3、Emdash、Paradev 等 | 已有 | 题设与仓库（[README.md](../README.md)） | 保持 |
| G2 | 本地优先、遥测克制 | 常见 | Emdash、Conductor | 已有 | 观察只取结构化元数据，会话正文仅 loopback 可读（[integrations/types.ts:37-43](../src/integrations/types.ts)） | 保持 |
| G3 | 审计、溯源与签名审批 | 差异化 | Paradev、Conductor 的企业档 | 已有，强于同类 | Warden 的策略、污点、授权、审计与 Ed25519 签名审批（[warden/index.ts](../src/warden/index.ts)，[signed-approval.ts:1-17](../src/warden/signed-approval.ts)） | 贯穿各期 |
| G4 | 插件系统 | 差异化 | Orca（954 个）、Nimbalyst | 部分 | Improve LISA 的个人能力生命周期与 recipes（[improve-api.ts:1-10](../src/web/improve-api.ts)，[recipes/builtins.ts:11-98](../src/recipes/builtins.ts)） | P6 |
| G5 | 积分转售、内置免费模型 | 差异化、新兴 | Mira、cmux、Conductor（12-04） | 缺失 | 无 | 不照搬 |

## 证据分三档，LISA 自身有十处文档与代码对不上

**已从一手资料核实的部分**最扎实：Orca 的工作树模型、默认权限参数、守护进程、批注回传、Bots 路由、手机与 SSH 机制都来自其文档站、仓库文件与发布说明；T3 Code 的新变化来自发布说明与当前文档对 11 月 10 日基线提交的比对；T4 Code 的停滞来自 GitHub API 的时间戳；LISA 的现状来自对工作树代码与文档的直接阅读。两条保留要记住。其一，网页都是经摘要式抓取工具读取的，配置键、参数与数字是忠实转述而非逐字核对，T3 的长发布说明还被截断，照着实现前要复核原文。其二，没有任何产品被实际安装运行，LISA 也只是读代码而没有构建或测试；`merge.ts` 与 `restore.ts` 未逐行读，其行为取自 FLEET.md。成稿后又用检索逐条复核了方案所依赖的十余条 LISA 现状——主机列表过滤掉本机、单槽闸门、完成证据闸无调用方、Fleet 目录内没有推送生产者、dispatch 没有沙箱包装、Fleet 的 Claude 只有 Read/Edit/Write 且要求 API key、Task Engine 禁止启动 agent、比较与定时派发只认四种 agent、Cloud 关闭 agent 能力——均与代码一致。

**只有厂商自述的部分**要打折。Mira 是最典型的：百倍吞吐、无限 agent、一键导入 Cursor/Orca/T3 Code、冲突在线程里浮现、名为 AFV 的共享记忆、"live bidding"和价格倍数优势都只见于落地页、发布帖或创始人账号，其中导入与无限 agent 两条已被自家文档收窄 ([mira.pro](https://mira.pro/), [docs: migrate-from-conductor](https://mira.pro/docs/migrate-from-conductor))。Mira 的中继是否真正端到端加密没有公开设计，公司名在页脚与两个目录站之间也不一致。Orca 的星标数在不同来源间差距很大（GitHub 页面约 17.5 万，第三方文章记 11 月 24 日为 134,875），支持的 agent 数量在官网、README 与第三方之间也对不上，增长类说法不宜引用 ([GitHub repo](https://github.com/stablyai/orca), [Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/))。T4 Code 在 Devpost 上的 Flutter 与 Secure Enclave 说法被自己的仓库否定。T3 Code 官网的五十万开发者是其自称。

**只见于竞品页面的部分**最弱。Orca 有"一条提示扇出多 agent 并比较合并"这一条只出现在 Paradev 的对比页，Orca 自己的文档只把"让多个 agent 竞速同一个 bug 再挑最好的"列为使用场景，没有专门的比较功能文档。Paradev 的许可证在自家仓库是 MIT，在两家竞品页面是 Elastic License 2.0。Conductor 的定价、Cloud 与多人链接的若干细节来自 Paradev 与 cmux。整份同类清单的分层也建立在厂商页面与两篇有商业立场的综述之上。第三方评测与媒体（Bitdoze、Better Stack、Magica 等）介于两者之间：Orca 默认开启遥测、未经提示全盘搜索这两条只有二手来源；T3 创始人威胁闭源一事有两家说法相反的报道，不应采信。

笔记记录的 LISA 文档与代码出入共十处。文档与代码不一致的有五处：README 说 Control 观察 Claude Code、Codex、OpenCode 与 Aider，而代码里还有 Cursor 与 Gemini 观察者 ([README.md:65](../README.md), [registry.ts:60-85](../src/integrations/registry.ts))；ORCHESTRATOR_PLAN 仍把已经存在的 Codex、OpenCode、Aider 观察者列为计划中 ([ORCHESTRATOR_PLAN.md:58-63](ORCHESTRATOR_PLAN.md))；GUIDE 的工具表说 `dispatch_agent` 启动的是受管与 PTY agent，代码实际是分离的无头 CLI ([GUIDE.md:520](GUIDE.md), [dispatch_agent.ts:1-25](../src/tools/dispatch_agent.ts))；README 说 Fleet 可在本机或配对的 Mac 上启动 Claude Code，而 owner API 把本机从可选主机里去掉，Fleet 空状态还提示去另一台 Mac 登录 ([README.md:65](../README.md), [fleet/api.ts:83-88](../src/remote/fleet/api.ts), [fleet.js:290](../src/web/assets/fleet/fleet.js))；OBSERVER_FIDELITY 没有扩展到 Cursor 与 Gemini，尽管 Gemini 观察者在代码里已经能得出待批工具名 ([OBSERVER_FIDELITY.md](OBSERVER_FIDELITY.md), [gemini-cli/observer.ts:256-273](../src/integrations/gemini-cli/observer.ts))。代码内部不一致或未接线的有三处：`capabilities.ts` 为 Copilot 声明了并不存在的观察者类型 ([capabilities.ts:119-132](../src/orchestrator/capabilities.ts))；0.34.0 新增的 Cursor 与 Gemini 后端没有加进 `compare_agents` 与 `scheduled_dispatch` ([comparisons.ts:13](../src/integrations/comparisons.ts), [scheduled-dispatch.ts:16](../src/integrations/scheduled-dispatch.ts))；`evidence.ts` 除自身测试外没有任何调用方 ([evidence.ts:1-13](../src/orchestrator/evidence.ts))。另有两处未能确认：控制端转发加密调用的 `/api/fleet/request` 不在读到的 OpenAPI 契约清单里 ([fleet/api.ts:163-180](../src/remote/fleet/api.ts), [lisa-api-v1.openapi.json](../contracts/lisa-api-v1.openapi.json))；T3 工作流计划提到 Pocket 打开已处理的审批通知，但没有找到发送 Fleet 专属通知的代码 ([PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md](PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md))。其中第四处在第 1 期完成后自然消失，其余应随对应分期一并修正。
