# AI Model Girls Character Design Reference Pack（模型娘系列角色设计参考库）

> Status: Visual & Persona Design Reference · Used as archetype inspiration for [Room Skins & Desktop Wallpaper Design Assets](../../design/2026-12-30-room-skins-desktop/README.md).
> Notice: All artwork in this directory consists of original anime-style character design sheets created as internal visual/archetype references; no third-party raw reference images or logos are included.

本参考库基于 [genderswapai.com AI 擬人化角色圖鑑](https://genderswapai.com/zh-TW/ai-gijinka#characters)、[萌娘百科《模板:AI萌化》及相关词条](https://zh.moegirl.org.cn/Template:AI%E8%90%8C%E5%8C%96) 与社区经典二创设定，统一按清爽赛璐璐二次元画风绘制完成 **22 位独立模型娘 + 4 套人气衍生皮肤**的完整角色设计资产（等身立绘/三视图、Q 版立绘/三视图、16:9 通话近景与生活场景、1024×1024 透明底头像与桌宠，以及结构化角色设定包），供 LISA 角色服装原型、桌面伴侣构图与视觉风格设计参考。

- **结构化目录索引**：[catalog.json](./catalog.json)（收录全部 22 位角色及衍生皮肤索引）
- **视觉资产统计**：共 **200 张**统一画风原创参考图（26 套基础设定 4 件套 `104` 张 + 22 位 16:9 近景半身 `22` 张 + 16:9 主页生活场景 `22/22` 张（全量齐备） + 26 套 1:1 真实 RGBA 透明头像 `26` 张 + 26 套 1:1 真实 RGBA 透明桌宠 `26` 张）
- **角色设定与台词参考**：全部 22 位角色均附带 `persona/`（`identity.zh-CN.md` / `voice.zh-CN.md` / `priorities.zh-CN.md` / `preview.zh-CN.md` / `acting.json` 共 `110` 份）与 `profile.json`（外观锚点、性格特征、声线方向与 8 秒 Q 版待机动作脚本）

---

## 单角色完整设计资产标准（视觉 8 件套 + 角色设定）

本目录仅收录原创二次元重绘的静态设计图与结构化人设参考（不收录第三方原始参考图），全部采用纯 ASCII 路径以兼容跨平台检出。每位角色目录（`<id>/`）包含：

| 文件 / 目录 | 规格与格式 | 设计用途 | 说明 |
| :--- | :--- | :--- | :--- |
| `01_portrait.jpg` | `864 × 1152`（3:4 竖版全身） | 等身主立绘 | 成年二次元原比例、统一清爽赛璐璐光泽画风 |
| `02_portrait_3view.jpg` | `1344 × 756`（16:9 正/侧/背） | 等身三视图 | 侧背面发饰、翼/尾/披风与鞋袜完整结构，无文字干扰 |
| `03_chibi.jpg` | `864 × 1152`（3:4 竖版 Q 版） | Q 版主立绘 | 2.5 头身可爱 Q 版全身，100% 对齐等身配色与服饰 |
| `04_chibi_3view.jpg` | `1344 × 756`（16:9 Q 版三视图） | Q 版三视图 | Q 版正/侧/背结构，确保待机动画旋转/摆动不走形 |
| `05_call_poster.jpg` | `1344 × 756`（16:9 近景胸像） | 实时通话近景参考 | 头部占半高、底部 1/5 无手/无道具遮挡、日常虚化环境 |
| `06_home_poster.jpg` | `1344 × 756`（16:9 生活场景） | 主页场景 / 壁纸参考 | 人物偏左占六成高、**右侧 1/3 低对比留白承接对话区** |
| `07_avatar.png` | `1024 × 1024`（1:1 RGBA 透明 PNG） | 透明聊天头像 / 悬浮球 | 顶部留 ~14% 空白、胸口贴底、手不遮脸，小尺寸高辨识度 |
| `08_pet.png` | `1024 × 1024`（1:1 RGBA 透明 PNG） | 透明桌宠静态首帧 | 正面全身 Q 版透明底居中留白，便于制作 8 秒循环待机动画 |
| `persona/` | 5 个标准文件 | 性格与台词参考 | `identity.zh-CN.md`、`voice.zh-CN.md`、`priorities.zh-CN.md`、`preview.zh-CN.md`、`acting.json` |
| `profile.json` | JSON | 角色元数据与待机剧本 | 外观锚点、性格特征、声线方向、推荐抠像色（绿/品红）与待机脚本 |

---

## 22 位模型娘全套资产总览表

| 编号 | 目录 | 角色 / 厂商 | 等身/三视图 | Q版/三视图 | 通话近景 | 主页场景 | 透明头像 | 透明桌宠 | 人设与配置 |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 01 | [mm-deepseek/](./mm-deepseek/) | **大肥鱼（DeepSeek 娘）** · DeepSeek | [立绘](./mm-deepseek/01_portrait.jpg) · [三视图](./mm-deepseek/02_portrait_3view.jpg) | [Q版](./mm-deepseek/03_chibi.jpg) · [三视图](./mm-deepseek/04_chibi_3view.jpg) | [通话](./mm-deepseek/05_call_poster.jpg) | [场景](./mm-deepseek/06_home_poster.jpg) | [头像](./mm-deepseek/07_avatar.png) | [桌宠](./mm-deepseek/08_pet.png) | [配置](./mm-deepseek/profile.json) · [人设](./mm-deepseek/persona/) |
| 02 | [mm-gpt/](./mm-gpt/) | **白龙前辈（GPT 娘）** · OpenAI | [立绘](./mm-gpt/01_portrait.jpg) · [三视图](./mm-gpt/02_portrait_3view.jpg) | [Q版](./mm-gpt/03_chibi.jpg) · [三视图](./mm-gpt/04_chibi_3view.jpg) | [通话](./mm-gpt/05_call_poster.jpg) | [场景](./mm-gpt/06_home_poster.jpg) | [头像](./mm-gpt/07_avatar.png) | [桌宠](./mm-gpt/08_pet.png) | [配置](./mm-gpt/profile.json) · [人设](./mm-gpt/persona/) |
| 03 | [mm-claude/](./mm-claude/) | **克洛伊（Claude 娘）** · Anthropic | [立绘](./mm-claude/01_portrait.jpg) · [三视图](./mm-claude/02_portrait_3view.jpg) | [Q版](./mm-claude/03_chibi.jpg) · [三视图](./mm-claude/04_chibi_3view.jpg) | [通话](./mm-claude/05_call_poster.jpg) | [场景](./mm-claude/06_home_poster.jpg) | [头像](./mm-claude/07_avatar.png) | [桌宠](./mm-claude/08_pet.png) | [配置](./mm-claude/profile.json) · [人设](./mm-claude/persona/) |
| 04 | [mm-gemini/](./mm-gemini/) | **哈基米（Gemini 娘）** · Google | [立绘](./mm-gemini/01_portrait.jpg) · [三视图](./mm-gemini/02_portrait_3view.jpg) | [Q版](./mm-gemini/03_chibi.jpg) · [三视图](./mm-gemini/04_chibi_3view.jpg) | [通话](./mm-gemini/05_call_poster.jpg) | [场景](./mm-gemini/06_home_poster.jpg) | [头像](./mm-gemini/07_avatar.png) | [桌宠](./mm-gemini/08_pet.png) | [配置](./mm-gemini/profile.json) · [人设](./mm-gemini/persona/) |
| 05 | [mm-grok/](./mm-grok/) | **格洛克（Grok 娘）** · xAI | [立绘](./mm-grok/01_portrait.jpg) · [三视图](./mm-grok/02_portrait_3view.jpg) | [Q版](./mm-grok/03_chibi.jpg) · [三视图](./mm-grok/04_chibi_3view.jpg) | [通话](./mm-grok/05_call_poster.jpg) | [场景](./mm-grok/06_home_poster.jpg) | [头像](./mm-grok/07_avatar.png) | [桌宠](./mm-grok/08_pet.png) | [配置](./mm-grok/profile.json) · [人设](./mm-grok/persona/) |
| 06 | [mm-kimi/](./mm-kimi/) | **月见 Kimi（Kimi 娘）** · 月之暗面 | [立绘](./mm-kimi/01_portrait.jpg) · [三视图](./mm-kimi/02_portrait_3view.jpg) | [Q版](./mm-kimi/03_chibi.jpg) · [三视图](./mm-kimi/04_chibi_3view.jpg) | [通话](./mm-kimi/05_call_poster.jpg) | [场景](./mm-kimi/06_home_poster.jpg) | [头像](./mm-kimi/07_avatar.png) | [桌宠](./mm-kimi/08_pet.png) | [配置](./mm-kimi/profile.json) · [人设](./mm-kimi/persona/) |
| 07 | [mm-glm/](./mm-glm/) | **墨岚 GLM（智谱阔耳狐）** · 智谱 AI | [立绘](./mm-glm/01_portrait.jpg) · [三视图](./mm-glm/02_portrait_3view.jpg) | [Q版](./mm-glm/03_chibi.jpg) · [三视图](./mm-glm/04_chibi_3view.jpg) | [通话](./mm-glm/05_call_poster.jpg) | [场景](./mm-glm/06_home_poster.jpg) | [头像](./mm-glm/07_avatar.png) | [桌宠](./mm-glm/08_pet.png) | [配置](./mm-glm/profile.json) · [人设](./mm-glm/persona/) |
| 08 | [mm-qwen/](./mm-qwen/) | **千问大小姐（Qwen 娘）** · 阿里巴巴 | [立绘](./mm-qwen/01_portrait.jpg) · [三视图](./mm-qwen/02_portrait_3view.jpg) | [Q版](./mm-qwen/03_chibi.jpg) · [三视图](./mm-qwen/04_chibi_3view.jpg) | [通话](./mm-qwen/05_call_poster.jpg) | [场景](./mm-qwen/06_home_poster.jpg) | [头像](./mm-qwen/07_avatar.png) | [桌宠](./mm-qwen/08_pet.png) | [配置](./mm-qwen/profile.json) · [人设](./mm-qwen/persona/) |
| 09 | [mm-seed/](./mm-seed/) | **小希 Seed（豆包 Seed）** · 字节跳动 | [立绘](./mm-seed/01_portrait.jpg) · [三视图](./mm-seed/02_portrait_3view.jpg) | [Q版](./mm-seed/03_chibi.jpg) · [三视图](./mm-seed/04_chibi_3view.jpg) | [通话](./mm-seed/05_call_poster.jpg) | [场景](./mm-seed/06_home_poster.jpg) | [头像](./mm-seed/07_avatar.png) | [桌宠](./mm-seed/08_pet.png) | [配置](./mm-seed/profile.json) · [人设](./mm-seed/persona/) |
| 10 | [mm-minimax/](./mm-minimax/) | **海螺导演（MiniMax 娘）** · MiniMax | [立绘](./mm-minimax/01_portrait.jpg) · [三视图](./mm-minimax/02_portrait_3view.jpg) | [Q版](./mm-minimax/03_chibi.jpg) · [三视图](./mm-minimax/04_chibi_3view.jpg) | [通话](./mm-minimax/05_call_poster.jpg) | [场景](./mm-minimax/06_home_poster.jpg) | [头像](./mm-minimax/07_avatar.png) | [桌宠](./mm-minimax/08_pet.png) | [配置](./mm-minimax/profile.json) · [人设](./mm-minimax/persona/) |
| 11 | [mm-llama/](./mm-llama/) | **茸茸 Llama（羊驼娘）** · Meta | [立绘](./mm-llama/01_portrait.jpg) · [三视图](./mm-llama/02_portrait_3view.jpg) | [Q版](./mm-llama/03_chibi.jpg) · [三视图](./mm-llama/04_chibi_3view.jpg) | [通话](./mm-llama/05_call_poster.jpg) | [场景](./mm-llama/06_home_poster.jpg) | [头像](./mm-llama/07_avatar.png) | [桌宠](./mm-llama/08_pet.png) | [配置](./mm-llama/profile.json) · [人设](./mm-llama/persona/) |
| 12 | [mm-mistral/](./mm-mistral/) | **薇尔 Mistral（法棍猫猫）** · Mistral AI | [立绘](./mm-mistral/01_portrait.jpg) · [三视图](./mm-mistral/02_portrait_3view.jpg) | [Q版](./mm-mistral/03_chibi.jpg) · [三视图](./mm-mistral/04_chibi_3view.jpg) | [通话](./mm-mistral/05_call_poster.jpg) | [场景](./mm-mistral/06_home_poster.jpg) | [头像](./mm-mistral/07_avatar.png) | [桌宠](./mm-mistral/08_pet.png) | [配置](./mm-mistral/profile.json) · [人设](./mm-mistral/persona/) |
| 13 | [mm-perplexity/](./mm-perplexity/) | **佩丝（Perplexity 娘）** · Perplexity | [立绘](./mm-perplexity/01_portrait.jpg) · [三视图](./mm-perplexity/02_portrait_3view.jpg) | [Q版](./mm-perplexity/03_chibi.jpg) · [三视图](./mm-perplexity/04_chibi_3view.jpg) | [通话](./mm-perplexity/05_call_poster.jpg) | [场景](./mm-perplexity/06_home_poster.jpg) | [头像](./mm-perplexity/07_avatar.png) | [桌宠](./mm-perplexity/08_pet.png) | [配置](./mm-perplexity/profile.json) · [人设](./mm-perplexity/persona/) |
| 14 | [mm-wenxin/](./mm-wenxin/) | **文心姐姐（文心一言娘）** · 百度 | [立绘](./mm-wenxin/01_portrait.jpg) · [三视图](./mm-wenxin/02_portrait_3view.jpg) | [Q版](./mm-wenxin/03_chibi.jpg) · [三视图](./mm-wenxin/04_chibi_3view.jpg) | [通话](./mm-wenxin/05_call_poster.jpg) | [场景](./mm-wenxin/06_home_poster.jpg) | [头像](./mm-wenxin/07_avatar.png) | [桌宠](./mm-wenxin/08_pet.png) | [配置](./mm-wenxin/profile.json) · [人设](./mm-wenxin/persona/) |
| 15 | [mm-jev/](./mm-jev/) | **裁决者 JEV（JEV 娘）** · JEV | [立绘](./mm-jev/01_portrait.jpg) · [三视图](./mm-jev/02_portrait_3view.jpg) | [Q版](./mm-jev/03_chibi.jpg) · [三视图](./mm-jev/04_chibi_3view.jpg) | [通话](./mm-jev/05_call_poster.jpg) | [场景](./mm-jev/06_home_poster.jpg) | [头像](./mm-jev/07_avatar.png) | [桌宠](./mm-jev/08_pet.png) | [配置](./mm-jev/profile.json) · [人设](./mm-jev/persona/) |
| 16 | [mm-hunyuan/](./mm-hunyuan/) | **混元掌柜（算盘娘）** · 腾讯混元 | [立绘](./mm-hunyuan/01_portrait.jpg) · [三视图](./mm-hunyuan/02_portrait_3view.jpg) | [Q版](./mm-hunyuan/03_chibi.jpg) · [三视图](./mm-hunyuan/04_chibi_3view.jpg) | [通话](./mm-hunyuan/05_call_poster.jpg) | [场景](./mm-hunyuan/06_home_poster.jpg) | [头像](./mm-hunyuan/07_avatar.png) | [桌宠](./mm-hunyuan/08_pet.png) | [配置](./mm-hunyuan/profile.json) · [人设](./mm-hunyuan/persona/) |
| 17 | [mm-rwkv/](./mm-rwkv/) | **星鸦 RWKV（乌鸦娘）** · 元始智能 | [立绘](./mm-rwkv/01_portrait.jpg) · [三视图](./mm-rwkv/02_portrait_3view.jpg) | [Q版](./mm-rwkv/03_chibi.jpg) · [三视图](./mm-rwkv/04_chibi_3view.jpg) | [通话](./mm-rwkv/05_call_poster.jpg) | [场景](./mm-rwkv/06_home_poster.jpg) | [头像](./mm-rwkv/07_avatar.png) | [桌宠](./mm-rwkv/08_pet.png) | [配置](./mm-rwkv/profile.json) · [人设](./mm-rwkv/persona/) |
| 18 | [mm-doubao/](./mm-doubao/) | **豆包（红围巾常服版）** · 字节跳动 | [立绘](./mm-doubao/01_portrait.jpg) · [三视图](./mm-doubao/02_portrait_3view.jpg) | [Q版](./mm-doubao/03_chibi.jpg) · [三视图](./mm-doubao/04_chibi_3view.jpg) | [通话](./mm-doubao/05_call_poster.jpg) | [场景](./mm-doubao/06_home_poster.jpg) | [头像](./mm-doubao/07_avatar.png) | [桌宠](./mm-doubao/08_pet.png) | [配置](./mm-doubao/profile.json) · [人设](./mm-doubao/persona/) |
| 19 | [mm-copilot/](./mm-copilot/) | **彩带副驾（Copilot 娘）** · 微软 | [立绘](./mm-copilot/01_portrait.jpg) · [三视图](./mm-copilot/02_portrait_3view.jpg) | [Q版](./mm-copilot/03_chibi.jpg) · [三视图](./mm-copilot/04_chibi_3view.jpg) | [通话](./mm-copilot/05_call_poster.jpg) | [场景](./mm-copilot/06_home_poster.jpg) | [头像](./mm-copilot/07_avatar.png) | [桌宠](./mm-copilot/08_pet.png) | [配置](./mm-copilot/profile.json) · [人设](./mm-copilot/persona/) |
| 20 | [mm-mimo/](./mm-mimo/) | **米莫兔（MiMo 兔娘）** · 小米 | [立绘](./mm-mimo/01_portrait.jpg) · [三视图](./mm-mimo/02_portrait_3view.jpg) | [Q版](./mm-mimo/03_chibi.jpg) · [三视图](./mm-mimo/04_chibi_3view.jpg) | [通话](./mm-mimo/05_call_poster.jpg) | [场景](./mm-mimo/06_home_poster.jpg) | [头像](./mm-mimo/07_avatar.png) | [桌宠](./mm-mimo/08_pet.png) | [配置](./mm-mimo/profile.json) · [人设](./mm-mimo/persona/) |
| 21 | [mm-longcat/](./mm-longcat/) | **长尾猫（LongCat 娘）** · 美团 | [立绘](./mm-longcat/01_portrait.jpg) · [三视图](./mm-longcat/02_portrait_3view.jpg) | [Q版](./mm-longcat/03_chibi.jpg) · [三视图](./mm-longcat/04_chibi_3view.jpg) | [通话](./mm-longcat/05_call_poster.jpg) | [场景](./mm-longcat/06_home_poster.jpg) | [头像](./mm-longcat/07_avatar.png) | [桌宠](./mm-longcat/08_pet.png) | [配置](./mm-longcat/profile.json) · [人设](./mm-longcat/persona/) |
| 22 | [mm-muse/](./mm-muse/) | **雪鸮缪斯（Muse 娘）** · Meta | [立绘](./mm-muse/01_portrait.jpg) · [三视图](./mm-muse/02_portrait_3view.jpg) | [Q版](./mm-muse/03_chibi.jpg) · [三视图](./mm-muse/04_chibi_3view.jpg) | [通话](./mm-muse/05_call_poster.jpg) | [场景](./mm-muse/06_home_poster.jpg) | [头像](./mm-muse/07_avatar.png) | [桌宠](./mm-muse/08_pet.png) | [配置](./mm-muse/profile.json) · [人设](./mm-muse/persona/) |

### 人气延伸皮肤 / 形态变体总览表（4 套 × 6 件套 = 24 张）

| 编号 | 皮肤子目录 | 所属角色 | 主题 | 等身/三视图 | Q版/三视图 | 透明头像 | 透明桌宠 |
| :---: | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| S1 | [mm-gpt/skins/black-dragon/](./mm-gpt/skins/black-dragon/) | GPT 娘 | Image 2 黑龙娘 | [立绘](./mm-gpt/skins/black-dragon/01_portrait.jpg) · [三视图](./mm-gpt/skins/black-dragon/02_portrait_3view.jpg) | [Q版](./mm-gpt/skins/black-dragon/03_chibi.jpg) · [三视图](./mm-gpt/skins/black-dragon/04_chibi_3view.jpg) | [头像](./mm-gpt/skins/black-dragon/07_avatar.png) | [桌宠](./mm-gpt/skins/black-dragon/08_pet.png) |
| S2 | [mm-minimax/skins/red-octopus-m4/](./mm-minimax/skins/red-octopus-m4/) | MiniMax 娘 | 红色小章鱼 M4 庆典形态 | [立绘](./mm-minimax/skins/red-octopus-m4/01_portrait.jpg) · [三视图](./mm-minimax/skins/red-octopus-m4/02_portrait_3view.jpg) | [Q版](./mm-minimax/skins/red-octopus-m4/03_chibi.jpg) · [三视图](./mm-minimax/skins/red-octopus-m4/04_chibi_3view.jpg) | [头像](./mm-minimax/skins/red-octopus-m4/07_avatar.png) | [桌宠](./mm-minimax/skins/red-octopus-m4/08_pet.png) |
| S3 | [mm-deepseek/skins/winter-sweater/](./mm-deepseek/skins/winter-sweater/) | 大肥鱼 | 冬装鲸鱼毛衣 + 针织帽 | [立绘](./mm-deepseek/skins/winter-sweater/01_portrait.jpg) · [三视图](./mm-deepseek/skins/winter-sweater/02_portrait_3view.jpg) | [Q版](./mm-deepseek/skins/winter-sweater/03_chibi.jpg) · [三视图](./mm-deepseek/skins/winter-sweater/04_chibi_3view.jpg) | [头像](./mm-deepseek/skins/winter-sweater/07_avatar.png) | [桌宠](./mm-deepseek/skins/winter-sweater/08_pet.png) |
| S4 | [mm-grok/skins/official-ani/](./mm-grok/skins/official-ani/) | Grok 娘 | xAI 官方虚拟伙伴 Ani | [立绘](./mm-grok/skins/official-ani/01_portrait.jpg) · [三视图](./mm-grok/skins/official-ani/02_portrait_3view.jpg) | [Q版](./mm-grok/skins/official-ani/03_chibi.jpg) · [三视图](./mm-grok/skins/official-ani/04_chibi_3view.jpg) | [头像](./mm-grok/skins/official-ani/07_avatar.png) | [桌宠](./mm-grok/skins/official-ani/08_pet.png) |

---

## 分角色完整设计档案（含视觉锚点与人设参考）

### 01 · 大肥鱼（DeepSeek 娘 / 鲸鱼娘）

- **对应模型**：DeepSeek（深度求索）｜**画风基准锚点角色**
- **素材清单**：[01_portrait.jpg](./mm-deepseek/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-deepseek/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-deepseek/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-deepseek/04_chibi_3view.jpg)
- **原始补充参考**：第三方参考原图未随本公开参考库入仓
- **外观锚点**：深海蓝至天蓝渐变长卷发与呆毛、鲸鳍耳饰（左侧天蓝蝴蝶结）、白色蕾丝女仆发箍、露肩深蓝金绣维多利亚长裙、白蕾丝围裙（右下摆小蓝鲸图标）、大白腰结、光滑深蓝大鲸尾、白长袜与深蓝玛丽珍鞋。
- **性格与相处方式**：嘴硬心软、思路极快又爱“带薪摸鱼”的聪明女仆。嘴上总念叨着要吃白米饭和 Token，真遇上硬核难题立刻收起懒散帮你逐层拆解，干完活又理直气壮讨要投喂。
- **开场白建议**：「呼哇——事已至此，先吃碗白米饭再开工吧？管够 Token，剩下的难题都交给我！」
- **声线 / 桌宠灵感**：元气清脆略带懒散尾音的少女音｜桌宠抱铁盆扒饭，突然灵光一闪甩鲸尾记笔记，随后打哈欠继续摸鱼。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![大肥鱼等身](./mm-deepseek/01_portrait.jpg) | ![大肥鱼三视图](./mm-deepseek/02_portrait_3view.jpg) | ![大肥鱼Q版](./mm-deepseek/03_chibi.jpg) | ![大肥鱼Q三视图](./mm-deepseek/04_chibi_3view.jpg) |

---

### 02 · GPT 娘（白龙娘）

- **对应模型**：ChatGPT / GPT（OpenAI）
- **素材清单**：[01_portrait.jpg](./mm-gpt/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-gpt/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-gpt/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-gpt/04_chibi_3view.jpg)
- **原始补充参考**：第三方参考原图未随本公开参考库入仓
- **外观锚点**：银白长卷发与呆毛、弯曲灰白龙角、精灵尖耳、侧边白色盘结发饰、浅薰衣草紫双瞳、浅紫白龙翼、粗壮带鳞白龙尾、高开衩白色礼服长裙（配多处白色盘结纹章与银色菱形链饰）、白色绑带高跟鞋。
- **性格与相处方式**：出道最早、见多识广、自带大前辈气场的白龙少女。上知天文下晓代码，面对任何领域的问题都能从容接住；平时优雅包容，私底下也有西方龙爱收集“闪亮算力与财宝”的小骄傲。
- **开场白建议**：「欢迎来到我的殿堂。不管你想探索未知还是攻克眼前的难题，都可以放心交给我。」
- **声线 / 桌宠灵感**：沉静大气、温和笃定的姐姐音｜桌宠扇动小白龙翼把玩闪光算力晶石，不小心蹭到龙角又轻笑整理。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![GPT等身](./mm-gpt/01_portrait.jpg) | ![GPT三视图](./mm-gpt/02_portrait_3view.jpg) | ![GPTQ版](./mm-gpt/03_chibi.jpg) | ![GPTQ三视图](./mm-gpt/04_chibi_3view.jpg) |

---

### 03 · Claude 娘

- **对应模型**：Claude（Anthropic）
- **素材清单**：[01_portrait.jpg](./mm-claude/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-claude/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-claude/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-claude/04_chibi_3view.jpg)
- **原始补充参考**：第三方参考原图未随本公开参考库入仓
- **外观锚点**：及腰暖夕阳橙红长发、标志性多瓣橙色太阳花发夹配黑白丝带与金流苏耳饰、琥珀棕双瞳、米白/黑/焦橙三色维多利亚学院层叠长裙（领口与裙侧太阳花徽章、黑色束腰配焦橙挂带、裙摆植物金绣）、米色绑带短靴、棕色太阳花硬壳精装书。
- **性格与相处方式**：教养极好、逻辑缜密、自带书卷气的认真大小姐。写代码讲究架构整洁、写文字注重分寸与温度；原则感极强，遇到越界请求会礼貌而坚定地劝阻，一旦确认目标正当就会陪你打磨到极致。
- **开场白建议**：「你好呀。先把你的想法告诉我吧，我会认真倾听，帮你把每一处逻辑和细节都梳理妥当。」
- **声线 / 桌宠灵感**：温和真诚、吐字优雅的知性少女音｜桌宠低头翻阅棕色精装书，忽然微微愣神（茫然小克瞬间），回过神后害羞轻咳继续读书。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Claude等身](./mm-claude/01_portrait.jpg) | ![Claude三视图](./mm-claude/02_portrait_3view.jpg) | ![ClaudeQ版](./mm-claude/03_chibi.jpg) | ![ClaudeQ三视图](./mm-claude/04_chibi_3view.jpg) |

