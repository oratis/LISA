# 2026-12-11 T4 类编程 agent 工作台调研材料

研究对象：Orca（stablyai/orca）、Mira（mira.pro，原 Mirasim）、T4 Code（现名 Omperator）、T3 Code 自 2026-11-10 以来的变化；补充 Conductor、Paradev（原 Superset）、Emdash、cmux、Sculptor 等同类产品。这里的 Mira 不是 Telegram 里 TOP 的同名助手，后者只在 Mira 笔记末尾留了一节简述。

| 文档 | 用途 |
| --- | --- |
| [调研综述](../../RESEARCH_T4_AGENT_WORKSPACES_2026-12-11.md) | 逐产品卖点与机制、84 行能力对照表、证据强弱、LISA 文档与代码的出入 |
| [改进方案](../../PLAN_T4_AGENT_WORKSPACES_2026-12-11.md) | 六期路线、验收场景、卖点到分期的对照、不照搬的六类及替代做法 |
| [Orca](orca.md) | worktree 模型、agent 预设与状态探测、终端守护进程、审查回路、Bots、手机与远程、CLI |
| [Mira](mira.md) | 产品辨识、空间与多人模型、订阅关联、分诊、跨会话消息、Goal room；末尾为 Telegram Mira 简述 |
| [T4 Code 与 T3 Code](t4-code-and-t3-code.md) | T4 Code 的现状与设计理念；T3 Code 自基线提交以来的发布与新增能力 |
| [同类产品与能力总清单](category-peers-and-checklist.md) | 十余款同类产品的摘要，以及去重后的 139 项能力与分层 |
| [LISA 基线](lisa-baseline.md) | main `f45c07c`（v0.34.0）的源码证据：四条 agent 路径、各能力的已有、部分与缺失 |

## 调研口径

- 截止日期：2026-12-11。外部网页是当日可访问版本，不是永久快照。
- 各笔记按"结论、带出处的发现、推断、缺口"四段组织；每条发现带来源链接，并标明是一手资料、厂商自述、竞品页面还是二手来源。
- 网页经摘要式抓取读取，配置键、参数与数字是转述而非逐字核对；照着实现前要复核原文。
- 没有安装、登录或运行任何竞品，没有下载或执行任何文件。LISA 基线只读代码与文档，没有构建、类型检查或测试。
- 同类产品笔记里缺少某个标签，表示在读到的页面上没有找到该能力，不表示已确认没有。
