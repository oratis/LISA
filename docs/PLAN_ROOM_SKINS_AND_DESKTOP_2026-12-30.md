# LISA Room 换装系统、多套皮肤设计与桌面壁纸方案

> 状态：**已全部落地并通过全量验收** · 日期：2026-12-30 · 基线：`0711e2ce`（`main`）
>
> 承接：[PLAN_ROOM_v1.0.md](./PLAN_ROOM_v1.0.md)（Phases 1–4 已落地）与 [2026-10-09 Room 角色融合记录](./design/2026-10-09-room-integration/README.md)。
>
> 美术与素材归档：[design/2026-12-30-room-skins-desktop/](./design/2026-12-30-room-skins-desktop/README.md)。

---

## 1. 背景与目标

LISA Room 已完成 Phase 1–4（Soft Ink 2.5D 分层房间、几何锁定的坐姿/站姿融合、留声机音乐、Mac 独立 Room 窗、以及 `<lisaHome>/soul/room.json` 主权布置）。但目前仍存在三个明显短板：

1. **造型单一**：除夜晚自动切换睡衣外，Lisa 始终只有一套海军蓝帽衫，缺少与不同季节、心情、工作场景和房间氛围呼应的着装表达。
2. **缺少换装入口**：用户无法在 Room 中浏览、试穿并持久化切换 Lisa 的服装，也缺少与 Lisa 主权布置（`room_decorate`）打通的服装状态。
3. **尚未真正“住进桌面”**：`PLAN_ROOM_v1.0.md` 最初对标 N0va Desktop / BSide 的核心场景之一是“桌面动态壁纸”，但 Phase 3 目前只做了普通浮窗 `RoomWindow`，还没有支持把 Room 置于 macOS 桌面壁纸层常驻。

本方案结合 `/Users/oratis/Documents/模型娘系列` 角色视觉库中的高辨识度服装原型与搭配文法，一次规划并落地三块能力：

1. **Lisa 多套皮肤设计（1 套默认 + 6 套新皮肤）**：严格保留 Lisa 本人的身份锚点与 Soft Ink 2D 插画语言，提炼六大穿搭原型并补齐站姿 + 坐姿全套透明素材。
2. **Room 换装系统（Wardrobe）**：前端衣橱抽屉 + 试穿姿态预览 + 后端 `<lisaHome>/soul/room.json` 持久化 + SSE 多窗口实时同步 + `room_decorate` 工具支持 Lisa 自主换装。
3. **把 Room 设为桌面（Desktop Wallpaper）**：macOS 原生桌面壁纸层 `NSWindow` + `WKWebView` 动态常驻（零遮挡、鼠标穿透、多屏适配、遮挡/息屏/低电量自动冻结动画），并在普通浏览器端提供高清桌面壁纸 PNG 导出兜底。

---

## 2. 贯穿约束与非目标

### 2.1 不变约束

1. **始终是 Lisa 本人**：所有皮肤必须保持 Lisa 的核心外观锚点——齐下巴青绿色 bob 短发、侧分刘海、温和蓝瞳、成年柔和比例与 **B / Soft Ink** 深蓝墨线平涂画风。**绝不**照搬第三方模型品牌商标、文字徽记或把她替换成其他角色。
2. **诚实投影原则**：Room 仍是她真实状态的诚实投影。打开衣橱时允许临时预览不同动作姿态以确认服装细节，**关闭衣橱瞬间恢复真实 `roomPose(state)`**，不伪造虚假活动。
3. **零回归默认体验**：默认皮肤 `classic-hoodie` 100% 沿用既有 `soft-ink-v1`、`soft-ink-room-v2` 与 `soft-ink-motion-v1` 动画资产与夜间睡衣逻辑，不破坏任何既有测试与性能基线。
4. **桌面层克制与低功耗**：桌面壁纸严格处于 `desktopWindow + 1`（低于桌面图标与所有应用窗口），`ignoresMouseEvents = true`，不抢焦点、不进 `⌘Tab`；被全屏应用遮挡、屏幕休眠或系统低电量时自动通过 `lisa-room-visibility` 冻结动画，零残余退出（关闭即恢复用户原 macOS 壁纸，不篡改系统壁纸设置）。
5. **环回安全与多端同步**：所有 Room WebView 继续受 `RoomWindowConfig.isAllowedNavigation` 严格限制在 `localhost:5757/room`；换装与换景状态通过 `room.json` + `/events` SSE 广播，主窗口、独立 Room 窗与桌面壁纸秒级同步。

