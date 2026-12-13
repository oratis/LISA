# 三端体验更新与验收记录

2026-12-13 · 已确认 19 项 · [Lisa 0.36.0 与 Pocket 1.6](../../RELEASE_v0.36.0.md) · [PR #568](https://github.com/oratis/LISA/pull/568)

[逐项查看实测界面](index.html?view=implemented) · [交互原型](index.html) · [基线评审](../../REVIEW_UX_v0.35.0.zh-CN.md) · [验收条件和回退点](../../archive/plans/PLAN_UX_2026-12-13.zh-CN.md) · [文档索引](../../README.md)

本次按用户在对话中对全部建议的确认实施。分支为 `codex/ux-review-20261213`。原评审中的源码行号按 [275d36ac](https://github.com/oratis/LISA/tree/275d36acc12af6b00f7a4cc954a8ecd8547f6fb4) 解读。下表链接打开对应的分支实测画面，点击「原型」可以试用同一流程，点击「基线」可以回看改动前的界面。复核记录仅写入浏览器本地存储。

## Web

| 编号 | 在产品里如何核对 | 已验证的边界 |
|---|---|---|
| [W1](index.html?view=implemented#W1) | 从新会话点一句建议，再编辑输入框。 | 建议随可用能力变化，已有输入可保留，不自动发送。 |
| [W2](index.html?view=implemented#W2) | 切换会话并返回，遇到读取失败时点重新加载。 | 不混入另一会话的正文、页码或草稿。首屏失败禁止发送。翻页失败可重试。账号变化清除本页草稿。 |
| [W3](index.html?view=implemented#W3) | 从概览进入应用，预览问题和访问范围，再选择是否插入草稿。 | 取消预览无需读取资源。原请求等待连接时，换问题须确认。只读目录查询可继续使用。 |
| [W4](index.html?view=implemented#W4) | 新建定时任务核对下次运行，或为观察任务指定网址和检查间隔。 | 按实际支持的类型渲染。时间预览复用服务端调度逻辑。保存草稿不启用任务。 |
| [W5](index.html?view=implemented#W5) | 在任务详情查看最近运行与交付物，尝试取消删除。 | 读取失败与空列表独立。提交不明先重新核对状态。删除需确认，预览和下载限定在所选任务及运行。 |

[主壳](../../../src/web/assets/client/main.js) · [连接器](../../../src/web/assets/client/connectors.js) · [任务界面](../../../src/web/assets/client/tasks.js) · [任务 API](../../../src/web/tasks-api.ts) · [交互回归](../../../tests/e2e/web-ux.spec.ts)

## Mac

| 编号 | 在产品里如何核对 | 已验证的边界 |
|---|---|---|
| [M1](index.html?view=implemented#M1) | 欢迎页比较 Cloud 与「我的 Mac」，核对对话、记忆和本机文件的位置。 | 已选择的工作区偏好保留。 |
| [M2](index.html?view=implemented#M2) | 在菜单栏查看服务与助手列表的独立状态。 | 过期快照带时间，不能把读取失败解释为空闲。 |
| [M3](index.html?view=implemented#M3) | 从委派窗口选择助手、输入目标并检查可用性。 | 不可用的终端不能选。切换助手或启动失败保留原文。 |
| [M4](index.html?view=implemented#M4) | 打开 Pocket 配对，在请求过期或变更时重新检查。 | 核对失效时隐藏旧码、阻止旧决定。 |
| [M5](index.html?view=implemented#M5) | 房间加载失败时在原窗重试或返回主窗口。 | 恢复路径复用窗口，过期回调不能替换新状态。 |

[工作区](../../../packaging/mac-client/Sources/Lisa/Workspace.swift) · [菜单](../../../packaging/mac-client/Sources/Lisa/AgentMenu.swift) · [委派](../../../packaging/mac-client/Sources/Lisa/DelegateTask.swift) · [原生回归](../../../packaging/mac-client/Tests/LisaCloudTests/)

## Lisa Pocket

| 编号 | 在产品里如何核对 | 已验证的边界 |
|---|---|---|
| [I1](index.html?view=implemented#I1) | 选择「连接我的 Mac」，进入扫码或打开安装帮助。 | 保留 Cloud 和手动连接路径。 |
| [I2](index.html?view=implemented#I2) | 在房间上方打开待办和任务与交付物。 | 保留九个入口。局部读取失败保留其余可用信息。 |
| [I3](index.html?view=implemented#I3) | 输入草稿后切换连接，选择保留并留下，或丢弃并切换。 | 取消保留原输入，切换不把原文带到新位置。 |
| [I4](index.html?view=implemented#I4) | 对比可审、只读和已过期的分享任务，再进入时间线查看完整请求。 | 决定受分享范围、任务身份、当前请求及有效期限制。未扩大 Pocket 权限。 |
| [I5](index.html?view=implemented#I5) | 任务离线时重试，筛选无匹配时清除筛选，打开已有交付物。 | 首次失败不展示空引导。历史、预览和任务控制分开，预览不会重跑。 |

[连接状态](../../../packaging/ios-companion/Sources/AppState.swift) · [分享任务](../../../packaging/ios-companion/Sources/FleetModels.swift) · [任务与交付物](../../../packaging/ios-companion/Sources/TasksView.swift) · [首次使用与草稿](../../../packaging/ios-companion/UITests/AssistantFlowUITests.swift) · [Room 验收](../../../packaging/ios-companion/RoomUITests/RoomNavigationTests.swift)

## Fleet 与控制中心

| 编号 | 在产品里如何核对 | 已验证的边界 |
|---|---|---|
| [F1](index.html?view=implemented#F1) | 本机所有者在控制中心选择 Fleet 工作台，选择本机和项目。 | 本机无需配对。离线设备不能启动任务。兼容 `/#control/remote` 和 `/fleet`。 |
| [F2](index.html?view=implemented#F2) | 进入「需要我」，在待处理与最近动态之间切换，点开来源对象。 | 按任务或请求 ID、智能体与会话 ID、本机与运行 ID 定位。模拟 14 条待办及 53 条本机草稿。缺项、失效或来源不可读时不误开其他对象，不错误判空。 |
| [F3](index.html?view=implemented#F3) | 检查执行机、文件、分支、任务、时限和完整输入。 | 仅识别精确三字段 Edit 输入。其他输入展示完整原文。回执与执行结果分开，上一轮决定不会用于下一轮。 |
| [F4](index.html?view=implemented#F4) | 任务等待时输入追加草稿，再从命令面板新建任务，分别查看两份输入。 | 新建与追加走不同端点。内存草稿隔离账号、机器、项目和任务。有效回执只清除提交时的版本。 |

[工作台](../../../src/web/assets/fleet/fleet.js) · [聚合](../../../src/web/needs-me.ts) · [本机历史](../../../src/remote/fleet/host-service.ts) · [交互回归](../../../tests/e2e/fleet-ux.spec.ts) · [撤权和收据](../../../tests/e2e/fleet-timeline.spec.ts)

## 分支提交

| 组件 | 提交 | 范围 |
|---|---|---|
| 原始审查 | `c1f2c94d` | v0.35.0 的证据、验收条件和确认前原型 |
| Mac | `48033d23` | M1–M5 原生视图、状态、资源与测试 |
| Pocket | `5395d1e4` | I1–I5 客户端、权限判断、双语与测试 |
| Web 和 Fleet | `82e1341e` | W1–W5、F1–F4、接口、契约与测试 |

## 实测条件

- Web 与 Fleet 取自 Chromium 中的隔离实例。W2 注入历史错误，W3 预览 Obsidian 示例，未连接个人资料库，W4 使用服务端预览，W5 与 Fleet 使用受控任务和审批数据。没有向外部服务发送真实任务。
- Mac 取自隔离的 AppKit 宿主，装载生产 SwiftUI 视图、随包插图和仿真数据。原生选择和错误状态能在静态截图中核对，系统菜单和窗口行为需运行 App 体验。
- Pocket 使用 iOS 26.4 模拟器。I2 连接隔离服务，I4 通过 SwiftUI ImageRenderer 渲染实际组件的三种权限状态，I5 展示断网。未使用生产登录态或个人消息。

## 验证结果

| 检查 | 结果 |
|---|---|
| Node | 4,628 项通过，2 项原生 Codex 环境测试跳过。 |
| Chromium | 161 项端到端测试全部通过，使用临时主目录和隔离服务。包含授权等待、取消回调、首张连接卡读取中断和操作未重复发送。 |
| 类型与 API | 服务端、客户端、端到端测试类型检查及 API 契约校验通过。改动涉及的 TypeScript 文件格式检查通过，ESLint 无错误，server.ts 的原有代码仍有 9 条警告。 |
| Mac | 63 项 Swift 测试通过。通用架构 App 内含后端和 Node 22.23.2，嵌入后端版本检查及本地代码签名验证通过。 |
| Pocket | iPhone 17 单测 156 项通过，1 项真实中继测试按环境跳过。7 项 UI 通过。受控服务 Room 通过 8 项，iPad 专项在 iPhone 跳过。iPad Air 横屏与筛选 2 项另行通过。 |
| 评审工具 | [检查脚本](check.mjs)在 Chromium 和 WebKit 都通过了 19 项原型、浅深色、基线及实施截图、窄屏和导出检查。单文件副本另在断网 Chromium 下验证。 |

在高并发测试中曾出现一次 T3 连接卡等待超时及一次 Node 测试临时目录清理失败。没有证据能确认两者的唯一原因。T3 的授权与取消用例连续单独复跑三轮均通过。连接卡增加仅针对读取失败的有限重试，用模拟 503 验证不重发消息。Node 与浏览器测试分别全量复跑通过，未放宽超时、删除测试或忽略失败。

仍需验证实体相机扫码、蜂窝切网、已授权的异机 Fleet、真实 Cloud 登录与 OAuth、VoiceOver 。本地测试只覆盖上述环境。签名、公证、TestFlight 及各渠道实际发布结果以[发布工作流](https://github.com/oratis/LISA/actions)和商店记录为准。