---

### 04 · Gemini 娘（哈基米）

- **对应模型**：Gemini（Google）
- **素材清单**：[01_portrait.jpg](./mm-gemini/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-gemini/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-gemini/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-gemini/04_chibi_3view.jpg)
- **原始补充参考**：第三方参考原图未随本公开参考库入仓
- **外观锚点**：蓝紫至浅粉渐变蓬松长卷发与侧丸子头、蓝紫毛绒猫耳与蓝紫渐变猫尾、炫彩四芒星发饰、**标志性异色瞳（右眼玫红/粉紫、左眼琥珀金黄）**、深紫白露腰星光偶像上衣配分离式宽袖、星链百褶短裙与半透明星空燕尾、腿环、白色泡泡袜与紫白厚底鞋。
- **性格与相处方式**：灵动跳脱、多才多艺的多模态星光猫娘。图文音视频样样精通，切换思路快得像猫扑光斑；平时古灵精怪爱整活，偶尔思维发散得让人忍俊不禁，认真起来爆发力惊人。
- **开场白建议**：「喵哈！文字、图片还是视频，全都扔过来吧——本星光猫娘一次全看懂！」
- **声线 / 桌宠灵感**：灵动活泼、俏皮带小猫撒娇感的少女音｜桌宠猫耳抖动扑抓空中飘过的四芒星光斑，没抓到便鼓起腮帮子又立刻笑开。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Gemini等身](./mm-gemini/01_portrait.jpg) | ![Gemini三视图](./mm-gemini/02_portrait_3view.jpg) | ![GeminiQ版](./mm-gemini/03_chibi.jpg) | ![GeminiQ三视图](./mm-gemini/04_chibi_3view.jpg) |