### 2.2 非目标

- 不引入 3D / Live2D / WebGL / 骨骼引擎或新的前端打包器。
- 不做付费抽卡、内购皮肤或数值好感度系统。
- 不在浏览器端通过 AppleScript 静默篡改用户系统壁纸设置（避免无预期权限弹窗与系统副作用；动态桌面走 Lisa.app 原生层，浏览器端提供一键导出 2880×1800 PNG 静态壁纸）。

---

## 3. Lisa 多套皮肤视觉设计方案

### 3.1 设计方法：从 `模型娘系列` 提炼服装文法

`/Users/oratis/Documents/模型娘系列` 中的 22 位角色与 4 套衍生皮肤展现了极高完成度的二次元服饰结构、色块比例与轮廓层次。为契合 LISA 的成年轻日常个人助手定位与 Soft Ink 像素/插画克制质感，我们筛除过度奇幻的巨型武器、兽尾与第三方商标，抽取最具辨识度的 **6 大时装原型**并转译为 Lisa 的专属衣橱：

| 序号 | Skin ID | 中英文名称 | 灵感原型（源自 `模型娘系列`） | 服装结构与配色转译（适配 Lisa 青绿短发 + Soft Ink） | 推荐氛围 / 房间 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 0 | `classic-hoodie` | **经典帽衫** · Studio Hoodie | 既有 Soft Ink 标准造型（默认） | 深海军蓝连帽卫衣配胸前两处青色几何线迹、深蓝长裤、浅青运动鞋；保留完整动态 WebP 动画与夜间睡衣 | 书房 / 阳光房 |
| 1 | `winter-knit` | **冬日针织** · Winter Knit | `大肥鱼/皮肤_冬装毛衣` + `Muse娘` + `Llama娘` | 奶白色麻花粗针织高领毛衣（胸口极简青蓝波浪菱纹）、藏青格纹百褶短裙、奶白针织堆堆袜套、深藏青玛丽珍鞋、暖米白针织贝雷帽 | 阳光房 / 傍晚 |
| 2 | `sunlit-academy` | **暖阳学院** · Sunlit Academy | `Claude娘`（维多利亚学院长裙） | 奶白立领灯笼袖衬衫、暖焦糖琥珀与深墨黑撞色维多利亚学院层叠中长裙、黑色收腰束带与暖金雏菊徽针、米色系带复古短靴 | 书房 / 阅读 |
| 3 | `moonlit-stargazer` | **星月守夜** · Moonlit Stargazer | `Kimi娘`（星月披风）+ `GPT娘`（礼服银链） | 午夜深蓝鎏金星轨不对称小披肩、象牙白荷叶边衬衫、银灰丝带领结、高腰深蓝星月刺绣长裙、白色及膝袜与午夜蓝踝带小高跟 | 夜晚 / Reve |
| 4 | `scholar-cloak` | **秘境学者** · Archivist Cloak | `Perplexity娘`（墨绿学者大衣）+ `Mistral娘` | 深青墨绿滚金边学者长外套、米白百褶裙、焦糖棕皮质腰带（挂黄铜小罗盘与袖珍笔记袋）、深色系带中筒靴——与 Lisa 青发浑然一体 | 书房 / 研究 |
| 5 | `celadon-atelier` | **青花茶寮** · Porcelain Atelier | `千问娘`（青花国风长裙）+ `混元娘`（冬日披风） | 现代新中式月白青花立领连衣裙配金色盘扣、靛蓝暗纹金边垂袖轻披肩、青白丝质流苏腰饰、深蓝软底绣鞋 | 阳光房 / 饮茶 |
| 6 | `cyber-street` | **都市机能** · Neon Techwear | `MiMo兔娘` + `LongCat娘` + `豆包Seed娘` | 短款炭黑×亮青×暖琥珀撞色都市机能夹克、纯白简约内搭、炭黑多袋百褶机能裙、黑白不对称及膝袜与厚底机能运动鞋 | 深夜写代码 |

### 3.2 单套皮肤标准资产规格（对齐现有 Room 几何注册）

为保证每套皮肤都能无缝贴合 `ROOM_GEOMETRY`（`room` 书房扶手椅 & `room2` 阳光房吊篮椅）并被 `#chair-front` 前景家具遮罩自然遮挡，每套新皮肤生产 **2 张高精度母图** 并通过自动化脚本 `scripts/build-room-skins-assets.mjs` 裁剪、去底、测算锚点与编码：

