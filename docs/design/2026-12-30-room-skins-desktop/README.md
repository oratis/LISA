# Room Skins & Desktop Wallpaper Design Assets (2026-12-30)

Reference inspiration: [docs/ref/model-girls/](../../ref/model-girls/README.md) (aesthetic archetypes adapted to Lisa's canonical Soft Ink identity; no third-party trademarks or logos).

Plan: [PLAN_ROOM_SKINS_AND_DESKTOP_2026-12-30.md](../../PLAN_ROOM_SKINS_AND_DESKTOP_2026-12-30.md)

## Inaugural Wardrobe (1 Default + 6 New Skins)

| Skin ID | Name | Archetype Inspiration | Standing Master | Seated Master |
|---|---|---|---|---|
| `classic-hoodie` | Studio Hoodie / 经典帽衫 | Existing Soft Ink canonical Lisa | `../2026-10-08-visual-refresh/soft-ink-sources/poses.png` | `../2026-10-09-room-integration/seated-poses-master.png` |
| `winter-knit` | Winter Knit / 冬日针织 | Winter knit sweater + plaid skirt (`大肥鱼/皮肤_冬装毛衣`, `Muse娘`, `Llama娘`) | `masters/winter-knit/standing-master.png` | `masters/winter-knit/seated-master.png` |
| `sunlit-academy` | Sunlit Academy / 暖阳学院 | Warm cream/amber/black Victorian academy dress (`Claude娘`) | `masters/sunlit-academy/standing-master.png` | `masters/sunlit-academy/seated-master.png` |
| `moonlit-stargazer` | Moonlit Stargazer / 星月守夜 | Starry midnight capelet & constellation skirt (`Kimi娘`, `GPT娘`) | `masters/moonlit-stargazer/standing-master.png` | `masters/moonlit-stargazer/seated-master.png` |
| `scholar-cloak` | Archivist Cloak / 秘境学者 | Deep teal gold-trimmed scholar coat & compass belt (`Perplexity娘`, `Mistral娘`) | `masters/scholar-cloak/standing-master.png` | `masters/scholar-cloak/seated-master.png` |
| `celadon-atelier` | Porcelain Atelier / 青花茶寮 | Neo-Chinese ivory & indigo porcelain dress (`千问娘`, `混元娘`) | `masters/celadon-atelier/standing-master.png` | `masters/celadon-atelier/seated-master.png` |
| `cyber-street` | Neon Techwear / 都市机能 | Cropped slate/cyan/amber techwear jacket (`MiMo兔娘`, `LongCat娘`, `豆包Seed娘`) | `masters/cyber-street/standing-master.png` | `masters/cyber-street/seated-master.png` |

## Rebuild Delivery Assets

```bash
node scripts/build-room-skins-assets.mjs
```

This script extracts each cell from `masters/<skinId>/{standing,seated}-master.png`, performs edge-connected magenta chroma key removal with spill suppression, trims transparent margins, computes aspect ratios and normalized furniture/floor anchors, generates square portrait thumbnails (`preview.webp`), and writes `src/web/assets/visuals/soft-ink-skins-v1/manifest.json`.

## Visual QA Captures

| Preview | Scenario |
|---|---|
| ![Wardrobe Winter Knit](previews/01-wardrobe-winter-knit.webp) | Wardrobe drawer open (all 7 skins visible, full-body Winter Knit standing above drawer) |
| ![Sunlit Academy Work](previews/02-seated-sunlit-academy-work.webp) | Sunlit Academy seated working in Studio armchair behind `#chair-front` armrest mask |
| ![Porcelain Atelier Sunroom Tea](previews/03-seated-celadon-sunroom-tea.webp) | Porcelain Atelier seated drinking tea in Sunroom hanging cocoon chair |
| ![Neon Techwear Work](previews/04-seated-cyber-street-work.webp) | Neon Techwear seated working in Studio armchair |
| ![Balanced Wallpaper Moonlit](previews/05-wallpaper-balanced-moonlit.webp) | Desktop wallpaper mode (`?mode=wallpaper&fit=balanced`, 1440×900, Moonlit Stargazer) |
| ![Fill Wallpaper Archivist](previews/06-wallpaper-fill-scholar.webp) | Desktop wallpaper mode (`?mode=wallpaper&fit=fill`, 1440×900, Archivist Cloak reading) |