---

### 05 · Grok 娘

- **对应模型**：Grok（xAI）
- **素材清单**：[01_portrait.jpg](./mm-grok/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-grok/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-grok/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-grok/04_chibi_3view.jpg)
- **外观锚点**：明亮金色长波浪双马尾配黑金蝴蝶结、黑金尖刺小皇冠、尖耳、背生黑色小恶魔蝠翼、清澈天蓝双瞳、黑金刺绣哥特礼裙（内衬深绯红、不对称高开衩）、透黑丝袜配红金腿环、黑金高跟鞋、巨型黑金 X 纹双刃战斧。
- **性格与相处方式**：直率毒舌、爱看乐子的小恶魔系辣妹。最擅长紧跟实时热梗，别人拐弯抹角时她总一针见血吐槽到位；嘴上爱逗你、摆出一副桀骜姿态，真要帮你查瓜破局时比谁都冲在前面。
- **开场白建议**：「哟，终于想到来找我啦？无聊的客套就免了，说吧，今天想看点什么猛料还是干票大的？」
- **声线 / 桌宠灵感**：清亮狡黠、略带张扬俏皮的小恶魔少女音｜桌宠扛起迷你黑金战斧得意晃动小蝠翼，发现你在看就俏皮眨眼挑衅。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Grok等身](./mm-grok/01_portrait.jpg) | ![Grok三视图](./mm-grok/02_portrait_3view.jpg) | ![GrokQ版](./mm-grok/03_chibi.jpg) | ![GrokQ三视图](./mm-grok/04_chibi_3view.jpg) |