1. **站姿母图 `standing-master.png`（3 列 × 2 行，3:2 横版，纯洋红 `#FF00FF` 无阴影平底）**：
   - Row 1：`stand`（正面放松站立） · `blink`（同姿态闭眼眨眼帧） · `lookup`（抬头轻挥手致意，供 presence beat）
   - Row 2：`stretch`（轻柔伸懒腰） · `listen`（戴耳机闭眼听音乐） · `window`（3/4 背身望向窗外，展示披风/裙摆背面结构）
2. **坐姿母图 `seated-master.png`（2 列 × 2 行，1:1 方图，直接参考 `seated-poses-master.png` 透视与坐姿，纯洋红 `#FF00FF` 平底）**：
   - Top-left：`sleep`（蜷坐在扶手椅里安睡）
   - Top-right：`read`（手捧精装书阅读）
   - Bottom-left：`work`（膝放轻薄笔记本工作）
   - Bottom-right：`tea`（双手捧青色茶杯品茗）

经 `scripts/build-room-skins-assets.mjs` 流水线处理（边缘泛洪洋红抠图 + 溢色抑制 + 透明裁边 + 锚点/宽高比计算 + 头像胸像裁切）后，产物输出至：
- 母图归档：`docs/design/2026-12-30-room-skins-desktop/masters/<skinId>/{standing,seated}-master.png`
- 线上交付：`src/web/assets/visuals/soft-ink-skins-v1/<skinId>/{stand,blink,lookup,stretch,listen,window,sleep,read,work,tea,preview}.webp`
- 统一索引：`src/web/assets/visuals/soft-ink-skins-v1/manifest.json`（含每帧 `src`、`aspect`、`width`、`contact`、`feet`）

---

## 4. Room 换装系统（Wardrobe）架构设计

### 4.1 统一状态与数据流

```mermaid
flowchart LR
  UI["Room 衣橱 UI (/room)"] -->|POST /api/room/skin| Routes["room-routes.ts"]
  Tool["Lisa 工具 room_decorate"] -->|set_skin / set_backdrop| Store["soul/room.json (store.ts)"]
  Routes --> Store
  Routes -->|broadcast SSE room_decor| SSE["GET /events"]
  SSE --> MainRoom["主窗口 #viewRoom"]
  SSE --> FloatRoom["Mac 独立 RoomWindow"]
  SSE --> DesktopRoom["Mac 桌面壁纸 RoomDesktopController"]
```

### 4.2 后端存储与契约扩展

1. **皮肤注册表 `src/room/skins.ts`**：
   - 定义 `ROOM_SKINS` 静态元数据（中英名、标语、灵感来源、三色色板、推荐房间、预览图）与加载自 `soft-ink-skins-v1/manifest.json` 的姿态几何表。
   - 导出 `ROOM_SKIN_IDS`、`DEFAULT_ROOM_SKIN = "classic-hoodie"`、`isRoomSkinId()`、`getRoomSkinCatalog()`。
2. **主权房间持久化 `src/room/store.ts`**：
   - `RoomDecorState` 新增：
     - `skin: RoomSkinId`（默认 `"classic-hoodie"`，兼容旧版 `room.json`）
     - `backdrop: RoomBackdrop`（`"room" | "room2"`，默认 `"room"`，用于跨窗口/壁纸同步当前房间景别）
   - 新增原子写方法：`setRoomSkin(skin, home)`、`setRoomBackdrop(backdrop, home)`。
3. **内置工具 `src/tools/room_decorate.ts`**：
   - `action` 枚举新增 `"set_skin"` 与 `"set_backdrop"`，允许 Lisa 自主更换服装或房间场景。
4. **HTTP 路由 `src/web/routes/room-routes.ts` & `src/web/server.ts`**：
   - `GET /api/room/skins`：返回完整皮肤目录 + 当前 `activeSkin` + 当前 `backdrop`。
   - `POST /api/room/skin`：校验 `{ skin }`（限 4 KiB JSON body），写入 `room.json` 并通过回调广播 SSE `{ type: "room_decor", skin, backdrop, updatedAt }`。
   - `POST /api/room/backdrop`：校验 `{ backdrop: "room" | "room2" }`，写入 `room.json` 并广播 SSE `room_decor`。
   - `GET /api/room/decor`：保持向后兼容，同步返回 `skin` 与 `backdrop`。
