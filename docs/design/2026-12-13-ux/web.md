# Web 体验审查

2026-12-13 · [v0.35.0](../../RELEASE_v0.35.0.md) · 275d36ac · **已确认** · [分支实测](./index.html?view=implemented#W1) · [实施记录](implementation.md)。编号打开对应的交互原型，查看原型请用[三端评审页](./index.html#W1)。

先处理两个会让人做出错误判断的状态。打开历史失败时，界面可能让用户以为这是一段新对话。暂停、删除等请求失败时，用户也看不到明确结果。随后修复任务创建的必填项，再优化开场和应用连接。五项在浏览器和 Mac 内嵌 Web 共用，原型模拟本机所有者的会话。

## 现有路径和保留项

| 旅程 | 审查结论 |
|---|---|
| 打开应用 → 首次配置 → 对话 | [启动检查](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L2899)有等待和重试，[更换密钥](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L2555)不回填被拒的密钥，出生仪式后进入空会话。W1 从这个交接点开始，不改变登录、模型或付费方式。 |
| 找到旧对话 → 继续工作 | 保留[会话树和标签](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/lisa-html.ts#L200)、[模型和权限的每轮快照](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L2041)及[失败消息重试](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L4052)。W2 处理读取历史，重试不会再发一次消息。 |
| 概览 → 应用 → 聊天 | [概览](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L6523)兼有连接器目录、任务与产物、委派入口。W3 聚焦授权前的意图和范围。保留全量目录、状态过滤和搜索。 |
| 概览 → 任务与产物 → 运行记录 | 从“任务与产物”进入任务引擎。概览的另一个“新建任务”实际调用委派面板，控制页和 Fleet 也有独立工作流。W4、W5 只调整任务引擎的创建及结果，不合并各类任务计数。 |
| 查看记忆与知识、Room、梦境、感知、设置 | 保留[九宫格与角色](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/lisa-html.ts#L163)、消息入库、右侧检查器和 Improve LISA。保留[手机底栏、弹层与软键盘避让](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L7770)。本轮检查入口和层级，未逐一执行页面内所有功能。 |

视觉延续 [Calm / Nebula 配色](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.css#L1)、Soft Ink 人物和既有图标。对照[桌面](./current/chat.webp)与[手机](./current/mobile.webp)，原开场在一张卡内同时呈现身份、起手句和说明，手机下缘接近输入区。提案把可编辑开场放在视觉中心。错误、等待和已成功各有文字，颜色只是辅助。原型用中文示意，落地沿用现有中英词表。

## 五项确认

### [W1　从第一句开始](./web.html#W1) · P1

[现有开场](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L3061)有三句只填不发的建议，也固定介绍工具、知识库和邮箱。点击建议直接替换输入框。实际上[能力响应](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/client-capabilities.ts#L53)区分 Cloud、本机所有者和其他访问者，[连接器与权限控件](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/server.ts#L3867)也有页面限制。

- **试用**　在输入框先写几个字，点任一句建议，再编辑或发送。第三句可以接着走 W3。也可对照[日历未配置时的开场](./web.html?calendar=off#W1)。保留 Lisa 的头像、记忆和日常安排这两类问题。
- **实现与验收**　仅在本机目录存在且该服务可用时提供日历示例。否则仅展示通用问题，不暗示云端有本地工具。选句追加到草稿末尾，焦点回到正文，点击本身产生零次模型调用。历史确认为空才出现开场，因此依赖 W2。

### [W2　找回会话上下文](./web.html#W2) · P0

[激活会话](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L2171)触发重置。[历史请求](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/main.js#L2987)虽带会话参数，返回时没有再次校验会话或请求代次。它没有检查 HTTP 状态，并在 finally 标记已读取。重置又立即允许发起下一个请求。这会让旧响应插到新视图，已在 Chromium 复现。此结论只涉及界面显示，不意味着持久记录被改写。

- **试用**　打开「春季展览的准备清单」，修改未发草稿。点重新加载，趁等待时切到「周末去苏州」。确认画面仍是苏州，返回后看到展览记录和原草稿。手机从左上角打开会话列表。
- **实现与验收**　以宿主、账号、会话及本次加载代次关联结果，连同页码和 finally 一起校验。首屏失败时保留标题和本页内的草稿，允许编辑、切换及重读，恢复前不发送。退出账号后清除临时草稿。断网、500、响应结构错误均不会渲染欢迎页。A → B → A 乱序回包也不能新增错误消息、跳页或提前解除加载状态。

### [W3　说清连接的下一步](./web.html#W3) · P1

[概览中的连接或使用](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/connectors.js#L678)会切到聊天并追加示例。[真实授权、选择资源和取消](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/connectors.js#L451)在后续请求卡完成。用户如果停在第一步，实际还没有连接。目录本身已区分未配置、可连接和已授权，适合保留。

- **试用**　Google 日历 → 预览提问 → 插入聊天草稿 → 发送。选择只看忙闲或读取详情，勾选后确认并继续。也可以取消连接、重新连接，或在授权未完成时发送新消息。GitHub 演示已有授权，其他应用演示待配置。
- **实现与验收**　只预览不发起授权或读取，不覆盖原有草稿。沿用[日历访问模式](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/connectors/google-driver.ts#L239)，忙闲只能选主日历，详情必须明确选择。确认前不请求资源内容，取消后不继续，确认后只续跑一次原问题。以真实请求状态为准，保留断开入口及各供应商自己的授权说明，尤其不能将 Google Drive 的供应商授权概括为只读。

### [W4　把任务设对](./web.html#W4) · P1

[当前表单](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/tasks.js#L194)将时间标为可选，所有类型都显示里程碑，[提交体](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/tasks.js#L342)没有 trigger。[服务端校验](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/tasks/validate.ts#L297)要求 routine 有重复计划、watcher 有触发器。因此本机明明能选 watcher，现表单却无法成功创建它。

- **试用**　定时任务可调整时间、重复及所在时区。观察变化可改网页地址和检查频率，目标可以填写里程碑，单次任务显示启用后的执行方式。保存草稿后再决定是否启用。
- **实现与验收**　仅显示服务端支持的类型，Cloud 不展示 watcher。只提交所选类型的相关字段。网页观察通过[触发器定义](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/tasks/validate.ts#L117)发送网址、检查间隔、变化条件和命中动作。保留现有可用的自定义时间表达式和 IANA 时区能力。首次运行预览复用[调度计算](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/tasks/schedule.ts#L1)，按[实际启用语义](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/tasks/lifecycle.ts#L61)验收，无计划时立即排队，观察任务先检查，定时任务等到首个时间点。保存草稿不运行，[启用](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/tasks-api.ts#L256)不等于预先确认权限。

### [W5　让任务操作有回执](./web.html#W5) · P0

[记录加载](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/tasks.js#L102)失败会得到空数组。[操作处理器](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/tasks.js#L388)点击删除就发请求，变更后直接刷新列表，未检查请求的 ok。[实际删除](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/tasks/removal.ts#L18)会请求取消运行、移除记录、尝试清理工作目录并撤销任务级授权，用户需要先核对对象。

- **试用**　重试加载记录 → 预览「阅读清单.txt」→ 返回记录。第一次暂停模拟网络中断，重新核对状态后可再次暂停。点删除，先选保留，再试确认删除。删除最后一项后可以重新创建。
- **实现与验收**　读取失败与成功空列表分开，预览仍走[授权的产物路由](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/src/web/assets/client/tasks.js#L119)。写入结果不确定时保留上次状态，先读回再开放操作，绝不自动重放。暂停仅影响后续运行，停止只针对本次。删除框含任务名称和清理影响，可用 Esc 退出。取消产生零次 DELETE，确认仅提交一次，成功后才移除列表项。

## 复现与验证

通过 [startLisa](https://github.com/oratis/LISA/blob/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4/tests/e2e/helpers/lisa-server.ts#L93) 启动一次性本机服务，隔离 HOME 和 LISA_HOME，模型指向本地桩。Chromium 使用简体中文、浅色、1220 × 788，禁用 Service Worker。以下场景都没有访问真实账号。

| 场景 | 操作 | v0.35.0 观察结果 |
|---|---|---|
| [W2 读取失败](./current/history.webp) | 向测试模型发一条消息。重新加载时将历史请求替换为 500 JSON。 | 页签显示已有两条消息，正文却出现欢迎卡，缺少重试。 |
| W2 快速切换 | 暂扣第一页历史响应，点击新建会话。待 B 显示后，放行较早的 A 响应。两个响应各含一条示例消息。 | 当前 B 对话同时显示“A 展览准备”和“B 周末去苏州”，共两个历史请求。 |
| [W3 应用连接](./current/connectors.webp) | 为本机配置 Google 测试客户端占位值。在概览点 Google Calendar 的“在对话中连接”。 | 切回聊天，输入框出现查询未来七天空闲时间的示例，停在未发送状态。 |
| [W4 新建任务](./current/tasks.webp) | 在同一表单填写名称和要求，选择 watcher 并填 every:1h。再选择 routine 并清空时间。 | 两次均返回 HTTP 400，依次提示缺触发器和缺重复计划。 |
| [W5 任务详情](./current/task-detail.webp) | 创建并启用测试任务，运行列表返回 500。点击删除，拦截 DELETE 并返回 503。 | 列表称尚无记录。点击一次就发出了删除请求，错误后仍显示任务且未提示原因。 |

### 范围与限制

- **函数级复现**　在 Node 的独立上下文运行本版 loadHistoryPage、lisaResetChatLog 和 loadRunsFor，替换网络与 DOM。历史返回 500 JSON 后，historyFetched 和 historyExhausted 均为 true。发出 A、重置到 B、按 B 再 A 顺序返回两页各一条消息，当前 B 视图的插入调用依次收到 B 和 A，页码变为 2。运行记录返回 500 后 runs 变为空数组。合入时应将上述故障场景固化为浏览器回归测试。
- **校验器复现**　直接调用本版 parseNewTask，传有效标题、要求和本机 API 来源。watcher 即使附 every:1h 计划也因缺 trigger 失败，routine 无计划失败。网页 changed、every:30m、onHit 为 run 的触发器及 weekdays:09:00、Asia/Shanghai 的定时任务分别通过。
- **浏览器检查**　Chromium 在 1220 × 788、1114 × 700、721 × 620、390 × 790、320 × 640 跑通 W1 至 W5 主路径，覆盖未发送草稿、等待中切换、取消重连、任务类型切换和删除确认。主要容器无横向溢出，未发现脚本错误或外部请求。
- **原型范围**　所有内容为示例，重置后清空。仅呈现本机可用分支、部分应用与常用调度选项，时间基准固定在 12 月 13 日周日 17:30 上海时间。模拟跳过外部 OAuth 页面，没有模型、网络或磁盘任务写入。下载按钮仅导出示例文本。未改动的工具图标和导航为环境参照。产品合入前还需测试真实授权回调、Cloud 能力降级、输入法、移动软键盘、屏幕阅读器和 WKWebView。