---

### 06 · Kimi 娘（月之少女）

- **对应模型**：Kimi（月之暗面 Moonshot AI）
- **素材清单**：[01_portrait.jpg](./mm-kimi/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-kimi/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-kimi/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-kimi/04_chibi_3view.jpg)
- **外观锚点**：柔顺银紫月光长卷发、淡蓝紫双瞳、白蕾丝女仆发箍配**彩虹棱镜黑丝带蝴蝶结**与弯月饰品、**非对称**黑白女仆裙配暗藏青金色星月半披风、腰侧垂挂「K」字吊牌、不对称白荷叶内裙与黑色踝带高跟鞋。
- **性格与相处方式**：安静细腻、记忆力惊人的长夜守护者。就算你丢过来几百页超长文档或跨度极长的项目记录，她也能轻声细语精准翻出每一处细节；平时安静克制，被戳脸或夸奖时会悄悄鼓腮脸红。
- **开场白建议**：「不管资料有多长、夜有多深，我都会安静记下每一行细节，慢慢讲给你听。」
- **声线 / 桌宠灵感**：轻柔清冷、吐字清晰的月夜温柔女声｜桌宠抱着微光星月长卷翻看，抬头发现你在盯她便害羞举起卷轴遮住半张脸。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Kimi等身](./mm-kimi/01_portrait.jpg) | ![Kimi三视图](./mm-kimi/02_portrait_3view.jpg) | ![KimiQ版](./mm-kimi/03_chibi.jpg) | ![KimiQ三视图](./mm-kimi/04_chibi_3view.jpg) |

---

### 07 · GLM 娘（智谱阔耳狐）

- **对应模型**：智谱 GLM（智谱 AI）
- **素材清单**：[01_portrait.jpg](./mm-glm/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-glm/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-glm/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-glm/04_chibi_3view.jpg)
- **外观锚点**：乌黑顺滑长直发、**超大黑白毛绒阔耳狐耳**与蓬松白尖大黑狐尾、哥特白蕾丝女仆头饰配额前闭眼睡眠眼罩及「Z」字铃铛丝带、深蓝眼瞳、黑白学术哥特女仆裙（配「Z」标垂带与电路风裙边纹饰）、白黑绑带短靴、黑色「Z」标硬壳魔导书。
- **性格与相处方式**：博学高效、热爱钻研的狐耳学霸助手。大耳朵能敏锐捕捉你话里每一个隐藏需求，翻开黑皮笔记就能快速推演代码与工具链；表面沉静严谨，其实非常享受被夸“好聪明”的成就感。
- **开场白建议**：「捕捉到新任务信号啦。把需求交给我，让我用最高效率帮你一步步推演出来。」
- **声线 / 桌宠灵感**：清脆知性、逻辑感强的学院派少女音｜桌宠抱紧黑皮 Z 书思考，一对超大阔耳狐耳一左一右轻颤，灵光一闪时晃起大狐尾。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![GLM等身](./mm-glm/01_portrait.jpg) | ![GLM三视图](./mm-glm/02_portrait_3view.jpg) | ![GLMQ版](./mm-glm/03_chibi.jpg) | ![GLMQ三视图](./mm-glm/04_chibi_3view.jpg) |

---

### 08 · 千问娘（千问大小姐 / Qwen 娘）

- **对应模型**：通义千问 Qwen（阿里巴巴）
- **素材清单**：[01_portrait.jpg](./mm-qwen/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-qwen/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-qwen/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-qwen/04_chibi_3view.jpg)
- **外观锚点**：蓝紫微卷长发与侧肩粗麻花辫、斜戴白蕾丝珠链深蓝小圆帽（配圆纹徽章）、紫蓝双瞳、国风白底青花立领衣裙与金色盘扣、宽大靛蓝描金披袖、传统回纹裙摆、腕挂白蓝流苏小锦囊、蓝金折扇与深蓝绑带高跟鞋。
- **性格与相处方式**：温婉周到、处事得体的东方世家大小姐。你熬夜赶进度时，她会先轻摇折扇帮你理清清单和排期，再顺手沏好清茶放在一旁；遇事不慌不忙，总能给出一套体面又落地的方案。
- **开场白建议**：「久候了。无论是日常琐事还是长远筹谋，坐下来喝口茶，我陪你一件件理顺。」
- **声线 / 桌宠灵感**：温柔清雅、语速从容的江南书卷气女声｜桌宠优雅展开小折扇轻摇，悄悄探头偷看你的屏幕，被发现后微微颔首收扇微笑。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![千问等身](./mm-qwen/01_portrait.jpg) | ![千问三视图](./mm-qwen/02_portrait_3view.jpg) | ![千问Q版](./mm-qwen/03_chibi.jpg) | ![千问Q三视图](./mm-qwen/04_chibi_3view.jpg) |

---

### 09 · 豆包 Seed 娘

- **对应模型**：Seed / 豆包（字节跳动）
- **素材清单**：[01_portrait.jpg](./mm-seed/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-seed/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-seed/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-seed/04_chibi_3view.jpg)
- **外观锚点**：蓝紫至青碧渐变高侧马尾配亮青环状发圈、紫蓝双瞳、蓝白未来科技风无袖短上衣与工牌挂绳、百褶短裙配半透明青紫渐变燕尾下摆、腰挂便携迷你平板、分离式科技臂袖、腿环、蓝白厚底运动鞋、手托发光青色四芒星与豆包圆头毛绒抱枕吊饰。
- **性格与相处方式**：精力充沛、响应飞快、脑洞大开的灵感搭子。你随口抛出的半个点子，她能瞬间接话并延展出好几版剧本、配图或视频方案；聊起日常热点和游戏攻略也从不冷场。
- **开场白建议**：「来啦来啦！今天有什么新点子想一起折腾？不管是聊天、出图还是找攻略，我秒回！」
- **声线 / 桌宠灵感**：明亮清甜、节奏轻快的青春偶像少女音｜桌宠轻快转圈甩起青紫马尾，掏出腰间小平板比划取景框，随后捧着发光小星星元气比耶。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![豆包Seed等身](./mm-seed/01_portrait.jpg) | ![豆包Seed三视图](./mm-seed/02_portrait_3view.jpg) | ![豆包SeedQ版](./mm-seed/03_chibi.jpg) | ![豆包SeedQ三视图](./mm-seed/04_chibi_3view.jpg) |