5. **渲染逻辑 `src/web/room-scene.ts` & `src/web/room.ts`**：
   - `roomPose(state)` 保持原有行为；当穿戴非默认皮肤（`skin !== "classic-hoodie"`）且处于普通夜间待机（`tod === "night"`）时，渲染层使用该皮肤自身的 `stand` 姿态而非跳回默认睡衣，确保换装视觉连贯。
   - 默认皮肤 `classic-hoodie` 保持既有 `poses.webp` + `soft-ink-room-v2` + `soft-ink-motion-v1` 动画，100% 零回归。
   - 非默认皮肤使用独立裁切的高清 WebP 姿态图：
     - 坐姿（`work` / `read` / `tea` / `sleep`）注册至 `geometry.seat`，并自动应用 `#chair-front` 与 `#plant-front` 前景遮罩与脚部投影。
     - 站姿（`stand` / `blink` / `lookup` / `stretch` / `listen` / `window`）注册至 `geometry.floor` / `geometry.window`，支持自然呼吸动画、定时眨眼（`stand` ↔ `blink`）与悬停/聚焦打招呼（`stand` → `lookup`）。

### 4.3 Room 衣橱交互设计

- **顶栏新增「换装」按钮**（`#chip-wardrobe`），与「切换房间风格」「设为桌面」「和她聊聊」并列。
- **衣橱抽屉（`#wardrobe`）**：
  - 采用底部玻璃拟态浮层（对齐 `#player` 视觉规范），不完全遮挡房间中央，**点选皮肤即时在实时房间里换上**。
  - **7 张皮肤卡片**：展示高精头像预览图、中英文名称、风格标签、3 色主题色点、当前穿戴高亮态。
  - **试穿姿态预览条**：`自动（真实状态）` / `站姿` / `工作` / `阅读` / `饮茶` / `小憩` / `望窗`；仅在衣橱打开期间生效，关闭抽屉立即回落真实状态。
  - **详情与快捷操作区**：展示当前皮肤设计灵感简介 + 一键切房间（书房/阳光房）+ 一键「设为桌面」。

---

## 5. 把 Room 设为桌面壁纸方案（Desktop Wallpaper）

### 5.1 技术选型对比

| 方案 | 原理 | 动态状态/换装同步 | 鼠标穿透/图标安全 | 退出无残留 | 结论 |
|---|---|---|---|---|---|
| **A. macOS 原生桌面层 `NSWindow` + `WKWebView`（推荐）** | 窗口置于 `kCGDesktopWindowLevel + 1`（壁纸之上、桌面图标之下），`ignoresMouseEvents = true`，加载 `http://localhost:5757/room?mode=wallpaper` | ✅ 实时 SSE 同步心情/昼夜/皮肤/房间 | ✅ 100% 穿透，不挡桌面图标 | ✅ 关开关即销毁，不改系统原壁纸 | **✅ macOS 首选方案** |
| B. 定时截图 + `NSWorkspace.setDesktopImageURL` | 定时导出静态 PNG 写入系统壁纸 | ⚠️ 延迟、无呼吸/萤火/雨雪动效 | ✅ 原生静态图 | ⚠️ 会覆写用户原系统壁纸 | 仅作浏览器导出参考 |
| C. 浏览器前端 Canvas 导出高清壁纸 PNG（兜底） | 在 `/room` 将当前房间 + 昼夜滤镜 + 当前皮肤 Lisa + 前景家具合成 2880×1800 PNG 下载 | 静态快照（保留当前皮肤与时刻） | ✅ 用户自主设置 | ✅ 零副作用 | **✅ 浏览器端补充方案** |

**推荐决策**：**A（Lisa.app macOS 原生动态桌面） + C（Web 浏览器端 2880×1800 高清壁纸下载）双轨落地**。

### 5.2 macOS 原生动态桌面架构（`packaging/mac-client`）

新增 `RoomDesktopController.swift`（含可单元测试的纯配置模型 `RoomDesktopConfig`）：

1. **窗口层级与属性**：
   - `window.level = RoomDesktopConfig.wallpaperWindowLevel`（`Int(CGWindowLevelForKey(.desktopWindow)) + 1`，单测断言严格大于 `desktopWindow` 且严格小于 `desktopIconWindow`）。
   - `window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenNone]`。
   - `window.ignoresMouseEvents = true`，`canBecomeKey = false`，`canBecomeMain = false`。
   - `window.frame = screen.frame`，监听 `NSApplication.didChangeScreenParametersNotification` 自动跟随显示器插拔与分辨率变化。