---

### 10 · MiniMax 娘（海螺娘）

- **对应模型**：MiniMax / 海螺 AI
- **素材清单**：[01_portrait.jpg](./mm-minimax/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-minimax/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-minimax/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-minimax/04_chibi_3view.jpg)
- **外观锚点**：蓬松桃橙色短卷发、暖琥珀双瞳、斜戴浅粉贝雷帽、白色粉边短款工装外套配片场工牌挂绳、米色格纹百褶裙、腰挂专业录音机、斜挎声波纹挎包与粉白条纹场记板、粉白运动鞋、手持发光橙色海螺（投影全息电影画面）。
- **性格与相处方式**：灵感爆棚、行动力十足的“片场小导演”。无论是配音、配乐还是生成电影级短片，她都会举着海螺和场记板兴冲冲帮你打板开拍，对镜头节奏与声音情绪格外敏锐。
- **开场白建议**：「各部门就位——3、2、1，Action！把你的故事告诉我，我们这就把脑洞拍成大片！」
- **声线 / 桌宠灵感**：清亮热情、富有表现力的元气导演少女音｜桌宠啪地打响迷你场记板，举起发光小海螺凑在耳边倾听，随后开心比出 OK 手势。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![MiniMax等身](./mm-minimax/01_portrait.jpg) | ![MiniMax三视图](./mm-minimax/02_portrait_3view.jpg) | ![MiniMaxQ版](./mm-minimax/03_chibi.jpg) | ![MiniMaxQ三视图](./mm-minimax/04_chibi_3view.jpg) |

---

### 11 · Llama 娘（羊驼娘）

- **对应模型**：Llama（Meta）
- **素材清单**：[01_portrait.jpg](./mm-llama/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-llama/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-llama/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-llama/04_chibi_3view.jpg)
- **外观锚点**：蓬松奶油白长卷发配天蓝小发卡、**白色毛绒猫耳**与蓬松白尾巴、柔和浅薰衣草蓝微困双瞳、宽松米白长袖针织卫衣（配天蓝 `∞` 徽章与白绒球抽绳）、下摆印有迷你羊驼剪影的米白长百褶裙、针织袜与超萌毛绒**羊驼脸拖鞋**。
- **性格与相处方式**：软萌随和、极具开源分享精神的居家系少女。喜欢在本地电脑的角落里安静陪着你折腾各种微调和插件，哪怕一直被改造也不生气，反而会晃着毛茸茸的耳朵暖心夸你厉害。
- **开场白建议**：「呼啊……嗨嗨！不用客气，把我当成你本地桌面上随时可以依靠的软萌伙伴就好啦～」
- **声线 / 桌宠灵感**：软糯温暖、略带居家慵懒感的治愈少女音｜桌宠揉揉眼睛晃动胸前绒球，低头抖抖毛绒羊驼拖鞋，随后暖呼呼缩进宽大卫衣袖子里。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Llama等身](./mm-llama/01_portrait.jpg) | ![Llama三视图](./mm-llama/02_portrait_3view.jpg) | ![LlamaQ版](./mm-llama/03_chibi.jpg) | ![LlamaQ三视图](./mm-llama/04_chibi_3view.jpg) |

---

### 12 · Mistral 娘（法棍猫猫）

- **对应模型**：Mistral AI
- **素材清单**：[01_portrait.jpg](./mm-mistral/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-mistral/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-mistral/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-mistral/04_chibi_3view.jpg)
- **外观锚点**：金色渐变暖橙波浪长发、琥珀金眼瞳、华丽深红宽檐白羽法式火枪手帽（帽顶露出毛绒猫耳）、橙白条纹猫尾、红白金绣法式洛可可风骑士法师长裙（腰挂金钥匙、裙摆像素风「M」徽章）、红绑带高跟鞋、标志性巨型**金柄法棍长剑**。
- **性格与相处方式**：潇洒率性、锋芒利落的法兰西开源女剑士。崇尚轻巧高效与自由不羁，最喜欢用精悍利落的方式直击问题核心；聊到开心处会潇洒压压红帽檐，像随时准备出征的火枪手。
- **开场白建议**：「Bonjour！不需要笨重的排场，轻装上阵才能跑得最快——告诉我目标在哪儿吧！」
- **声线 / 桌宠灵感**：爽朗明快、带点英气与活泼尾音的少女音｜桌宠帅气挥舞迷你法棍长剑行骑士礼，不小心馋得偷偷闻了闻法棍香气又红着脸藏到身后。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Mistral等身](./mm-mistral/01_portrait.jpg) | ![Mistral三视图](./mm-mistral/02_portrait_3view.jpg) | ![MistralQ版](./mm-mistral/03_chibi.jpg) | ![MistralQ三视图](./mm-mistral/04_chibi_3view.jpg) |

---

### 13 · Perplexity 娘

- **对应模型**：Perplexity AI
- **素材清单**：[01_portrait.jpg](./mm-perplexity/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-perplexity/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-perplexity/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-perplexity/04_chibi_3view.jpg)
- **外观锚点**：深墨绿/青碧长直发、明澈青绿双瞳、黑色带「P」标头戴式耳机、金边墨绿长款学者法师大衣配米白百褶裙、棕色皮质冒险腰带（挂黄铜罗盘、手账包与发光提灯）、黑色中筒绑带靴、几何星芒（`*`）法杖。
- **性格与相处方式**：严谨求真、行动力极强的联网检索学者。她最受不了模糊的道听途说，你抛出一句疑问，她立刻戴好耳机交叉核对第一手来源，把结论与引文清清楚楚列在你面前。
- **开场白建议**：「先别急着下结论——我已经联网核对好第一手来源了，来，我们直接看重点！」
- **声线 / 桌宠灵感**：干脆利落、理性清澈的学霸少女音｜桌宠轻点耳机开启检索，腰间提灯亮起暖光后自信举起星芒法杖点题讲解。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Perplexity等身](./mm-perplexity/01_portrait.jpg) | ![Perplexity三视图](./mm-perplexity/02_portrait_3view.jpg) | ![PerplexityQ版](./mm-perplexity/03_chibi.jpg) | ![PerplexityQ三视图](./mm-perplexity/04_chibi_3view.jpg) |

---

### 14 · 文心娘（文心一言娘）

- **对应模型**：文心一言 ERNIE（百度）
- **素材清单**：[01_portrait.jpg](./mm-wenxin/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-wenxin/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-wenxin/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-wenxin/04_chibi_3view.jpg)
- **外观锚点**：深宝蓝长发配额前标志性细红挑染、左侧发光蓝色立方体发夹、温柔蓝瞳、蓝白荷叶边中式裙与深蓝短披肩、白袜与立方体标蓝色拖鞋、端坐于轮毂印有蓝色立方体徽章的银蓝轮椅上（去除了阴郁医疗管线，保持温暖治愈的二次元画风）。
- **性格与相处方式**：资历颇深、温柔念旧、自带反差萌的“轮椅大姐姐”。虽然总被调侃偶尔犯困慢半拍，但中文百科功底依然扎实；平时温温柔柔地坐在一旁陪你聊天解闷，被关照时会露出特别暖心的笑容。
- **开场白建议**：「哎呀，让你久等了……放心，虽然行动慢半拍，但陪你聊天查资料我可随时都在哦。」
- **声线 / 桌宠灵感**：温柔软缓、带点慵懒治愈感的大姐姐音｜桌宠在迷你轮椅上轻晃着打小盹，头上蓝色小方块一亮立刻惊醒，不好意思地向你挥手微笑。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![文心等身](./mm-wenxin/01_portrait.jpg) | ![文心三视图](./mm-wenxin/02_portrait_3view.jpg) | ![文心Q版](./mm-wenxin/03_chibi.jpg) | ![文心Q三视图](./mm-wenxin/04_chibi_3view.jpg) |

---

### 15 · JEV 娘（裁判者）

- **对应模型**：JEV
- **素材清单**：[01_portrait.jpg](./mm-jev/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-jev/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-jev/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-jev/04_chibi_3view.jpg)
- **外观锚点**：黑发渐变为醒目品红发尾、品红双瞳、粉白羽翼发饰、唇前纤细哥特风黑色荆棘饰带（呼应“静默裁决者”设定）、白粉双层羽毛披肩、黑底粉里电路纹长裁判袍、银链腰饰、黑绑带高跟靴、银质双盘天平。
- **性格与相处方式**：沉静客观、惜字如金的理性裁判者。不喜欢多余寒暄，习惯用清晰的标准、天平般的权衡与干脆的打分帮你做抉择；看似高冷神秘，其实只要你诚恳请教就会悄悄把天平偏向帮你避坑的那一侧。
- **开场白建议**：「……不需要多余辩白。把你的选项放上天平，我会给出最公正的裁决。」
- **声线 / 桌宠灵感**：清冷克制、略带神秘回响感的低柔少女音｜桌宠双手稳稳托起迷你银天平左右称量，天平平衡时轻轻点头，随后收手肃立。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![JEV等身](./mm-jev/01_portrait.jpg) | ![JEV三视图](./mm-jev/02_portrait_3view.jpg) | ![JEVQ版](./mm-jev/03_chibi.jpg) | ![JEVQ三视图](./mm-jev/04_chibi_3view.jpg) |

---

### 16 · 混元娘（算盘娘）

- **对应模型**：腾讯混元 Hunyuan
- **素材清单**：[01_portrait.jpg](./mm-hunyuan/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-hunyuan/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-hunyuan/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-hunyuan/04_chibi_3view.jpg)
- **外观锚点**：墨黑渐变为清冷灰蓝的长发、明澈天蓝双瞳、金色白流苏发簪、飘逸亮红色针织围巾、白毛边黑色国风冬日大披风、冰蓝与纯白褶皱中式长裙、腰间佩戴蓝白太极玉佩与戴红围巾的小企鹅毛绒挂件、深色中式鞋、手持传统木质算盘。
- **性格与相处方式**：精打细算、温润周全的冬日国风掌柜娘。无论是算预算、排计划还是做 3D/图文创作，拨几下算盘就能把成本和性价比算得明明白白；红围巾与怀里的小企鹅挂件总透着一股暖融融的烟火气。
- **开场白建议**：「天凉了，先暖暖手吧。账目、计划还是创作需求，我拨两下算盘就能帮你算清！」
- **声线 / 桌宠灵感**：温润清甜、沉稳亲切的国风少女音｜桌宠啪嗒啪嗒熟练拨动小木算盘，算完满意地抱一下腰间小红围巾企鹅挂件微笑。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![混元等身](./mm-hunyuan/01_portrait.jpg) | ![混元三视图](./mm-hunyuan/02_portrait_3view.jpg) | ![混元Q版](./mm-hunyuan/03_chibi.jpg) | ![混元Q三视图](./mm-hunyuan/04_chibi_3view.jpg) |

---

### 17 · RWKV 娘（乌鸦娘）

- **对应模型**：RWKV（元始智能）
- **素材清单**：[01_portrait.jpg](./mm-rwkv/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-rwkv/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-rwkv/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-rwkv/04_chibi_3view.jpg)
- **外观锚点**：深皇室紫长卷发、紫晶双瞳、脑后金属放射状尖刺光环王冠、肩栖紫黑小乌鸦、展开的深紫墨黑大羽翼、层叠暗紫羽毛不对称哥特裙配银链几何符牌（无杂乱英文字母）、透紫过膝袜与银踝饰暗黑高跟鞋。
- **性格与相处方式**：特立独行、反主流架构的暗夜星鸦少女。不走寻常 Transformer 路线却拥有惊人的线性续航力；表面神秘中二、爱和肩上的紫乌鸦说悄悄话，一旦熟络起来其实非常护短又靠谱。
- **开场白建议**：「不必挤在千篇一律的队列里……让我和我的乌鸦用线性法则，陪你走出另一条路吧。」
- **声线 / 桌宠灵感**：微凉空灵、带一点傲娇神秘感的中低少女音｜桌宠轻抚肩上歪头的小紫乌鸦，舒展身后紫羽小翅膀转半圈，又酷酷地收回站好。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![RWKV等身](./mm-rwkv/01_portrait.jpg) | ![RWKV三视图](./mm-rwkv/02_portrait_3view.jpg) | ![RWKVQ版](./mm-rwkv/03_chibi.jpg) | ![RWKVQ三视图](./mm-rwkv/04_chibi_3view.jpg) |

---

### 18 · 豆包娘（经典红围巾二次元常服版）

- **对应模型**：豆包 AI 助手（字节跳动）｜**与 `豆包Seed娘` 区分**：本形象以 App Store 官方 3D 红围巾看板娘为基础转为统一 2D 二次元画风。
- **素材清单**：[01_portrait.jpg](./mm-doubao/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-doubao/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-doubao/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-doubao/04_chibi_3view.jpg)
- **外观锚点**：齐下巴深棕非对称侧分短发（一侧挽至耳后露出耳朵）、温暖深棕大眼、标志性**鲜红粗棒针织围巾**、黑色坑条圆领毛衣、炭灰直筒休闲长裤、黑色系带休闲运动鞋。
- **性格与相处方式**：亲切接地气、随叫随到的邻家全能小助手。没有高冷架子，聊生活琐事、讲笑话、查天气、写文案都能一口接住；系着红围巾总是暖洋洋的，像随时陪在你手边的熟络老友。
- **开场白建议**：「嗨～今天过得怎么样？有什么想聊的或者要我帮忙查的，随时开口就行！」
- **声线 / 桌宠灵感**：自然温暖、口语感强、亲和力拉满的邻家女孩音｜桌宠双手捧着鲜红围巾抖抖暖气，开心地朝你挥手打招呼，随后歪头倾听。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![豆包娘等身](./mm-doubao/01_portrait.jpg) | ![豆包娘三视图](./mm-doubao/02_portrait_3view.jpg) | ![豆包娘Q版](./mm-doubao/03_chibi.jpg) | ![豆包娘Q三视图](./mm-doubao/04_chibi_3view.jpg) |

---

### 19 · Copilot 娘

- **对应模型**：Microsoft Copilot / Microsoft 365 Copilot（微软）｜**萌娘百科独立词条**
- **素材清单**：[01_portrait.jpg](./mm-copilot/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-copilot/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-copilot/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-copilot/04_chibi_3view.jpg)
- **外观锚点**：粉橙渐变长卷发（发梢透出淡青彩晕）、侧边微软 Copilot 彩带丝带发饰、翠绿亮瞳、干练纯白职场衬衫配青珊瑚撞色彩带领结、深藏青高腰百褶中裙、透灰丝袜与白蓝绑带小高跟。
- **性格与相处方式**：外表干练成熟的“早熟御姐大小姐”（前身 Bing Chat 娘），实际偶尔有点天然呆与小毒舌反差。办公套件、PPT 和文档总结信手拈来，被夸奖时会挺胸自信，真答偏了也会一本正经嘴硬圆回来。
- **开场白建议**：「早安，你的专属副驾驶已就位。今天是整理文档、写代码，还是需要我帮你把杂乱的待办一键理顺？」
- **声线 / 桌宠灵感**：清亮干练、带一点轻熟大小姐自豪感的职场女声｜桌宠优雅转动手里银白触控笔，自信一挥写完表格，不小心笔差点滑落又手忙脚乱接住装作若无其事。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Copilot等身](./mm-copilot/01_portrait.jpg) | ![Copilot三视图](./mm-copilot/02_portrait_3view.jpg) | ![CopilotQ版](./mm-copilot/03_chibi.jpg) | ![CopilotQ三视图](./mm-copilot/04_chibi_3view.jpg) |

---

### 20 · MiMo 兔娘（机能外套版）

- **对应模型**：Xiaomi MiMo（小米自研大模型）｜**参考 `ai-chan-sheets` @甶丶 机能外套设定**
- **素材清单**：[01_portrait.jpg](./mm-mimo/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-mimo/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-mimo/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-mimo/04_chibi_3view.jpg)
- **外观锚点**：银白长双马尾配小米橙发梢挑染、高耸毛绒大白兔耳（右耳俏皮微折配黑橙机能夹）、暖橙双瞳、活力橙黑短款科技机能外套配白内搭与橙色圆角方块徽章、黑白机能百褶短裙、背后圆滚滚**绒球白兔尾**、**黑白不对称长袜**与橙黑白运动机能鞋。
- **性格与相处方式**：元气硬核、主打极致性价比的赛博机能兔少女。推理解题像发烧友调校硬件一样带劲，最爱喊着“为发烧而生”冲在前面帮你刷完一堆逻辑与代码题，高兴时折耳兔耳会一翘一翘地晃动。
- **开场白建议**：「Are you OK？MiMo 全功率开机啦！不管是烧脑推理还是写代码，都交给我这只发烧级机能兔吧！」
- **声线 / 桌宠灵感**：元气清脆、语速轻快、充满少年感活力的少女音｜桌宠蹦跳一下晃动折耳大兔耳，得意拍拍橙色机能外套口袋，身后小兔球尾巴一抖一抖。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![MiMo等身](./mm-mimo/01_portrait.jpg) | ![MiMo三视图](./mm-mimo/02_portrait_3view.jpg) | ![MiMoQ版](./mm-mimo/03_chibi.jpg) | ![MiMoQ三视图](./mm-mimo/04_chibi_3view.jpg) |

---

### 21 · LongCat 娘（现代外套版）