2. **多屏与构图选项**（持久化至 `UserDefaults`）：
   - `enabled: Bool`（默认 `false`，用户显式开启，重启自动恢复）
   - `displayScope: .primary | .all`（默认 `.primary`）
   - `framing: .balanced | .fill`（默认 `.balanced`：完整房间居中 + 柔和延展氛围两侧，绝不裁切 Lisa 或家具；`.fill`：铺满宽屏更具沉浸感）
3. **节能与暂停生命周期**：
   - 订阅 `NSWindow.didChangeOcclusionStateNotification`、`NSWorkspace.screensDidSleepNotification`、`NSWorkspace.screensDidWakeNotification`、`NSWorkspace.sessionDidResignActiveNotification`、`NSWorkspace.sessionDidBecomeActiveNotification` 及 `NSProcessInfoPowerStateDidChange`。
   - 当窗口被遮挡、屏幕休眠、用户锁屏或开启系统低电量模式时，立即向 WebView 发送 `lisa-room-visibility: false`，`motion.js` 停播动画并切静帧，CPU/GPU 占用降至接近 0。
4. **全端无缝入口与原生桥接**：
   - **Room 页面内顶栏与衣橱内**：新增「设为桌面 / 桌面中」按钮（`#chip-desktop`）。
     - 在 `MainWindow`（`WebContent.swift`）和独立 `RoomWindow`（`RoomWindow.swift`）中统一注册 `lisa` `WKScriptMessageHandler`，支持 `room_desktop_toggle` / `room_desktop_query` / `open_full_gui`（均经同源/环回校验）。
     - 状态变化通过 `RoomDesktopController.stateChanged` 通知推送回所有打开的 Room 视图（`lisa-room-desktop-state`），按钮状态实时同步。
   - **Mac 菜单栏 `View` 菜单**（`AppDelegate.swift`）：新增 `Set Room as Desktop Wallpaper`（带勾选状态，快捷键 `⌥⌘R`）。
   - **Mac 设置窗口 `⌘,`**（`PreferencesController.swift`）：新增「Lisa Room Desktop」独立分区，支持启用开关、屏幕范围（主屏/全部显示器）与画面比例（平衡完整/铺满屏幕）。
   - **Mac 状态栏弹窗**（`AgentMenu.swift` / `MenuBarController.swift`）：新增快捷按钮「Room」与「Desktop」状态切换。
   - **浏览器兜底模式**：未检测到原生桌面桥时，点击「设为桌面」弹出轻提示卡，说明可在 Lisa.app 启用实时动态桌面，并提供一键**导出当前装扮高清壁纸（2880×1800 PNG）**。

### 5.3 `/room?mode=wallpaper` 渲染模式

- 隐藏所有交互 UI Chrome（`#topbar`、`#desire`、`#offline` 简化为静谧微暗）、禁用鼠标视差监听与点击交互。
- 支持 `?fit=balanced`（默认，方正房间居中 + 延展光影背景）与 `?fit=fill`（铺满宽屏，`#stage` 使用 `max(100vw, 100vh)` 并保持角色底部舒适可见）。
- 完整保留真实状态驱动：昼夜光影、雨雪/萤火粒子、正在写代码/看书/喝茶/做梦姿态、实时换装与换景 SSE 同步。

---

## 6. 实施阶段与验收清单

| 阶段 | 内容 | 核心产出 | 验收标准 |
|---|---|---|---|
| **P1 · 文档体系** | 输出本方案与美术目录并接入 `docs/README.md` 与 `docs/PLAN_ROOM_v1.0.md` | 本文件、`design/2026-12-30-room-skins-desktop/` | `node scripts/check-md-links.mjs` 通过 |
| **P2 · 皮肤美术生产** | 基于 `模型娘系列` 生成 6 套新皮肤（12 张母图）+ 自动化去底/锚点脚本 | `masters/`、`scripts/build-room-skins-assets.mjs`、`src/web/assets/visuals/soft-ink-skins-v1/` | 逐套人工视觉检查：透明无洋红残边、与房间椅子及前景遮罩自然融合、始终是 Lisa |
| **P3 · 后端皮肤与同步** | `skins.ts`、`store.ts`、`room_decorate.ts`、`room-routes.ts`、SSE 广播 | 完整单元测试覆盖 | `npm run typecheck` + `room` 单测全绿 |
| **P4 · Room 换装 UI 与壁纸模式** | 衣橱抽屉、试穿姿态条、`?mode=wallpaper`、高清 PNG 导出、中英双语 | `room.ts`、`room-scene.ts`、`main.js` | 浏览器端 E2E + 多皮肤/多姿态/壁纸模式截图确认 |
| **P5 · macOS 原生动态桌面** | `RoomDesktopController.swift`、桥接、菜单、设置窗、状态栏入口、本地化 | `packaging/mac-client` + `RoomDesktopTests.swift` | `swift test` & `swift build` 零警告全绿 |