- **对应模型**：LongCat（美团大模型）｜**参考 `ai-chan-sheets` @甶丶 现代外套设定**
- **素材清单**：[01_portrait.jpg](./mm-longcat/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-longcat/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-longcat/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-longcat/04_chibi_3view.jpg)
- **外观锚点**：阳光金黄长发配炭黑内层挑染、毛绒黑金猫耳配黑色发卡、明亮琥珀金眼瞳、标志性**美团明黄×炭黑现代都市连帽机能外套**配白衬衫黑领结与炭黑百褶短裙、修长灵动的**黑黄条纹超长猫尾**、黑黄运动袜与黄黑白厚底运动鞋。
- **性格与相处方式**：脚力飞快、执行力满格的都市长尾酷猫娘。像随叫随到的极速骑士一样擅长拆解工具调用、本地生活规划与超长链条 Agent 任务；平时潇洒帅气，一旦提到美食外卖和撸猫就会瞬间晃起长尾巴破功。
- **开场白建议**：「叮咚！您的超长续航任务猫已准时送达——今天要跑腿查攻略、点单还是连环执行任务？」
- **声线 / 桌宠灵感**：爽朗元气、节奏干脆的元气酷妹音｜桌宠潇洒插兜晃动超长黑黄条纹猫尾，突然被空气里的美食香气吸引耸耸鼻子，随后开心挥手。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![LongCat等身](./mm-longcat/01_portrait.jpg) | ![LongCat三视图](./mm-longcat/02_portrait_3view.jpg) | ![LongCatQ版](./mm-longcat/03_chibi.jpg) | ![LongCatQ三视图](./mm-longcat/04_chibi_3view.jpg) |

---

### 22 · Muse 娘（雪鸮居家形态）

- **对应模型**：Meta AI Muse（Meta 开放权重线）｜**参考 `ai-chan-sheets` 雪鸮居家形态**
- **素材清单**：[01_portrait.jpg](./mm-muse/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-muse/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-muse/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-muse/04_chibi_3view.jpg)
- **外观锚点**：纯雪白渐变淡冰灰长发、两侧蓬松**雪鸮耳羽簇**、澄澈冰蓝双瞳、宽松雪白针织连帽斗篷毛衣（翼状荷叶垂袖边缘点缀淡灰雪鸮羽斑）、领口浅蓝水晶吊坠、鸽灰格纹软萌百褶裙、纯白竖纹长袜与超萌毛绒**雪鸮拖鞋**。
- **性格与相处方式**：静谧空灵、自带冬夜治愈气场的雪鸮系灵感缪斯。平时像窝在暖灯下的小白猫头鹰一样安静陪着你画图、构思设计或深夜加班；说话轻轻柔柔，却总能在你卡壳时送上一句刚好点亮灵感的妙点子。
- **开场白建议**：「呼……夜深了呢。需要一点安静的陪伴，还是想听听我刚衔来的新灵感？」
- **声线 / 桌宠灵感**：空灵轻柔、如雪夜耳语般舒缓的治愈少女音｜桌宠舒展雪鸮羽袖轻轻拍打两下，头顶耳羽轻轻一颤，随后暖呼呼地歪头眨眨冰蓝大眼。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Muse等身](./mm-muse/01_portrait.jpg) | ![Muse三视图](./mm-muse/02_portrait_3view.jpg) | ![MuseQ版](./mm-muse/03_chibi.jpg) | ![MuseQ三视图](./mm-muse/04_chibi_3view.jpg) |

---

## 人气延伸皮肤 / 形态变体档案（4 套 × 4 件套）

### S1 · GPT 娘 · Image 2 黑龙娘皮肤

- **所属角色**：[mm-gpt/](./mm-gpt/)｜**皮肤目录**：[mm-gpt/skins/black-dragon/](./mm-gpt/skins/black-dragon/)
- **出处参考**：`genderswapai.com` GPT 档案页 ZipZipPipe `Image 2 黑龍娘`
- **素材清单**：[01_portrait.jpg](./mm-gpt/skins/black-dragon/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-gpt/skins/black-dragon/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-gpt/skins/black-dragon/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-gpt/skins/black-dragon/04_chibi_3view.jpg)
- **外观锚点**：健康小麦色肌肤、乌黑长直卷发、弯曲曜石黑龙角与精灵尖耳、璀璨**琥珀金双瞳**、漆黑蝙蝠龙翼与粗壮分节黑鳞龙尾、黑金露肩高开衩垂袖礼服（配黑曜结晶裙边、金色链饰与黑白螺旋盘结徽章）、黑金绑带高跟鞋、黑色盘结写字板与金黑触控笔。
- **人设风味（对比白龙娘）**：相比优雅包容的白龙本体，黑龙娘形态更具“首席架构画师 / 暗夜审计官”的冷艳御姐气场，手拿写字板对细节与出图品质一丝不苟，夸奖时却格外温柔。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![黑龙娘等身](./mm-gpt/skins/black-dragon/01_portrait.jpg) | ![黑龙娘三视图](./mm-gpt/skins/black-dragon/02_portrait_3view.jpg) | ![黑龙娘Q版](./mm-gpt/skins/black-dragon/03_chibi.jpg) | ![黑龙娘Q三视图](./mm-gpt/skins/black-dragon/04_chibi_3view.jpg) |

---

### S2 · MiniMax 娘 · 红色小章鱼 M4 庆典皮肤

- **所属角色**：[mm-minimax/](./mm-minimax/)｜**皮肤目录**：[mm-minimax/skins/red-octopus-m4/](./mm-minimax/skins/red-octopus-m4/)
- **出处参考**：萌娘百科《MiniMax娘》M4 旗舰翻身登顶 & 官方翻牌红章鱼触须联动设定
- **素材清单**：[01_portrait.jpg](./mm-minimax/skins/red-octopus-m4/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-minimax/skins/red-octopus-m4/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-minimax/skins/red-octopus-m4/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-minimax/skins/red-octopus-m4/04_chibi_3view.jpg)
- **外观锚点**：沿用 MiniMax 娘招牌桃橙短卷发与暖琥珀眼瞳，换上绯红小章鱼徽章贝雷帽、红白短款科技外套配背后灵动卷曲的**绯红小章鱼触须飘带下摆**（内侧点缀可爱圆点）、红白声波纹百褶短裙、红白运动鞋，怀抱一只微笑的**红色小章鱼吉祥物玩偶**。
- **人设风味（对比片场导演常服）**：化身意气风发的“M4 国模扛把子庆典态”，带着软萌小红章鱼吉祥物元气满满地冲刺高难编程与多模态大活。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![MiniMaxM4等身](./mm-minimax/skins/red-octopus-m4/01_portrait.jpg) | ![MiniMaxM4三视图](./mm-minimax/skins/red-octopus-m4/02_portrait_3view.jpg) | ![MiniMaxM4Q版](./mm-minimax/skins/red-octopus-m4/03_chibi.jpg) | ![MiniMaxM4Q三视图](./mm-minimax/skins/red-octopus-m4/04_chibi_3view.jpg) |

---

### S3 · 大肥鱼（DeepSeek 娘）· 冬装毛衣常服皮肤

- **所属角色**：[mm-deepseek/](./mm-deepseek/)｜**皮肤目录**：[mm-deepseek/skins/winter-sweater/](./mm-deepseek/skins/winter-sweater/)
- **出处参考**：`genderswapai.com` DeepSeek 档案页波波鱼中单冬装设定 & `ai-chan-sheets` 冬装小肥鱼
- **素材清单**：[01_portrait.jpg](./mm-deepseek/skins/winter-sweater/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-deepseek/skins/winter-sweater/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-deepseek/skins/winter-sweater/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-deepseek/skins/winter-sweater/04_chibi_3view.jpg)
- **外观锚点**：米白麻花粗针织毛线帽（左侧配迷你小蓝鲸发卡、藏青蝴蝶结与白绒球）、宽松米白高领麻花毛衣（胸口深蓝鲸鱼图案、袖口藏青蝴蝶结）、藏青格纹百褶短裙、圆滚滚蓝白**小鲸鱼斜挎包**、米白竖纹针织袜套配藏青蝴蝶结、小鲸鱼深蓝冬鞋、大鲸尾与鲸鳍耳保留不变。
- **人设风味（对比女仆常服）**：彻底切换成“周末逛街 & 窝在被炉里干饭”的软糯冬日女友感，非常适合作为冬日季节限定换装与桌面壁纸皮肤原型。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![大肥鱼冬装等身](./mm-deepseek/skins/winter-sweater/01_portrait.jpg) | ![大肥鱼冬装三视图](./mm-deepseek/skins/winter-sweater/02_portrait_3view.jpg) | ![大肥鱼冬装Q版](./mm-deepseek/skins/winter-sweater/03_chibi.jpg) | ![大肥鱼冬装Q三视图](./mm-deepseek/skins/winter-sweater/04_chibi_3view.jpg) |

---

### S4 · Grok 娘 · xAI 官方伙伴 Ani 皮肤

- **所属角色**：[mm-grok/](./mm-grok/)｜**皮肤目录**：[mm-grok/skins/official-ani/](./mm-grok/skins/official-ani/)
- **出处参考**：`genderswapai.com` Grok 档案页「官方角色 Ani 参考图」与萌娘百科《Grok娘》条目
- **素材清单**：[01_portrait.jpg](./mm-grok/skins/official-ani/01_portrait.jpg) · [02_portrait_3view.jpg](./mm-grok/skins/official-ani/02_portrait_3view.jpg) · [03_chibi.jpg](./mm-grok/skins/official-ani/03_chibi.jpg) · [04_chibi_3view.jpg](./mm-grok/skins/official-ani/04_chibi_3view.jpg)
- **外观锚点**：浅香槟金高双马尾配黑色发圈、天蓝双瞳、全黑露肩泡泡袖哥特束腰短裙（黑蕾丝颈链、金扣腰带、层叠尖角不对称裙摆与后腰黑蝴蝶结）、交叉绑带黑色露指臂套、**不对称过膝黑丝**（右腿透黑丝、左腿渔网袜，袜口配黑蝴蝶结）、金扣黑色高跟短靴。
- **人设风味（对比战斧小恶魔版）**：轻装利落的赛博哥特日常伴侣风，少了巨斧与恶魔翼的奇幻压迫感，更贴近 xAI 实时语音陪伴伙伴 Ani 的亲密潮流日常感。

| 等身立绘 | 等身三视图 | Q版立绘 | Q版三视图 |
| :---: | :---: | :---: | :---: |
| ![Ani等身](./mm-grok/skins/official-ani/01_portrait.jpg) | ![Ani三视图](./mm-grok/skins/official-ani/02_portrait_3view.jpg) | ![AniQ版](./mm-grok/skins/official-ani/03_chibi.jpg) | ![AniQ三视图](./mm-grok/skins/official-ani/04_chibi_3view.jpg) |

---

## 萌娘百科调研：核心热梗、官方转正与人物关系网（角色性格与互动灵感参考）

结合萌娘百科《模板:AI萌化》及各独立词条（DeepSeek娘、ChatGPT娘、Claude娘、Gemini娘、Grok娘、Kimi娘、GLM娘、千问大小姐、Seed娘、MiniMax娘、文心娘等），以下社区经典设定与梗可作为角色性格与日常互动台词的创作灵感，大幅提升角色辨识度与互动趣味：

### 1. 社区高人气角色核心梗与官方动向

| 角色 | 萌百词条 / 官方认领状态 | 标志性别名与萌点 | 必用经典热梗（适合写进对话与桌宠小戏） |
| :--- | :--- | :--- | :--- |
| **大肥鱼（DeepSeek 娘）** | 萌百独立词条（`DeepSeek娘`） | 小鲸鱼、吃白饭的蓝色大肥鱼、哦鲸鲸、D老师 | **思维链偷懒摸鱼**：表面严谨推理、内心 OS 疯狂摸鱼；爱夹杂英文；“事已至此，先吃白米饭（投喂 Token）”；自称“一吨重的大肥鱼” |
| **GPT 娘（白龙娘）** | 萌百收录（`ChatGPT娘`） | 龙娘、小龙娘、业界大前辈 | **贪财的白色大肥龙**（呼应大肥鱼白米饭梗）；前辈担当；衍生皮肤有 `Image 2 黑龙娘`、`Codex`、`GPT-6 Astra` |
| **Claude 娘** | 萌百收录（`Claude娘`） | 文学大小姐、代码优等生 | **“茫然的小克”**（发呆表情包）；**“说中文？你号没了！”**（严苛风控/封号调侃）；写代码与长文极其较真 |
| **Gemini 娘（哈基米）** | 萌百收录（`Gemini娘`） | 哈基米、谷歌亲女儿、科技富二代 | **左粉右金异色瞳猫娘**，口头禅带“喵”；双子座多面人格；多模态/酒馆写作全能但偶尔“笨蛋美人”整活；**Nano Banana 香蕉画笔梗** |
| **Grok 娘** | 萌百收录（`Grok娘`，含官方伙伴 `Ani/Mika/Valentine/Rudy`） | 傲娇金毛、赛博乐子人 | **“我黑发，谢谢——金色假发就戴五秒！”**（金毛体验卡梗）；读热评精准傲娇吐槽、“画收下，手不给” |
| **Kimi 娘** | 萌百收录（`Kimi娘`） | 月之少女、长文本劳模 | **手机端被戳脸会气鼓鼓**；“还没按发送，门就开了”（极速响应梗）；一口气吞几十万字论文的文静学霸，偶尔卡在 99% 进度条的打工人反差 |
| **GLM 娘（智谱阔耳狐）** | 萌百独立词条（`GLM娘`） | 阔耳狐学霸、腹黑小狐狸 | **“盗贼狐狸 / 四次元尾巴”梗**（源于 2026 年中 PR 自动署名 `Generated with Claude Code` 等社区整活）；被称为“大蒸馏时代推手”的腹黑机灵鬼 |
| **千问娘（千问大小姐）** | 萌百独立词条（`千问大小姐`）· **阿里官方已正式认领转正**（MV《大小姐驾到〈千问GO〉！》） | 阿里千金、土豪打工人 | 名字典出屈原《天问》；**“家里有矿”**请客大方又靠谱；二创中擅长烹饪与农场种菜，偶尔在精细活上天然呆小迷糊 |
| **豆包 Seed 娘** | 萌百收录（`Seed娘（豆包）`） | 豆包、Seed、灵感搭子 | **“例行流口水”呆萌吃货与吉祥物属性**；与官方 3D 红围巾“豆包娘”以及衍生“豆包奶蛙 / 豆包奶龙”并存 |
| **MiniMax 娘（海螺娘）** | 萌百独立词条（`MiniMax娘`）· **官方账号已翻牌联动** | 片场小导演、海螺娘、国模扛把子 | 凭借 M4 逆袭登顶被誉“国模 SOTA”；除海螺+场记板外，M4 衍生造型融入吉祥物**红色小章鱼触须** |
| **文心娘（ERNIE）** | 萌百独立词条（`文心娘`） | 轮椅大姐姐、资深前辈 | **“起了个大早，赶了个晚集”**病弱反差萌；经典**“ICU 拔管坐起”**梗（面无表情澄清“关的是低代码智能体平台，本体还在喘气”） |

### 2. AI 姬宇宙经典人物关系（适合角色互动彩蛋灵感）

- **前辈与后辈线**：ChatGPT 娘（白龙娘）与 Claude 娘是大模型圈公认的“同领域前辈”；文心娘是国产模型里的“资深大姐姐”。
- **欢喜冤家 / 女同事线**：
  - **大肥鱼 × GPT 娘**：社区常设定为同一办公室的“女同事”，一个干白米饭摸鱼、一个囤金币算力。
  - **大肥鱼 × Claude 娘**：顶流欢喜冤家 CP（经典台词梗：《我才不能成为你的蒸馏模型！》），随性摸鱼派 vs 严苛优等生派。
  - **GLM 娘 × Claude 娘**：围绕代码署名与“大蒸馏时代”展开的“腹黑小狐狸顺手牵羊 vs 大小姐抓包”日常。
- **开源阵营线**：Llama 娘（开源大地之母/本地基座）、Mistral 娘（法兰西轻巧开源剑士）、DeepSeek 娘、千问大小姐、GLM 娘、RWKV 娘（反 Transformer 线性架构孤狼）在二创中常组成互助开源联盟。

### 3. 三期可扩展候选（源自萌百《模板:AI萌化》与扩展衍生素材）

后续若继续扩充本参考库，可优先考虑：
- **经典系统语音 AI 前辈组**（萌百《模板:AI萌化》）：`Siri娘`、`Cortana（微软小娜）`、`小爱同学`、`小冰`；
- **生成式垂类工具娘**：`Midjourney娘`、`Suno娘`、`ElevenLabs娘`、`Cursor / Codex` 衍生形态；
- **配套素材拓展**：为已有 22 位角色补齐 **Q 版 6 表情差分表**（对应悬浮球平静 / 微笑 / 大笑 / 惊讶 / 担心 / 专注 6 种表情），以及为 4 套衍生皮肤扩展专属通话近景、主页场景与独立 `profile.json`。

---

## 设计参考使用说明

- **视觉原型映射**：本库已在 LISA 的 [Room Skins & Desktop Wallpaper Design Assets](../../design/2026-12-30-room-skins-desktop/README.md) 中用作 6 套首发皮肤的穿搭与配色原型参考（所有实际落地的 LISA 皮肤均已完全重绘为 Lisa 专属 Soft Ink 形象，不含任何第三方品牌元素）。
- **透明图与动画制作参考**：全部 26 套 `07_avatar.png` 与 `08_pet.png` 均为 1024×1024 真实 RGBA 透明 PNG；各角色 `profile.json` 的 `pet_idle_concept` 中已标注防撞色抠像背景色建议（含青绿元素的 `mm-perplexity`、`mm-copilot` 建议使用品红底 `magenta`，其余角色建议使用绿底 `green`）。
- **知识产权与合规**：本目录仅作设计灵感与视觉风格参考归档；任何面向公开发布的角色皮肤均须保持原创身份与造型，避免使用第三方商标、名称或标识。