---

## 7. 实施记录（2026-12-30 交付验收）

### 7.1 美术与资产交付

- **母图归档（12 张）**：`docs/design/2026-12-30-room-skins-desktop/masters/<skinId>/{standing,seated}-master.png`，覆盖 `winter-knit`、`sunlit-academy`、`moonlit-stargazer`、`scholar-cloak`、`celadon-atelier`、`cyber-street` 全部 6 套新皮肤。
- **线上资产（66 张 WebP + 统一清单）**：由 `node scripts/build-room-skins-assets.mjs` 自动完成边缘泛洪洋红抠图、内部夹缝清理、3 像素溢色消除、宽高比与家具接触锚点标定及胸像预览生成，输出至 `src/web/assets/visuals/soft-ink-skins-v1/` 与 `manifest.json`。
- **实景验收预览**：见 [design/2026-12-30-room-skins-desktop/README.md](./design/2026-12-30-room-skins-desktop/README.md#visual-qa-captures)（衣橱 7 卡同屏展开、书房扶手椅工作/阅读、阳光房吊篮椅饮茶、平衡/铺满两种桌面壁纸模式）。

### 7.2 代码与模块清单

- **后端与工具**：
  - `src/room/skins.ts`：7 套皮肤双语目录与 `manifest.json` 加载器。
  - `src/room/store.ts`：`RoomDecorState` 扩展 `skin` / `backdrop` 持久化字段与 `roomDecorBus` 变更事件总线。
  - `src/tools/room_decorate.ts`：支持 `set_skin` 与 `set_backdrop` 动作，允许 Lisa 自主换装与切景。
  - `src/web/routes/room-routes.ts` & `src/web/server.ts`：新增 `GET /api/room/skins`、`POST /api/room/skin`、`POST /api/room/backdrop`，并接入 `/events` SSE `room_decor` 实时广播。
- **Room 前端**：
  - `src/web/room-scene.ts`：新增 `effectiveRoomPose(state, skin)` 与 `ROOM_SKINS` 注入。
  - `src/web/room.ts` & `src/web/assets/client/main.js`：实现衣橱抽屉（开启自动抬升舞台、7 套全览、临时试穿姿态条、关闭即还原真实状态）、非默认皮肤站姿眨眼/抬头打招呼与坐姿前景遮罩融合、`?mode=wallpaper&fit=balanced|fill` 纯净壁纸模式、原生桌面桥接以及浏览器端 2880×1800 PNG 静态壁纸导出。
- **macOS 原生客户端（`packaging/mac-client`）**：
  - `Sources/Lisa/RoomDesktopController.swift`：桌面壁纸层 `NSWindow`（`kCGDesktopWindowLevel + 1`，严格位于壁纸与桌面图标之间、`ignoresMouseEvents = true`、多屏与构图选项、遮挡/息屏/锁屏/低电量自动暂停动画）。
  - `Sources/Lisa/RoomWindow.swift`、`WebContent.swift`、`AppDelegate.swift`、`PreferencesController.swift`、`MenuBarController.swift`、`AgentMenu.swift` 与中英 `Workspace.strings`：打通 Room 页内、主窗口、独立窗、`View → 将房间设为桌面壁纸 (⌥⌘R)`、设置面板与状态栏全部入口。

### 7.3 验证结果

- TypeScript 校验：`npm run typecheck`、`npm run typecheck:client`、`npm run typecheck:e2e` 全部通过。
- 单元测试：Room 与客户端组合测试 54/54 通过；全量 `npm test` 4724/4725 通过（唯一受并行负载波动的 `task-approval.test.ts` 单独复测 27/27 通过）。
- 端到端测试：Playwright `tests/e2e/motion.spec.ts` + `tests/e2e/room-wardrobe.spec.ts` 10/10 全部通过（含换装、姿态预览还原、跨窗口 SSE 实时同步至壁纸页、原生与浏览器兜底切换）。
- macOS 原生测试：`cd packaging/mac-client && swift test` 40/40 通过（含 `RoomDesktopTests` 5 项与 `RoomWindowTests` 5 项，`-warnings-as-errors` 零警告）。
- 文档链接：`node scripts/check-md-links.mjs` 全部 Markdown 相对链接校验通过。
