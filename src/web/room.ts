/**
 * Lisa Room — an ambient, state-driven living space served at GET /room.
 *
 * A Soft Ink illustrated room driven by Lisa's current activity, mood,
 * dreaming state, local time, weather, and active wardrobe outfit. A
 * geometry-locked background per room preserves furniture positions across day,
 * dusk and night; seated character cutouts are registered to cushions, with
 * foreground furniture masks and common lighting.
 *
 * Features:
 *   - Wardrobe system (Phase 5): switch between canonical Studio Hoodie and
 *     6 Soft Ink outfits adapted from the model-girl archetype archive, with
 *     live pose preview inside the drawer and SSE sync across windows.
 *   - Desktop Wallpaper mode (`?mode=wallpaper&fit=balanced|fill`): hides UI
 *     chrome for native macOS desktop-level live wallpaper hosting, plus a
 *     2880×1800 PNG snapshot exporter for plain browsers.
 *
 * Design docs:
 *   - docs/PLAN_ROOM_v1.0.md
 *   - docs/PLAN_ROOM_SKINS_AND_DESKTOP_2026-12-30.md
 *
 * Data sources:
 *   - SSE  GET /events                → mood / chat_* / idle_* / room_decor
 *   - poll GET /api/island/ping       → { online, mood, current_desire, unread, ... }
 *   - GET  /api/room/skins            → wardrobe catalog + activeSkin + backdrop
 *   - POST /api/room/skin             → persist active skin + broadcast SSE
 *   - POST /api/room/backdrop         → persist room scene + broadcast SSE
 *   - POST /api/island/dismiss-unread → mark the "letter" read
 */

import { renderMarkdown, MD_RENDER_CSS } from "./md-render.js";
import { ROOM_SCENE_JS } from "./room-scene.js";
import { SOFT_INK_JS } from "./soft-ink.js";
import { readFileSync } from "node:fs";

const ROOM_EFFECTS_JS = readFileSync(
  new URL("./assets/client/room-effects.js", import.meta.url),
  "utf8",
);

export const ROOM_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>Lisa · room</title>
<link rel="manifest" href="/manifest.webmanifest">
<style>
${MD_RENDER_CSS}
  :root {
    color-scheme: dark;
    --fg: #eef1f8;
    --fg-dim: #b9c0d4;
    --fg-faint: #7f8aa3;
    --accent: #6ad4ff;
    --accent-warm: #ffd066;
    --accent-dream: #b487ff;
    --ink: rgba(6, 9, 18, 0.72);
    --spring: cubic-bezier(0.22, 1, 0.36, 1);
    --stage: min(100vh, 100vw);
    --wardrobe-height: min(44vh, 340px);
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0; height: 100%; overflow: hidden;
    background: #0a0e1a;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
    color: var(--fg); user-select: none; cursor: default;
  }

  /* Backdrop fills the whole viewport with a soft, blurred, darkened zoom of
     the current room art, so wide or tall windows never show empty bars. */
  #backdrop {
    position: fixed; inset: 0; z-index: 0;
    background-size: cover; background-position: center;
    filter: blur(30px) brightness(0.42) saturate(1.15); transform: scale(1.25);
    transition: background-image 1400ms ease;
  }
  /* The room is a square shown IN FULL (contain), anchored to the floor at the
     viewport bottom, so every %-positioned prop stays glued to the art at any
     window shape. Side/top gaps are covered by #backdrop. */
  #stage {
    position: fixed; left: 50%; bottom: 0; z-index: 1;
    width: min(100vw, 100vh); height: min(100vw, 100vh);
    transform: translateX(-50%);
    will-change: transform;
  }

  /* Desktop wallpaper mode (?mode=wallpaper): pure ambient room without chrome. */
  body.wallpaper { pointer-events: none; }
  body.wallpaper #topbar,
  body.wallpaper #desire,
  body.wallpaper #reader,
  body.wallpaper #recall,
  body.wallpaper #player,
  body.wallpaper #wardrobe,
  body.wallpaper #desktop-modal { display: none !important; }
  body.wallpaper #offline {
    background: rgba(4, 6, 14, 0.35);
    backdrop-filter: none;
  }
  body.wallpaper #offline .chip { display: none; }
  body.wallpaper[data-fit="fill"] #stage {
    /* Keep the floor contact above the bottom edge on wide screens. Clamp
       both axes so the square artwork still covers every viewport corner. */
    --focus-x: 50%;
    --focus-y: max(58%, calc(var(--actor-y, 87%) + 1% - 45vh));
    width: 100vmax; height: 100vmax;
    bottom: auto; top: 0; left: 0;
    transform: translate(
      clamp(calc(100vw - 100%), calc(50vw - var(--focus-x)), 0px),
      clamp(calc(100vh - 100%), calc(50vh - var(--focus-y)), 0px)
    );
  }
  body.wallpaper[data-fit="fill"] #stage:has(#lisa-wrap[data-support="seat"]) {
    /* Seated poses extend left and above the cushion in both rooms. */
    --focus-x: calc(var(--actor-x) - 10%);
    --focus-y: calc(var(--actor-y) - 8.5%);
  }

  /* When the wardrobe drawer is open, smoothly lift & gently scale the room stage
     so Lisa's full outfit from head to shoes stays completely visible above the drawer. */
  #stage {
    transition: transform 320ms var(--spring);
  }
  body.wardrobe-open #stage {
    /* The scaled figure's feet are about 19% of the square above its floor. */
    transform: translate(-50%, min(-24vh, calc(18vmin - var(--wardrobe-height) - 20px))) scale(0.78);
    transform-origin: 50% 55%;
  }

  /* The room, figure, shadows and foreground furniture share one lighting
     layer and one coordinate system. No background-only overscan or filter. */
  #scene {
    position: absolute; inset: 0; isolation: isolate;
    filter: var(--scene-light, none); transition: filter 1600ms ease;
  }
  body[data-time="day"] { --scene-light: brightness(.98) saturate(.94); }
  body[data-time="dusk"] { --scene-light: brightness(.80) sepia(.16) saturate(.86); }
  body[data-time="night"] { --scene-light: brightness(.57) saturate(.72); }
  .bg {
    position: absolute; inset: 0;
    background-size: 100% 100%; background-position: center;
    opacity: 0; transition: opacity 1400ms ease;
    image-rendering: auto;
  }
  .bg.show { opacity: 1; }

  /* Lighting / mood wash over the whole scene. Tint + vignette driven by state. */
  #lighting {
    position: absolute; inset: 0; pointer-events: none;
    mix-blend-mode: soft-light; opacity: 0.0;
    transition: opacity 1200ms ease, background 1600ms ease;
    background: radial-gradient(120% 90% at 50% 40%, transparent 40%, rgba(0,0,0,0.5) 100%);
  }
  #vignette {
    position: absolute; inset: 0; pointer-events: none;
    box-shadow: inset 0 0 min(18vmin,180px) min(6vmin,60px) rgba(4,6,14,0.55);
  }

  /* Contact-registered character: the wrapper's origin is the supporting
     cushion or floor. Breathing never lifts that contact point. */
  #lisa-wrap {
    position: absolute; left: var(--actor-x); top: var(--actor-y);
    width: var(--actor-width); aspect-ratio: var(--actor-aspect, 1);
    transform: translate(calc(-1 * var(--contact-x)), calc(-1 * var(--contact-y)));
    pointer-events: none; opacity: 0;
    transition: opacity 220ms ease;
  }
  #lisa-wrap.ready { opacity: 1; }
  #shadow {
    position: absolute; left: var(--actor-x); top: var(--actor-y);
    width: var(--shadow-width, 13%); height: var(--shadow-height, 2.6%);
    transform: translate(-50%, -38%); pointer-events: none;
    background: radial-gradient(ellipse, rgba(18,17,23,.48), rgba(18,17,23,.18) 42%, transparent 72%);
    filter: blur(2px); opacity: 0; transition: opacity 220ms ease;
  }
  #shadow.ready { opacity: 1; }
  #foot-shadow {
    position: absolute; left: var(--feet-x); top: var(--feet-y);
    width: var(--feet-width, 9%); height: var(--feet-height, 2.4%); transform: translate(-50%, -35%);
    background: radial-gradient(ellipse, rgba(18,17,23,.40), transparent 70%);
    filter: blur(2px); opacity: 0; transition: opacity 220ms ease; pointer-events: none;
  }
  #foot-shadow.ready { opacity: var(--feet-opacity, 0); }
  body[data-room="room2"] #foot-shadow { filter: blur(5px); }
  #lisa {
    width: 100%; height: 100%;
    background: url('/assets/visuals/soft-ink-v1/poses.webp') no-repeat 0% 0% / 400% 300%;
    transform-origin: var(--contact-x) var(--contact-y);
    animation: breathe 5.6s ease-in-out infinite;
    cursor: pointer; pointer-events: auto;
    -webkit-user-drag: none; user-select: none;
  }
  #lisa-wrap[data-skin="classic-hoodie"][data-pose="stand"] #lisa.blink { background-position: 33.333333% 0% !important; }
  #lisa-wrap[data-skin="classic-hoodie"][data-pose="stand"] #lisa.lookup { background-position: 0% 50% !important; }
  @keyframes breathe { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(1.006); } }
  #lisa-wrap[data-support="seat"] #lisa { animation-duration: 6.8s; }
  #lisa-wrap[data-pose="sleep"] #lisa { animation-duration: 7.6s; }

  /* Exact background pixels, clipped along the near armrest/rim and plant.
     These live in FRONT of Lisa, so she occupies the cushion, not the air. */
  .furniture-front {
    position: absolute; inset: 0; pointer-events: none;
    background: var(--room-art) center / 100% 100% no-repeat;
  }
  #chair-front { clip-path: var(--chair-front); }
  #plant-front { clip-path: var(--plant-front); }
  body.art-paused *, body.art-paused *::before, body.art-paused *::after { animation-play-state: paused !important; transition: none !important; }
  #lisa { position: relative; }
  .motion-layer { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; visibility: hidden; }
  #lisa.motion-ready, #gramophone.motion-ready { background-image: none !important; animation: none; }
  #room-details { position: absolute; inset: 0; pointer-events: none; }
  .room-detail { position: absolute; pointer-events: none; background-repeat: no-repeat; }
  .detail-leaves { transform-origin: 50% 85%; mask-image: radial-gradient(ellipse, #000 45%, transparent 74%); animation: leaves-sway 8s ease-in-out infinite; }
  @keyframes leaves-sway { 0%,100% { transform: rotate(-.3deg); } 50% { transform: rotate(.3deg); } }
  .detail-light { border-radius: 50%; background: radial-gradient(ellipse, rgba(255,210,125,.18), transparent 68%); mix-blend-mode: screen; animation: object-glow 9s ease-in-out infinite; }
  .detail-screen { background: radial-gradient(ellipse, rgba(120,225,245,.16), transparent 70%); mix-blend-mode: screen; animation: object-glow 7s ease-in-out infinite; }
  .detail-sky { background: linear-gradient(120deg, transparent 30%, rgba(255,250,223,.09) 50%, transparent 70%); background-size: 200% 100%; mask-image: radial-gradient(ellipse, #000 30%, transparent 72%); animation: sky-drift 20s linear infinite alternate; }
  @keyframes object-glow { 0%,100% { opacity: .45; } 50% { opacity: 1; } }
  @keyframes sky-drift { from { background-position: 0 0; } to { background-position: 100% 0; } }
  .detail-steam { background: radial-gradient(ellipse at 50% 70%, rgba(255,248,223,.25), transparent 60%); filter: blur(2px); animation: steam-rise 4s ease-in-out infinite; }
  .detail-touch { opacity: 0; mask-image: radial-gradient(ellipse, #000 35%, transparent 72%); transition: opacity 500ms ease, filter 500ms ease; }
  .detail-touch.noticed { opacity: 1; filter: brightness(1.07); }
  #tea-steam { position: absolute; left: 48%; top: 36%; width: 3%; height: 7%; border-radius: 50%; background: rgba(255,245,223,.3); filter: blur(3px); opacity: 0; pointer-events: none; }
  [data-pose="tea"] #tea-steam { animation: steam-rise 3.8s ease-in-out infinite; }
  @keyframes steam-rise { 0%,100% { opacity: 0; transform: translateY(0); } 50% { opacity: .5; transform: translateY(-30%); } }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; } }
  body[data-room="room2"] #glow-monitor { left: 10%; top: 64%; width: 11%; height: 8%; }
  body[data-room="room2"] #shelf { left: 15%; top: 46%; width: 15%; height: 27%; }
  body[data-room="room2"] #letter { left: 16%; top: 73%; }

  /* Monitor glow — sits over the desk's screen; pulses while she's thinking. */
  #glow-monitor {
    position: absolute; left: 13.5%; top: 51.5%; width: 12%; height: 10%;
    border-radius: 40%;
    background: radial-gradient(50% 50% at 50% 50%, rgba(106,212,255,0.55), transparent 70%);
    opacity: 0; pointer-events: none; filter: blur(6px);
    transition: opacity 500ms ease;
  }
  body.thinking #glow-monitor { animation: monitorPulse 1.6s ease-in-out infinite; }
  @keyframes monitorPulse { 0%,100% { opacity: 0.25; } 50% { opacity: 0.85; } }

  /* Dreaming — dim the room and float Z's above Lisa. */
  body.dreaming #lighting { opacity: 0.9; background: radial-gradient(120% 90% at 50% 35%, rgba(40,20,80,0.25) 20%, rgba(2,3,10,0.78) 100%); }
  #zzz { position: absolute; left: 65%; top: 0; pointer-events: none; opacity: 0; transition: opacity 600ms; }
  body.dreaming #zzz { opacity: 1; }
  #zzz span {
    position: absolute; color: var(--accent-dream); font-weight: 700;
    font-size: min(3.4vmin, 34px); text-shadow: 0 0 8px rgba(180,135,255,0.6);
    animation: floatZ 3.4s ease-in-out infinite;
  }
  #zzz span:nth-child(2) { left: 2.4vmin; animation-delay: 1.1s; font-size: min(2.4vmin,24px); }
  #zzz span:nth-child(3) { left: 4.4vmin; animation-delay: 2.2s; font-size: min(1.8vmin,18px); }
  @keyframes floatZ {
    0%   { transform: translateY(0) scale(0.8); opacity: 0; }
    30%  { opacity: 1; }
    100% { transform: translateY(-6vmin) scale(1.1); opacity: 0; }
  }

  /* The "letter" — Lisa's ★ while-you-were-away message, left on the desk. */
  #letter {
    position: absolute; left: 20.5%; top: 60%; width: 6.5%; height: 5%;
    cursor: pointer; opacity: 0; transform: translateY(6px) scale(0.9);
    transition: opacity 500ms var(--spring), transform 500ms var(--spring);
    pointer-events: none;
  }
  body.unread #letter { opacity: 1; transform: none; pointer-events: auto; }
  #letter .env {
    position: absolute; inset: 0; border-radius: 12%;
    background: linear-gradient(180deg, #fff6e6, #ffe6b8);
    box-shadow: 0 2px 6px rgba(0,0,0,0.4), 0 0 0 1px rgba(140,90,20,0.4) inset;
  }
  #letter .env::after {
    content: ""; position: absolute; left: 8%; right: 8%; top: 12%; height: 46%;
    border-top: 2px solid rgba(160,110,40,0.7);
    border-left: 2px solid rgba(160,110,40,0.55);
    border-right: 2px solid rgba(160,110,40,0.55);
    transform: skewY(0.001deg); clip-path: polygon(0 0, 50% 60%, 100% 0);
  }
  #letter .halo {
    position: absolute; inset: -60%; border-radius: 50%;
    background: radial-gradient(50% 50% at 50% 50%, rgba(255,208,102,0.55), transparent 70%);
    animation: letterPulse 2.2s ease-in-out infinite; z-index: -1;
  }
  @keyframes letterPulse { 0%,100% { opacity: 0.35; transform: scale(0.9); } 50% { opacity: 0.9; transform: scale(1.08); } }
  #letter .count {
    position: absolute; top: -34%; right: -34%;
    min-width: 1.5em; height: 1.5em; padding: 0 0.32em; box-sizing: border-box;
    border-radius: 999px; background: var(--accent-warm); color: #3a2a00;
    font-size: min(1.7vmin, 15px); font-weight: 800; line-height: 1;
    display: none; align-items: center; justify-content: center;
    box-shadow: 0 1px 5px rgba(0,0,0,0.45);
  }
  body.multi #letter .count { display: flex; }

  /* Phase D: the bookshelf is a clickable hotspot — "what she's been thinking
     about" surfaces her REAL current desire (object-as-interface, in-client). */
  #shelf {
    position: absolute; left: 17%; top: 21%; width: 21%; height: 37%;
    cursor: pointer; pointer-events: auto; border-radius: 8px;
    transition: background 220ms ease, box-shadow 220ms ease;
  }
  #shelf:hover {
    background: radial-gradient(60% 50% at 50% 50%, rgba(106,212,255,0.12), transparent 72%);
    box-shadow: 0 0 24px rgba(106,212,255,0.10) inset;
  }
  #recall {
    position: fixed; inset: 0; z-index: 40; display: none;
    align-items: center; justify-content: center; padding: 24px;
    background: rgba(4,6,14,0.6); backdrop-filter: blur(6px);
  }
  #recall.open { display: flex; }
  #recall .rcard {
    max-width: 420px; width: 100%;
    background: var(--ink); border: 1px solid rgba(255,255,255,0.10);
    border-radius: 16px; padding: 22px 24px;
    box-shadow: 0 30px 80px rgba(0,0,0,0.6);
    font-size: 14.5px; line-height: 1.6; color: var(--fg);
  }
  #recall .rcard h3 {
    margin: 0 0 12px; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase;
    color: var(--accent);
  }
  #recall .rclose {
    margin-top: 16px; display: inline-block; cursor: pointer;
    padding: 7px 14px; border-radius: 10px; font-weight: 600; font-size: 13px;
    background: rgba(106,212,255,0.16); color: var(--fg);
  }

  /* ── Gramophone — a clickable prop that opens the music player. ── */
  #gramophone {
    position: absolute; left: 85%; bottom: 7.5%;
    width: 19vmin; height: 19vmin;
    background: url('/assets/visuals/soft-ink-v1/poses.webp') no-repeat 100% 100% / 400% 300%;
    image-rendering: auto;
    cursor: pointer; pointer-events: auto;
    transform-origin: 50% 100%;
    filter: drop-shadow(0 6px 8px rgba(0,0,0,0.4));
    transition: transform 300ms var(--spring), filter 400ms ease;
  }
  #gramophone:hover, #gramophone:focus-visible {
    transform: translateY(-2%) scale(1.03);
    filter: drop-shadow(0 0 12px rgba(255,208,102,0.55)) drop-shadow(0 8px 8px rgba(0,0,0,0.4));
    outline: none;
  }
  body.music #gramophone {
    filter: drop-shadow(0 0 14px rgba(255,208,102,0.5)) drop-shadow(0 6px 8px rgba(0,0,0,0.4));
    animation: gramo-bob 3.2s ease-in-out infinite;
  }
  @keyframes gramo-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-1.4%); } }
  #notes { position: absolute; left: 87%; bottom: 24%; pointer-events: none; opacity: 0; transition: opacity 500ms; }
  body.music #notes { opacity: 1; }
  #notes span {
    position: absolute; color: var(--accent-warm); font-weight: 700;
    text-shadow: 0 0 6px rgba(255,208,102,0.6); opacity: 0;
    animation: note-rise 3.6s ease-in infinite;
  }
  #notes span:nth-child(1) { left: 0; font-size: min(3vmin,26px); }
  #notes span:nth-child(2) { left: 2.4vmin; animation-delay: 1.2s; font-size: min(2.2vmin,20px); }
  #notes span:nth-child(3) { left: -1.8vmin; animation-delay: 2.4s; font-size: min(2.6vmin,22px); }
  @keyframes note-rise {
    0%   { transform: translateY(0) rotate(-10deg); opacity: 0; }
    18%  { opacity: 0.95; }
    100% { transform: translateY(-9vmin) rotate(12deg); opacity: 0; }
  }

  /* ── Music player overlay ── */
  #player {
    position: fixed; inset: 0; z-index: 40; display: none;
    align-items: flex-end; justify-content: center;
    background: rgba(4,6,14,0.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
  }
  #player.open { display: flex; }
  #player .pcard {
    width: min(92vw, 460px); max-height: 82vh; margin-bottom: max(18px, 5vh);
    background: rgba(15,19,32,0.97); border: 1px solid rgba(255,255,255,0.10);
    border-radius: 20px; padding: 18px 20px 16px;
    box-shadow: 0 24px 70px rgba(0,0,0,0.6);
    display: flex; flex-direction: column; gap: 12px; color: var(--fg);
    animation: pslide 320ms var(--spring);
  }
  @keyframes pslide { from { transform: translateY(24px); opacity: 0.4; } to { transform: none; opacity: 1; } }
  #player .phead { display: flex; align-items: center; gap: 8px; }
  #player .phead h3 { margin: 0; flex: 1; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); }
  #player .pclose { cursor: pointer; font-size: 18px; line-height: 1; color: var(--fg-faint); padding: 2px 6px; border-radius: 8px; }
  #player .pclose:hover { color: var(--fg); background: rgba(255,255,255,0.08); }
  .np { min-height: 2.4em; }
  .np-title { font-weight: 700; font-size: 16px; }
  .np-mood { color: var(--fg-faint); font-size: 12px; margin-top: 2px; }
  .seekwrap { display: flex; flex-direction: column; gap: 3px; }
  #player input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 4px; border-radius: 4px; background: rgba(255,255,255,0.16); cursor: pointer; }
  #player input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 13px; height: 13px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 8px rgba(106,212,255,0.6); }
  .times { display: flex; justify-content: space-between; font-size: 11px; color: var(--fg-faint); font-variant-numeric: tabular-nums; }
  .transport { display: flex; align-items: center; justify-content: center; gap: 12px; }
  .tbtn { border: none; background: rgba(255,255,255,0.06); color: var(--fg); width: 40px; height: 40px; border-radius: 50%; font-size: 15px; cursor: pointer; display: grid; place-items: center; transition: background 160ms, transform 160ms; }
  .tbtn:hover { background: rgba(255,255,255,0.14); }
  .tbtn:active { transform: scale(0.92); }
  .tbtn.big { width: 52px; height: 52px; font-size: 20px; background: var(--accent); color: #06121a; }
  .tbtn.on { background: rgba(106,212,255,0.22); color: var(--accent); }
  .volwrap { display: flex; align-items: center; gap: 10px; }
  .volwrap span { cursor: pointer; font-size: 15px; width: 20px; text-align: center; }
  .moods { display: flex; gap: 6px; flex-wrap: wrap; }
  .mchip { font-size: 12px; padding: 4px 10px; border-radius: 999px; background: rgba(255,255,255,0.06); color: var(--fg-dim); cursor: pointer; }
  .mchip.on { background: rgba(106,212,255,0.2); color: var(--accent); }
  .plist { overflow-y: auto; display: flex; flex-direction: column; gap: 1px; max-height: 34vh; margin: 0 -6px; }
  .prow { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 10px; cursor: pointer; font-size: 13.5px; }
  .prow:hover { background: rgba(255,255,255,0.06); }
  .prow.active { background: rgba(106,212,255,0.14); color: var(--accent); }
  .prow .pi { width: 14px; font-size: 11px; color: var(--fg-faint); text-align: center; flex-shrink: 0; }
  .prow.active .pi { color: var(--accent); }
  .prow .pt { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .prow .pm { font-size: 10px; color: var(--fg-faint); flex-shrink: 0; }
  .plist .pempty { padding: 14px 10px; font-size: 12.5px; color: var(--fg-faint); line-height: 1.5; }
  .plist .pempty code { background: rgba(255,255,255,0.08); padding: 1px 5px; border-radius: 5px; }
  .license { font-size: 10.5px; color: var(--fg-faint); line-height: 1.4; min-height: 1.3em; }

  /* ── Wardrobe drawer (bottom dock keeping live Room visible above) ──── */
  #wardrobe {
    position: fixed; inset: 0; z-index: 38; display: none;
    align-items: flex-end; justify-content: center;
    padding: 14px;
    background: linear-gradient(180deg, transparent 0%, rgba(4,6,14,0.14) 55%, rgba(4,6,14,0.58) 100%);
    pointer-events: none;
  }
  #wardrobe.open { display: flex; pointer-events: auto; }
  #wardrobe .wcard {
    width: min(96vw, 896px); max-height: var(--wardrobe-height);
    background: rgba(12, 16, 28, 0.93);
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 20px; padding: 13px 16px 13px;
    backdrop-filter: blur(18px) saturate(1.25); -webkit-backdrop-filter: blur(18px) saturate(1.25);
    box-shadow: 0 24px 70px rgba(0,0,0,0.62);
    display: flex; flex-direction: column; gap: 10px; color: var(--fg);
    animation: pslide 280ms var(--spring);
    overflow-y: auto;
  }
  .whead, .wgrid, .wfoot { flex-shrink: 0; }
  .whead { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .whead h3 { margin: 0; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); white-space: nowrap; }
  .wposes { display: flex; align-items: center; gap: 5px; flex: 1; overflow-x: auto; scrollbar-width: none; }
  .wposes::-webkit-scrollbar { display: none; }
  .wpose {
    border: 1px solid rgba(255,255,255,0.08);
    background: rgba(255,255,255,0.05); color: var(--fg-dim);
    padding: 4px 9px; border-radius: 999px; font-size: 11.5px; font-family: inherit;
    font-weight: 600; cursor: pointer; white-space: nowrap; flex: none;
    transition: background 140ms, color 140ms, border-color 140ms;
  }
  .wpose:hover { background: rgba(255,255,255,0.12); color: var(--fg); }
  .wpose.on { background: rgba(106,212,255,0.22); border-color: rgba(106,212,255,0.45); color: var(--accent); }
  .wclose {
    border: none; background: transparent; color: var(--fg-faint);
    cursor: pointer; font-size: 17px; line-height: 1; padding: 4px 7px; border-radius: 8px;
  }
  .wclose:hover { color: var(--fg); background: rgba(255,255,255,0.08); }
  .wgrid {
    display: flex; gap: 10px; overflow-x: auto; padding: 2px 2px 4px;
    scroll-snap-type: x proximity;
  }
  .wgrid::-webkit-scrollbar { height: 5px; }
  .wgrid::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 999px; }
  .skin-card {
    flex: 1 0 104px; max-width: 122px; scroll-snap-align: start;
    display: flex; flex-direction: column; gap: 6px; padding: 7px;
    border-radius: 14px; border: 1px solid rgba(255,255,255,0.09);
    background: rgba(255,255,255,0.04); color: var(--fg); text-align: left;
    font-family: inherit; cursor: pointer; position: relative;
    transition: transform 180ms var(--spring), border-color 180ms, background 180ms, box-shadow 180ms;
  }
  .skin-card:hover { transform: translateY(-2px); background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.2); }
  .skin-card.active {
    border-color: rgba(106,212,255,0.75);
    background: rgba(106,212,255,0.12);
    box-shadow: 0 0 0 1px rgba(106,212,255,0.35), 0 8px 20px rgba(0,0,0,0.32);
  }
  .skin-card.pending { opacity: 0.56; }
  .skin-thumb {
    width: 100%; aspect-ratio: 1; border-radius: 10px; overflow: hidden;
    background: rgba(255,255,255,0.06); position: relative;
  }
  .skin-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .skin-badge {
    position: absolute; top: 5px; right: 5px;
    padding: 2px 6px; border-radius: 999px; font-size: 9.5px; font-weight: 700;
    background: rgba(6, 12, 24, 0.82); color: var(--accent);
    border: 1px solid rgba(106,212,255,0.45);
    display: none;
  }
  .skin-card.active .skin-badge { display: inline-block; }
  .skin-name { font-size: 12px; font-weight: 700; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .skin-swatches { display: flex; align-items: center; gap: 4px; }
  .skin-dot { width: 9px; height: 9px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.25); }
  .wfoot {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding-top: 6px; border-top: 1px solid rgba(255,255,255,0.08);
    font-size: 12px; color: var(--fg-dim); flex-wrap: wrap;
  }
  .wdesc { flex: 1; min-width: 200px; line-height: 1.45; }
  .wdesc strong { color: var(--fg); margin-right: 6px; }
  .wactions { display: flex; gap: 7px; flex-wrap: wrap; }
  .wbtn {
    border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.06);
    color: var(--fg); padding: 6px 11px; border-radius: 10px;
    font-family: inherit; font-size: 12px; font-weight: 600; cursor: pointer;
    transition: background 150ms, border-color 150ms;
  }
  .wbtn:hover { background: rgba(106,212,255,0.16); border-color: rgba(106,212,255,0.4); }
  .wbtn.active { background: rgba(106,212,255,0.22); border-color: rgba(106,212,255,0.55); color: var(--accent); }

  /* The standalone Mac Room can shrink to 360 × 360. Keep the scrollable
     outfit row and the actions reachable even at that minimum size. */
  @media (max-height: 640px) {
    body.wardrobe-open #topbar { visibility: hidden; }
    #wardrobe { padding: 8px; }
    #wardrobe .wcard { padding: 6px; gap: 4px; }
    .wdesc { display: none; }
    .wfoot { justify-content: center; padding-top: 4px; }
    .skin-card { flex: 0 0 90px; padding: 4px; gap: 3px; }
    .skin-name { font-size: 11px; }
  }
  @media (max-height: 460px) {
    .skin-thumb { width: clamp(40px, calc(44vh - 124px), 100%); align-self: center; }
    .skin-swatches, .skin-card.active .skin-badge { display: none; }
  }

  /* ── Desktop wallpaper fallback modal (non-native browsers) ────────── */
  #desktop-modal {
    position: fixed; inset: 0; z-index: 42; display: none;
    align-items: center; justify-content: center; padding: 24px;
    background: rgba(4,6,14,0.62); backdrop-filter: blur(6px);
  }
  #desktop-modal.open { display: flex; }
  #desktop-modal .dcard {
    max-width: 440px; width: 100%;
    background: rgba(15,19,32,0.97); border: 1px solid rgba(255,255,255,0.11);
    border-radius: 18px; padding: 20px 22px;
    box-shadow: 0 28px 80px rgba(0,0,0,0.65);
    display: flex; flex-direction: column; gap: 12px; color: var(--fg);
  }
  #desktop-modal h3 { margin: 0; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); }
  #desktop-modal p { margin: 0; font-size: 13.5px; line-height: 1.6; color: var(--fg-dim); }
  #desktop-modal .drow { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
  #desktop-modal .dbtn {
    border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.07);
    color: var(--fg); padding: 9px 14px; border-radius: 11px;
    font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer;
  }
  #desktop-modal .dbtn.primary { background: var(--accent); color: #07131d; border-color: transparent; }
  #desktop-modal .dbtn:hover { filter: brightness(1.06); }

  /* Weather / ambient particles live here (built in JS). */
  #weather { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
  .drop {
    position: absolute; top: -6%; width: 1.5px; height: min(3.4vmin,34px);
    background: linear-gradient(transparent, rgba(180,210,255,0.55));
    animation: fall linear infinite;
  }
  @keyframes fall { to { transform: translateY(115vmin); } }
  .flake {
    position: absolute; top: -4%; border-radius: 50%;
    background: rgba(255,255,255,0.9); box-shadow: 0 0 4px rgba(255,255,255,0.6);
    animation: drift linear infinite;
  }
  @keyframes drift { to { transform: translateY(115vmin) translateX(4vmin); } }
  .fly {
    position: absolute; width: 4px; height: 4px; border-radius: 50%;
    background: rgba(255,224,140,0.95); box-shadow: 0 0 8px 2px rgba(255,208,102,0.7);
    animation: wander ease-in-out infinite alternate;
  }
  @keyframes wander {
    from { transform: translate(0,0); opacity: 0.3; }
    to   { transform: translate(3vmin,-3vmin); opacity: 1; }
  }

  /* ── UI chrome (minimal, floats over the scene) ─────────────────────── */
  #topbar {
    position: fixed; top: 0; left: 0; right: 0; z-index: 20;
    display: flex; align-items: center; gap: 8px;
    padding: max(12px, env(safe-area-inset-top)) 14px 16px;
    background: linear-gradient(180deg, rgba(4,6,14,0.55), transparent);
    pointer-events: none;
  }
  #status {
    display: inline-flex; align-items: center; gap: 9px;
    padding: 7px 14px; border-radius: 999px;
    background: var(--ink); border: 1px solid rgba(255,255,255,0.09);
    backdrop-filter: blur(14px) saturate(1.3); -webkit-backdrop-filter: blur(14px) saturate(1.3);
    box-shadow: 0 6px 20px rgba(0,0,0,0.4); pointer-events: auto;
    min-width: 0;
  }
  #dot { width: 8px; height: 8px; border-radius: 50%; background: var(--fg-faint); flex-shrink: 0; }
  #dot.online   { background: var(--accent-warm); }
  #dot.thinking { background: var(--accent);       animation: blink 1.2s ease-in-out infinite; }
  #dot.dreaming { background: var(--accent-dream); animation: blink 2.4s ease-in-out infinite; }
  #dot.offline  { background: var(--fg-faint); }
  @keyframes blink { 0%,100% { opacity: 0.35; } 50% { opacity: 1; } }
  #status .name { font-weight: 700; letter-spacing: 0.02em; }
  #status .doing { color: var(--fg-dim); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #spacer { flex: 1; }
  #room-notice {
    position: fixed; top: 66px; left: 50%; transform: translateX(-50%);
    padding: 8px 14px; z-index: 50; border-radius: 12px;
    background: var(--ink); color: var(--fg); font-size: 13px;
  }
  .chip {
    pointer-events: auto; cursor: pointer;
    display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 7px;
    min-height: 40px; min-width: 40px; padding: 8px 12px; border-radius: 12px; font-family: inherit; font-size: 13px; line-height: 1.3; font-weight: 600;
    color: var(--fg); background: var(--ink); border: 1px solid rgba(255,255,255,0.09);
    backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
    transition: background 160ms, transform 160ms var(--spring), border-color 160ms, color 160ms;
  }
  .chip svg { width: 17px; height: 17px; flex-shrink: 0; }
  .chip:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  @media (pointer: coarse) { .chip { min-height: 44px; min-width: 44px; } }
  .chip:hover { background: rgba(106,212,255,0.16); transform: translateY(-1px); }
  .chip.active {
    background: rgba(106,212,255,0.22);
    border-color: rgba(106,212,255,0.55);
    color: var(--accent);
  }
  .chip .swatch {
    width: 8px; height: 8px; border-radius: 50%;
    border: 1px solid rgba(255,255,255,0.4); flex-shrink: 0;
  }
  @media (max-width: 620px) {
    .chip .chip-lbl { display: none; }
    .chip { padding: 8px 10px; }
  }

  /* Desire ticker — what she's currently pursuing, bottom center. */
  #desire {
    position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%);
    max-width: min(86vw, 620px); z-index: 20;
    display: none; align-items: center; gap: 8px;
    padding: 9px 16px; border-radius: 14px;
    background: var(--ink); border: 1px solid rgba(255,255,255,0.08);
    backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
    box-shadow: 0 8px 24px rgba(0,0,0,0.45);
    font-size: 13px; color: var(--fg-dim);
  }
  body.has-desire:not(.wardrobe-open) #desire { display: flex; }
  #desire .star { color: var(--accent-warm); flex-shrink: 0; }
  #desire .txt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Reading modal for the letter. */
  #reader {
    position: fixed; inset: 0; z-index: 40; display: none;
    align-items: center; justify-content: center; padding: 24px;
    background: rgba(4,6,14,0.6); backdrop-filter: blur(6px);
  }
  #reader.open { display: flex; }
  #reader .card {
    max-width: 460px; width: 100%; max-height: 70vh; overflow-y: auto;
    background: linear-gradient(180deg, #fbf3df, #f3e6c8); color: #2a2010;
    border-radius: 16px; padding: 22px 24px;
    box-shadow: 0 30px 80px rgba(0,0,0,0.6);
    font-size: 14.5px; line-height: 1.65; white-space: pre-wrap;
  }
  #reader .card h3 {
    margin: 0 0 12px; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase;
    color: #9a7a30;
  }
  #reader .card .close {
    margin-top: 16px; display: inline-block; cursor: pointer;
    padding: 7px 14px; border-radius: 10px; font-weight: 600; font-size: 13px;
    background: #2a2010; color: #fbf3df;
  }

  /* Offline curtain. */
  #offline {
    position: fixed; inset: 0; z-index: 30; display: none;
    flex-direction: column; align-items: center; justify-content: center; gap: 14px;
    background: rgba(4,6,14,0.72); backdrop-filter: blur(4px);
    color: var(--fg-dim);
  }
  body.offline #offline { display: flex; }
  body.offline #stage { filter: grayscale(0.7) brightness(0.5); transition: filter 800ms; }
  #offline .z { font-size: 40px; opacity: 0.7; }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
</style>
</head>
<body>
  <div id="backdrop"></div>
  <div id="stage">
   <div id="scene">
    <div class="bg" id="bg-day"></div>
    <div class="bg" id="bg-dusk"></div>
    <div class="bg" id="bg-night"></div>
    <div id="glow-monitor"></div>
    <div id="weather"></div>
    <div id="shadow"></div>
    <div id="foot-shadow"></div>
    <div id="lisa-wrap" data-skin="classic-hoodie">
      <div id="lisa" role="img" aria-label="Lisa"><img id="lisa-motion" class="motion-layer" alt=""><span id="tea-steam"></span></div>
      <div id="zzz"><span>Z</span><span>Z</span><span>Z</span></div>
    </div>
    <div id="chair-front" class="furniture-front" aria-hidden="true"></div>
    <div id="plant-front" class="furniture-front" aria-hidden="true"></div>
    <div id="letter" role="button" aria-label="Read Lisa's notes">
      <div class="halo"></div><div class="env"></div>
      <div class="count" id="letter-count"></div>
    </div>
    <div id="shelf" role="button" aria-label="What Lisa has been thinking about" title="what she's been thinking about"></div>
    <div id="gramophone" role="button" tabindex="0" aria-label="Put on some music" title="Put on some music"><img id="gramophone-motion" class="motion-layer" alt=""></div>
    <div id="notes" aria-hidden="true"><span>&#9834;</span><span>&#9835;</span><span>&#9833;</span></div>
   </div>
    <div id="lighting"></div>
    <div id="vignette"></div>
  </div>

  <div id="room-notice" role="status" hidden></div>
  <div id="topbar">
    <div id="status">
      <span id="dot"></span>
      <span class="name">Lisa</span>
      <span class="doing" id="doing">at home</span>
    </div>
    <div id="spacer"></div>
    <button type="button" class="chip" id="chip-wardrobe" title="Wardrobe" aria-label="Open wardrobe"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6a2 2 0 1 0-2-2"/><path d="M12 6v2l8 5.5a1.2 1.2 0 0 1-.7 2.2H4.7a1.2 1.2 0 0 1-.7-2.2L12 8z"/></svg><span class="swatch" id="wardrobe-swatch"></span><span class="chip-lbl" id="chip-wardrobe-lbl">Wardrobe</span></button>
    <button type="button" class="chip" id="chip-theme" title="Redecorate the room" aria-label="Change room theme"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5"/></svg></button>
    <button type="button" class="chip" id="chip-desktop" title="Set Room as desktop wallpaper" aria-label="Set Room as desktop wallpaper"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg><span class="chip-lbl" id="chip-desktop-lbl">Desktop</span></button>
    <button type="button" class="chip" id="chip-chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16v12H9l-5 4z"/></svg><span class="chip-lbl">Talk to her</span></button>
  </div>

  <div id="desire"><span class="star">✦</span><span class="txt" id="desire-txt"></span></div>

  <div id="wardrobe" role="dialog" aria-label="Wardrobe"><div class="wcard">
    <div class="whead">
      <h3 id="wardrobe-title">✦ Wardrobe</h3>
      <div class="wposes" id="wardrobe-poses"></div>
      <button type="button" class="wclose" id="wardrobe-close" aria-label="Close">✕</button>
    </div>
    <div class="wgrid" id="wardrobe-grid"></div>
    <div class="wfoot">
      <div class="wdesc" id="wardrobe-desc"></div>
      <div class="wactions">
        <button type="button" class="wbtn" id="wardrobe-room-btn">Switch room</button>
        <button type="button" class="wbtn" id="wardrobe-desktop-btn">Set as desktop</button>
      </div>
    </div>
  </div></div>

  <div id="desktop-modal" role="dialog" aria-label="Set Room as desktop wallpaper"><div class="dcard">
    <h3 id="desktop-modal-title">✦ Desktop wallpaper</h3>
    <p id="desktop-modal-body"></p>
    <div class="drow">
      <button type="button" class="dbtn primary" id="desktop-export-btn">Download 2880×1800 PNG</button>
      <button type="button" class="dbtn" id="desktop-modal-close">Close</button>
    </div>
  </div></div>

  <div id="reader"><div class="card">
    <h3 id="reader-title">★ while you were away</h3>
    <div id="reader-text" class="md-render"></div>
    <span class="close" id="reader-close">Close</span>
  </div></div>

  <div id="recall"><div class="rcard">
    <h3>✦ on her mind</h3>
    <div id="recall-text"></div>
    <span class="rclose" id="recall-close">Close</span>
  </div></div>

  <div id="player"><div class="pcard">
    <div class="phead"><h3>♪ music</h3><div class="pclose" id="player-close" role="button" aria-label="Close">✕</div></div>
    <div class="np"><div class="np-title" id="np-title">—</div><div class="np-mood" id="np-mood"></div></div>
    <div class="seekwrap">
      <input type="range" id="seek" min="0" max="1000" value="0" step="1" aria-label="Seek">
      <div class="times"><span id="t-cur">0:00</span><span id="t-tot">0:00</span></div>
    </div>
    <div class="transport">
      <button class="tbtn" id="btn-shuffle" aria-label="Shuffle" title="Shuffle">🔀</button>
      <button class="tbtn" id="btn-prev" aria-label="Previous" title="Previous">⏮</button>
      <button class="tbtn big" id="btn-play" aria-label="Play or pause" title="Play / Pause">▶</button>
      <button class="tbtn" id="btn-next" aria-label="Next" title="Next">⏭</button>
      <button class="tbtn" id="btn-repeat" aria-label="Repeat" title="Repeat">🔁</button>
    </div>
    <div class="volwrap"><span id="btn-mute" role="button" aria-label="Mute">🔊</span><input type="range" id="vol" min="0" max="100" value="55" aria-label="Volume"></div>
    <div class="moods" id="moods"></div>
    <div class="plist" id="plist"></div>
    <div class="license" id="np-license"></div>
  </div></div>

  <div id="offline">
    <div class="z">☾</div>
    <div>Lisa is asleep</div>
    <div class="chip" id="chip-wake">Wake her — run <code>lisa serve --web</code></div>
  </div>

<script>
${SOFT_INK_JS}
${ROOM_EFFECTS_JS}
function __name(t){return t}
${renderMarkdown}
(() => {
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var isWallpaper = params.get('mode') === 'wallpaper';
  var wallpaperFit = params.get('fit') === 'fill' ? 'fill' : 'balanced';
  if (isWallpaper) {
    document.body.classList.add('wallpaper');
    document.body.dataset.fit = wallpaperFit;
  }

  var roomZh = (navigator.language || 'en').toLowerCase().indexOf('zh') === 0;
  document.documentElement.lang = roomZh ? 'zh-CN' : 'en';
  var ROOM_COPY = {
    "Talk to her": "和她聊聊", "Talk to her ▸": "和她聊聊 ▸", "Wardrobe": "换装", "Open wardrobe": "打开衣橱",
    "Desktop": "设为桌面", "On Desktop": "桌面中", "Set as desktop": "设为桌面", "Remove from desktop": "退出桌面",
    "Set Room as desktop wallpaper": "将房间设为桌面壁纸", "Switch room": "切换房间",
    "✦ Wardrobe": "✦ 换装衣橱", "✦ Desktop wallpaper": "✦ 桌面壁纸",
    "Download 2880×1800 PNG": "导出 2880×1800 壁纸 PNG",
    "Close": "关闭", "★ while you were away": "★ 你不在的时候", "✦ on her mind": "✦ 正在关注",
    "♪ music": "♪ 音乐", "Lisa is asleep": "Lisa 正在休息", "Wake her — run": "唤醒她 — 运行",
    "Put on some music": "放点音乐", "Change room theme": "切换房间风格", "Redecorate the room": "切换房间风格",
    "Read Lisa's notes": "阅读 Lisa 的留言", "What Lisa has been thinking about": "查看 Lisa 正在关注的事",
    "what she's been thinking about": "查看 Lisa 正在关注的事", "Seek": "播放进度", "Shuffle": "随机播放",
    "Previous": "上一首", "Play or pause": "播放或暂停", "Play / Pause": "播放或暂停", "Next": "下一首",
    "Repeat": "循环播放", "Mute": "静音", "Volume": "音量", "coding": "写代码", "debugging": "排查问题",
    "writing": "写作中", "reading up": "查阅资料", "studying": "学习中", "reading": "阅读中", "thinking": "思考中",
    "having some tea": "喝杯茶", "having some coffee": "喝咖啡", "gaming": "玩游戏", "watching a movie": "看电影",
    "watching anime": "看动画", "on a call": "通话中", "streaming": "直播中", "napping": "小憩中", "asleep": "睡着了",
    "cooking": "做饭中", "dancing": "跳舞", "in a good mood": "心情不错", "laughing": "开怀大笑", "amused": "觉得有趣",
    "a little down": "有些低落", "upset": "有些难过", "frustrated": "有些沮丧", "a bit annoyed": "有些烦恼",
    "excited": "很期待", "happy you're here": "很高兴你来了", "grateful": "心怀感谢", "sleepy": "有些困了",
    "a little shy": "有些害羞", "surprised": "有些惊讶", "at home": "在家里", "away": "暂时离开",
    "dreaming…": "做梦中…", "thinking…": "思考中…", "listening to music": "听音乐", "stretching": "伸展一下",
    "gazing out the window": "看看窗外", "working in her chair": "坐着工作", "resting in her chair": "靠在椅子上休息",
    "reading in her chair": "坐着阅读", "having tea in her chair": "坐着喝茶", "by the window": "站在窗边",
    "standing on the rug": "站在地毯上", "relaxing at home": "在家放松", "stretching on the rug": "在地毯上伸展"
  };
  function rt(text) { return roomZh ? ROOM_COPY[text] || text : text; }
  if (roomZh) {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      var node = walker.currentNode;
      if (node.parentElement && /^(SCRIPT|STYLE)$/.test(node.parentElement.tagName)) continue;
      var trimmed = node.textContent.trim();
      if (ROOM_COPY[trimmed]) node.textContent = node.textContent.replace(trimmed, ROOM_COPY[trimmed]);
    }
    document.querySelectorAll('[title], [aria-label]').forEach(function (el) {
      ['title', 'aria-label'].forEach(function (attr) { if (el.hasAttribute(attr)) el.setAttribute(attr, rt(el.getAttribute(attr))); });
    });
  }
  (function () {
    var l = (navigator.language || 'en').toLowerCase();
    var t = l.indexOf('zh') === 0 ? '你不在的时候' : l.indexOf('ja') === 0 ? '不在のあいだに' : l.indexOf('ko') === 0 ? '자리를 비운 사이' : 'WHILE YOU WERE AWAY';
    var el = $('reader-title');
    if (el) el.textContent = '★ ' + t;
  })();

  var body = document.body;
  var lisa = $('lisa'), doing = $('doing'), dot = $('dot');
  var stage = $('stage');
  ${ROOM_SCENE_JS}
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var skinCatalog = Array.isArray(ROOM_SKINS) ? ROOM_SKINS.slice() : [];
  function findSkin(id) {
    for (var i = 0; i < skinCatalog.length; i++) if (skinCatalog[i].id === id) return skinCatalog[i];
    return skinCatalog[0] || { id: ROOM_DEFAULT_SKIN, name: { en: 'Studio Hoodie', zh: '经典帽衫' }, tagline: { en: '', zh: '' }, inspiration: { en: '', zh: '' }, palette: ['#253356', '#4cc3d9', '#e8edf6'], isDefault: true, poses: {}, available: true };
  }

  var state = {
    mood: 'neutral', online: false, thinking: false, dreaming: false,
    unread: false, idleText: '', desire: null, tod: null, activity: null,
    letters: [], theme: 'room', skin: ROOM_DEFAULT_SKIN, previewPose: null,
  };
  var THEMES = ['room', 'room2'];
  var localThemeSaved = null;
  try {
    var _t = localStorage.getItem('lisa-room-theme');
    if (_t && THEMES.indexOf(_t) >= 0) { state.theme = _t; localThemeSaved = _t; }
    var _s = localStorage.getItem('lisa-room-skin');
    if (_s && findSkin(_s).id === _s) state.skin = _s;
  } catch (e) {}
  var qSkin = params.get('skin');
  if (qSkin && findSkin(qSkin).id === qSkin) state.skin = qSkin;
  var qTheme = params.get('theme');
  if (qTheme && THEMES.indexOf(qTheme) >= 0) state.theme = qTheme;

  var CAPTION = {
    'working-coding': 'coding', 'working-debugging': 'debugging',
    'working-typing': 'writing', 'working-writing': 'writing',
    'working-research': 'reading up', 'studying': 'studying',
    'reading-book': 'reading', 'thinking-pose': 'thinking', 'thoughtful': 'thinking',
    'drinking-tea': 'having some tea', 'drinking-coffee': 'having some coffee',
    'gaming': 'gaming', 'watching-movie': 'watching a movie', 'watching-anime': 'watching anime',
    'phone-call': 'on a call', 'video-call': 'on a call', 'livestreaming': 'streaming',
    'napping': 'napping', 'sleeping': 'asleep', 'cooking': 'cooking', 'dancing': 'dancing',
    'happy': 'in a good mood', 'laughing': 'laughing', 'giggling': 'amused',
    'sad': 'a little down', 'crying': 'upset', 'angry': 'frustrated', 'annoyed': 'a bit annoyed',
    'excited': 'excited', 'loving': 'happy you\\'re here', 'grateful': 'grateful',
    'sleepy': 'sleepy', 'shy': 'a little shy', 'surprised': 'surprised', 'neutral': 'at home',
  };
  function weatherOf(slug) {
    if (!slug) return null;
    if (/rain|storm/.test(slug)) return 'rain';
    if (/snow|winter-cold/.test(slug)) return 'snow';
    return null;
  }

  function timeOfDay() {
    var h = new Date().getHours();
    if (state.dreaming) return 'night';
    if (h >= 7 && h < 17) return 'day';
    if ((h >= 17 && h < 20) || (h >= 5 && h < 7)) return 'dusk';
    return 'night';
  }
  function bgUrl() {
    return "url('/assets/visuals/soft-ink-v1/" + (state.theme === 'room2' ? 'sunroom' : 'room') + ".webp')";
  }
  function renderBg() {
    body.dataset.room = state.theme;
    body.dataset.time = state.tod;
    var geometry = ROOM_GEOMETRY[state.theme];
    stage.style.setProperty('--room-art', bgUrl());
    stage.style.setProperty('--chair-front', geometry.chairFront);
    stage.style.setProperty('--plant-front', geometry.plantFront);
    window.LisaRoomEffects.setTheme(state.theme);
    ['day', 'dusk', 'night'].forEach(function (t) {
      var el = $('bg-' + t);
      el.style.backgroundImage = bgUrl();
      el.classList.toggle('show', t === state.tod);
    });
    $('backdrop').style.backgroundImage = bgUrl();
  }
  function applyTOD() {
    var tod = timeOfDay();
    if (tod === state.tod) return;
    state.tod = tod;
    renderBg();
    var light = $('lighting');
    if (!body.classList.contains('dreaming')) {
      if (tod === 'night') { light.style.opacity = '0.5'; light.style.background = 'radial-gradient(120% 90% at 32% 62%, rgba(255,180,90,0.20) 12%, rgba(3,5,14,0.62) 100%)'; }
      else if (tod === 'dusk') { light.style.opacity = '0.35'; light.style.background = 'radial-gradient(120% 90% at 50% 45%, rgba(255,150,120,0.14) 20%, rgba(20,12,30,0.45) 100%)'; }
      else { light.style.opacity = '0.16'; light.style.background = 'radial-gradient(120% 90% at 60% 30%, rgba(255,244,210,0.14) 20%, rgba(10,14,26,0.3) 100%)'; }
    }
    rebuildAmbient();
    applyOutfit();
  }

  var lisaWrap = $('lisa-wrap');
  function poseFor() {
    if (state.dreaming) return 'sleep';
    if (state.thinking) return 'work';
    var m = state.mood || '';
    if (/sleep|nap/.test(m)) return 'sleep';
    if (/working|studying|research|typing|writing|reading|gaming|watching|drinking/.test(m)) return 'sit';
    return 'stand';
  }
  function applyPose() {
    clearActivityIfBusy();
    applyActivity();
  }

  var ACT = ['read', 'tea', 'listen', 'stretch', 'window'];
  var ACT_CAPTION = { read: 'reading', tea: 'having some tea', listen: 'listening to music', stretch: 'stretching', window: 'gazing out the window' };
  function idleEligible() {
    return state.online && !state.thinking && !state.dreaming && poseFor() === 'stand' && !/stretching|listening-music/.test(state.mood);
  }
  function applyActivity() {
    applyOutfit();
  }
  function activeSkinSpec() {
    var spec = findSkin(state.skin);
    if (!spec || spec.isDefault || !spec.poses || !spec.poses.stand) return null;
    return spec;
  }
  function resolveSkinPose(spec, pose) {
    if (!spec || !spec.poses) return null;
    if (spec.poses[pose]) return spec.poses[pose];
    if (pose === 'pjs' && spec.poses.stand) return spec.poses.stand;
    if (['work', 'read', 'tea', 'sleep'].indexOf(pose) >= 0) {
      return spec.poses.work || spec.poses.read || spec.poses.stand || null;
    }
    return spec.poses.stand || null;
  }
  function applyOutfit() {
    renderCharacter();
    syncMotion();
  }
  function syncMotion() {
    var pose = lisaWrap.dataset.pose;
    var customSkin = activeSkinSpec();
    var image = $('lisa-motion');
    if (customSkin && resolveSkinPose(customSkin, pose)) {
      window.LisaMotion.bind(image, null, null);
      window.LisaMotion.bind($('gramophone-motion'), body.classList.contains('music') ? 'gramophone' : null, null);
      return;
    }
    var clip = { stand: 'standing', pjs: 'pajamas', sleep: 'sleeping', read: 'room-reading', tea: 'room-tea', listen: 'listening', stretch: 'stretching', window: 'window' }[pose];
    if (pose === 'work') clip = /coding|debugging|typing|writing/.test(state.mood) || state.thinking ? 'typing' : 'seated';
    if (pose === 'stand' && lisa.classList.contains('lookup')) clip = 'looking-up';
    var seated = ROOM_SEATED.poses[pose];
    if (seated && seated.clip) clip = seated.clip;
    if (pose === 'sleep') clip = null;
    var contact = { work: [67, 76], sleep: [64, 77], read: [62, 66], tea: [62, 66] }[pose];
    var natural = seated && seated.clip;
    var height = seated && !natural ? 100 / .88 : 100;
    var width = seated && !natural ? height / seated.aspect : 100;
    image.style.width = width + '%'; image.style.height = height + '%';
    image.style.left = (natural ? 0 : seated ? seated.contact[0] - contact[0] * width / 100 : 0) + '%';
    image.style.top = (natural ? 0 : seated ? seated.contact[1] - contact[1] * height / 100 : 4) + '%';
    window.LisaMotion.bind(image, state.online ? clip : null, null);
    window.LisaMotion.bind($('gramophone-motion'), body.classList.contains('music') ? 'gramophone' : null, null);
  }

  var characterRevision = 0, characterKey = '', characterTimer = null;
  var poseImages = {};
  var SEATED_SET = { work: 1, read: 1, tea: 1, sleep: 1 };
  function characterVisible(visible) {
    [lisaWrap, $('shadow'), $('foot-shadow')].forEach(function (el) { el.classList.toggle('ready', visible); });
  }
  function loadPose(src) {
    if (!poseImages[src]) {
      poseImages[src] = new Promise(function (resolve, reject) {
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { delete poseImages[src]; reject(new Error('Room pose unavailable')); };
        img.src = src;
      });
    }
    return poseImages[src];
  }
  function targetPose() {
    if (state.previewPose) return state.previewPose;
    return effectiveRoomPose(state, state.skin);
  }
  function updateWardrobeSwatch() {
    var spec = findSkin(state.skin);
    var sw = $('wardrobe-swatch');
    if (sw && spec && spec.palette) sw.style.background = spec.palette[1] || spec.palette[0];
    body.dataset.skin = state.skin;
  }
  function renderCharacter() {
    var pose = targetPose();
    var geometry = ROOM_GEOMETRY[state.theme];
    var customSkin = activeSkinSpec();
    var customPose = customSkin ? resolveSkinPose(customSkin, pose) : null;
    var isSeatedPose = !!SEATED_SET[pose];
    var seated = customPose ? (isSeatedPose ? customPose : null) : ROOM_SEATED.poses[pose];
    var support = isSeatedPose ? 'seat' : (pose === 'window' ? 'window' : 'floor');
    var point = geometry[support];
    var effectiveSkinId = customPose ? customSkin.id : ROOM_DEFAULT_SKIN;
    var key = state.theme + ':' + effectiveSkinId + ':' + pose;
    if (key === characterKey) return;
    characterKey = key;
    var request = ++characterRevision;
    clearTimeout(characterTimer);
    if (lisaWrap.dataset.pose) {
      characterVisible(true);
    }
    var atlas = '/assets/visuals/soft-ink-v1/poses.webp';
    var src = customPose ? customPose.src : (seated ? seated.src : atlas);
    // Preload blink/lookup variants for custom standing skins so blink/hover is instant.
    if (customSkin && pose === 'stand') {
      if (customSkin.poses.blink) loadPose(customSkin.poses.blink.src).catch(function () {});
      if (customSkin.poses.lookup) loadPose(customSkin.poses.lookup.src).catch(function () {});
    }
    loadPose(src).then(function () {
      if (request !== characterRevision) return;
      clearTimeout(characterTimer);
      var visible = lisaWrap.classList.contains('ready');
      characterVisible(false);
      function place() {
        if (request !== characterRevision) return;
        var atlasPositions = { stand: '0% 0%', pjs: '66.666667% 100%', listen: '0% 100%', stretch: '100% 50%', window: '33.333333% 100%' };
        var width;
        if (customPose) {
          width = customPose.width * ROOM_CHARACTER_SCALE;
        } else if (seated && seated.feet) {
          width = (geometry.feetFloor - point[1]) * 100 / (seated.feet[1] - seated.contact[1]);
        } else {
          width = (seated ? seated.width : (pose === 'window' ? 37 : 45)) * ROOM_CHARACTER_SCALE;
        }
        var aspect = customPose ? customPose.aspect : (seated ? seated.aspect : 1);
        var contact = customPose ? customPose.contact : (seated ? seated.contact : [50, 98]);
        var feet = customPose ? customPose.feet : (seated ? seated.feet : null);
        stage.style.setProperty('--actor-x', point[0] + '%');
        stage.style.setProperty('--actor-y', point[1] + '%');
        stage.style.setProperty('--actor-width', width + '%');
        stage.style.setProperty('--actor-aspect', String(aspect));
        stage.style.setProperty('--contact-x', contact[0] + '%');
        stage.style.setProperty('--contact-y', contact[1] + '%');
        stage.style.setProperty('--shadow-width', (isSeatedPose ? 15 : 11) * ROOM_CHARACTER_SCALE + '%');
        stage.style.setProperty('--shadow-height', (isSeatedPose ? 3.8 : 2.6) * ROOM_CHARACTER_SCALE + '%');
        stage.style.setProperty('--feet-width', 9 * ROOM_CHARACTER_SCALE + '%');
        stage.style.setProperty('--feet-height', 2.4 * ROOM_CHARACTER_SCALE + '%');
        stage.style.setProperty('--feet-x', (isSeatedPose ? point[0] + width * ((feet ? feet[0] / 100 : 0.4) - contact[0] / 100) : point[0]) + '%');
        stage.style.setProperty('--feet-y', geometry.feetFloor + '%');
        stage.style.setProperty('--feet-opacity', isSeatedPose && pose !== 'sleep' && state.theme === 'room' ? '.65' : '0');
        lisaWrap.dataset.pose = pose;
        lisaWrap.dataset.skin = effectiveSkinId;
        lisaWrap.dataset.support = isSeatedPose ? 'seat' : 'floor';
        lisa.classList.remove('blink', 'lookup');
        lisa.dataset.baseSrc = src;
        lisa.style.backgroundImage = 'url("' + src + '")';
        lisa.style.backgroundSize = (customPose || seated) ? '100% 100%' : '400% 300%';
        lisa.style.backgroundPosition = (customPose || seated) ? 'center' : atlasPositions[pose];
        var descriptions = { work: 'working in her chair', sleep: 'resting in her chair', read: 'reading in her chair', tea: 'having tea in her chair', window: 'by the window', stand: 'standing on the rug', pjs: 'relaxing at home', listen: 'listening to music', stretch: 'stretching on the rug' };
        lisa.setAttribute('aria-label', 'Lisa ' + rt(descriptions[pose] || 'at home'));
        syncMotion();
        requestAnimationFrame(function () {
          if (request !== characterRevision) return;
          characterVisible(true);
        });
      }
      if (!visible || reduceMotion.matches) place();
      else characterTimer = setTimeout(place, 220);
    }).catch(function () { if (request === characterRevision) characterKey = ''; });
  }

  function clearActivityIfBusy() {
    if (state.activity && !idleEligible()) { state.activity = null; applyActivity(); }
  }
  function pickActivity() {
    var pool = state.tod === 'night' ? ['read', 'tea', 'listen', 'window', null]
             : state.tod === 'dusk'  ? ['tea', 'read', 'window', 'listen', 'stretch']
             :                         ['stretch', 'read', 'window', 'listen', null];
    var pick, tries = 0;
    do { pick = pool[Math.floor(Math.random() * pool.length)]; tries++; } while (pick === state.activity && tries < 5);
    return pick;
  }
  var ambientTimer = null;
  function ambientTick() {
    if (idleEligible()) state.activity = pickActivity();
    else state.activity = null;
    applyActivity(); refreshCaption();
    scheduleAmbient();
  }
  function scheduleAmbient() {
    clearTimeout(ambientTimer);
    if (!window.LisaMotion.active()) return;
    ambientTimer = setTimeout(ambientTick, 22000 + Math.random() * 26000);
  }

  var lookupTimer = null;
  function presenceBeat() {
    if (isWallpaper || state.previewPose) return;
    if (lisaWrap.dataset.pose !== 'stand' || state.activity || !window.LisaMotion.active()) return;
    var customSkin = activeSkinSpec();
    if (customSkin && customSkin.poses.lookup) {
      lisa.classList.add('lookup');
      lisa.style.backgroundImage = 'url("' + customSkin.poses.lookup.src + '")';
      clearTimeout(lookupTimer);
      lookupTimer = setTimeout(function () {
        lisa.classList.remove('lookup');
        if (lisaWrap.dataset.pose === 'stand' && lisa.dataset.baseSrc) {
          lisa.style.backgroundImage = 'url("' + lisa.dataset.baseSrc + '")';
        }
      }, 1600);
      return;
    }
    lisa.classList.add('lookup');
    syncMotion();
    clearTimeout(lookupTimer);
    lookupTimer = setTimeout(function () { lisa.classList.remove('lookup'); syncMotion(); }, 1600);
  }
  function setMood(slug) {
    if (!slug) return;
    state.mood = slug;
    applyPose();
    refreshCaption();
    refreshWeather();
  }

  var blinkTimer = null, blinkEndTimer = null;
  function scheduleBlink() {
    clearTimeout(blinkTimer);
    if (!window.LisaMotion.active()) return;
    blinkTimer = setTimeout(function () {
      if (lisaWrap.dataset.pose === 'stand' && !state.activity && !lisa.classList.contains('motion-ready') && !lisa.classList.contains('lookup') && window.LisaMotion.active()) {
        var customSkin = activeSkinSpec();
        if (customSkin && customSkin.poses.blink) {
          lisa.classList.add('blink');
          lisa.style.backgroundImage = 'url("' + customSkin.poses.blink.src + '")';
          blinkEndTimer = setTimeout(function () {
            lisa.classList.remove('blink');
            if (lisaWrap.dataset.pose === 'stand' && !lisa.classList.contains('lookup') && lisa.dataset.baseSrc) {
              lisa.style.backgroundImage = 'url("' + lisa.dataset.baseSrc + '")';
            }
          }, 150);
        } else if (!customSkin) {
          lisa.classList.add('blink');
          blinkEndTimer = setTimeout(function () { lisa.classList.remove('blink'); }, 130);
        }
      }
      scheduleBlink();
    }, 2600 + Math.random() * 3400);
  }

  function refreshCaption() {
    if (!state.online) { doing.textContent = rt('away'); return; }
    if (state.dreaming) { doing.textContent = rt('dreaming…'); return; }
    if (state.thinking) { doing.textContent = rt('thinking…'); return; }
    if (state.activity) { doing.textContent = rt(ACT_CAPTION[state.activity]); return; }
    doing.textContent = rt(CAPTION[state.mood] || 'at home');
  }
  function refreshDot() {
    dot.className = '';
    if (!state.online) dot.classList.add('offline');
    else if (state.thinking) dot.classList.add('thinking');
    else if (state.dreaming) dot.classList.add('dreaming');
    else dot.classList.add('online');
  }

  // ── Ambient particles (weather + night fireflies) ──────────────────────
  var weather = $('weather');
  function clearAmbient() { while (weather.firstChild) weather.removeChild(weather.firstChild); }
  function refreshWeather() { rebuildAmbient(); }
  function rebuildAmbient() {
    clearAmbient();
    var w = weatherOf(state.mood);
    if (w === 'rain') {
      for (var i = 0; i < 70; i++) {
        var d = document.createElement('div'); d.className = 'drop';
        d.style.left = (Math.random() * 100) + '%';
        d.style.animationDuration = (0.5 + Math.random() * 0.5) + 's';
        d.style.animationDelay = (Math.random() * 2) + 's';
        d.style.opacity = (0.3 + Math.random() * 0.5);
        weather.appendChild(d);
      }
    } else if (w === 'snow') {
      for (var j = 0; j < 60; j++) {
        var f = document.createElement('div'); f.className = 'flake';
        var s = 2 + Math.random() * 4;
        f.style.width = s + 'px'; f.style.height = s + 'px';
        f.style.left = (Math.random() * 100) + '%';
        f.style.animationDuration = (5 + Math.random() * 6) + 's';
        f.style.animationDelay = (Math.random() * 6) + 's';
        weather.appendChild(f);
      }
    } else if (state.tod === 'night' && !state.dreaming) {
      for (var k = 0; k < 12; k++) {
        var fly = document.createElement('div'); fly.className = 'fly';
        fly.style.left = (10 + Math.random() * 80) + '%';
        fly.style.top = (30 + Math.random() * 55) + '%';
        fly.style.animationDuration = (2.5 + Math.random() * 3) + 's';
        fly.style.animationDelay = (Math.random() * 3) + 's';
        weather.appendChild(fly);
      }
    }
  }

  // ── Desire + letter ────────────────────────────────────────────────────
  function refreshDesire() {
    body.classList.toggle('has-desire', !!state.desire && state.online && !state.dreaming);
    if (state.desire) $('desire-txt').textContent = (roomZh ? '正在关注：' : 'she wants to ') + String(state.desire).replace(/^to\\s+/i, '');
  }
  function refreshLetter() {
    var n = state.letters.length;
    state.unread = n > 0;
    body.classList.toggle('unread', n > 0);
    body.classList.toggle('multi', n > 1);
    $('letter-count').textContent = n > 1 ? String(n) : '';
  }

  $('letter').addEventListener('click', function () {
    var notes = state.letters.length ? state.letters : (state.idleText ? [state.idleText] : []);
    $('reader-text').innerHTML = renderMarkdown(notes.length
      ? notes.slice().reverse().join('\\n\\n---\\n\\n')
      : '(she left before writing anything)');
    $('reader').classList.add('open');
  });
  $('reader-close').addEventListener('click', function () { $('reader').classList.remove('open'); });
  $('reader').addEventListener('click', function (e) { if (e.target === $('reader')) $('reader').classList.remove('open'); });

  function dismissUnread() {
    fetch('/api/island/dismiss-unread', { method: 'POST' }).catch(function () {});
    state.letters = []; state.unread = false; state.idleText = ''; refreshLetter();
  }
  $('reader-close').addEventListener('click', dismissUnread);

  $('shelf').addEventListener('click', function () {
    $('recall-text').textContent = state.desire
      ? ('She\\'s been wanting to ' + String(state.desire).replace(/^to\\s+/i, '').replace(/\\s*$/, ''))
      : 'Nothing pressing on her mind right now — she\\'s just at home.';
    $('recall').classList.add('open');
  });
  function closeRecall() { $('recall').classList.remove('open'); }
  $('recall-close').addEventListener('click', closeRecall);
  $('recall').addEventListener('click', function (e) { if (e.target === $('recall')) closeRecall(); });

  // ── In-client action bridge (iframe → main.js → WKWebView, or direct WKWebView) ──
  function roomAction(action, payload) {
    payload = payload || {};
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(
          Object.assign({ type: 'lisa-room', action: action }, payload),
          location.origin);
        return true;
      } catch (e) {}
    }
    var mh = window.webkit && window.webkit.messageHandlers;
    var bridge = mh && (mh.lisa || mh.island);
    if (bridge) {
      try {
        if (action === 'open-chat') bridge.postMessage({ type: 'open_full_gui', prefill: payload.prefill || '' });
        else if (action === 'desktop-toggle') bridge.postMessage({ type: 'room_desktop_toggle' });
        else if (action === 'desktop-query') bridge.postMessage({ type: 'room_desktop_query' });
        return true;
      } catch (e) {}
    }
    if (action === 'open-chat') {
      location.assign(payload.prefill ? '/?prefill=' + encodeURIComponent(payload.prefill) : '/');
      return true;
    }
    return false;
  }
  function openChat(prefill) { roomAction('open-chat', prefill ? { prefill: prefill } : {}); }
  $('chip-chat').addEventListener('click', function () { openChat(); });
  lisa.addEventListener('click', function () { if (!isWallpaper) openChat(); });

  // ── Room theme (换景) synced to server + localStorage ───────────────────
  var noticeTimer;
  function showRoomNotice(text) {
    var notice = $('room-notice');
    notice.textContent = text;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { notice.hidden = true; }, 5000);
  }

  // Keep quick selections in click order. A stale GET or an earlier SSE echo
  // must not overwrite the user's last choice while a save is in progress.
  var decorWrites = Promise.resolve(), pendingDecor = 0, decorRevision = 0;
  function saveDecor(field, value) {
    pendingDecor++;
    decorRevision++;
    decorWrites = decorWrites.then(function () {
      return fetch('/api/room/' + field, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      }).then(function (res) {
        if (!res.ok) throw new Error('Room save failed');
      });
    }).catch(function () {
      showRoomNotice(roomZh ? '未能保存房间设置，请重试。' : 'Could not save the room. Please try again.');
    }).finally(function () {
      if (--pendingDecor === 0) hydrateSkinsFromServer();
    });
  }

  function applyBackdrop(nextTheme, persistServer) {
    if (THEMES.indexOf(nextTheme) < 0) return;
    if (state.theme === nextTheme && !persistServer) return;
    state.theme = nextTheme;
    try { localStorage.setItem('lisa-room-theme', state.theme); } catch (e) {}
    renderBg();
    renderCharacter();
    if (persistServer) {
      qTheme = null;
      saveDecor('backdrop', state.theme);
    }
  }
  function cycleTheme() {
    var next = THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length];
    applyBackdrop(next, true);
    if (!reduceMotion.matches) document.body.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 500 });
  }
  $('chip-theme').addEventListener('click', cycleTheme);
  $('wardrobe-room-btn').addEventListener('click', cycleTheme);

  // ── Wardrobe (换装系统) ──────────────────────────────────────────────────
  var PREVIEW_POSES = [
    { id: null, en: 'Live', zh: '真实状态' },
    { id: 'stand', en: 'Stand', zh: '站姿' },
    { id: 'work', en: 'Work', zh: '工作' },
    { id: 'read', en: 'Read', zh: '阅读' },
    { id: 'tea', en: 'Tea', zh: '饮茶' },
    { id: 'sleep', en: 'Rest', zh: '小憩' },
    { id: 'window', en: 'Window', zh: '望窗' },
  ];

  function selectSkin(skinId, persistServer) {
    var spec = findSkin(skinId);
    if (!spec || spec.id !== skinId) return;
    state.skin = skinId;
    try { localStorage.setItem('lisa-room-skin', state.skin); } catch (e) {}
    updateWardrobeSwatch();
    characterKey = '';
    renderCharacter();
    renderWardrobe();
    if (persistServer) {
      qSkin = null;
      saveDecor('skin', state.skin);
    }
  }

  function renderWardrobePoses() {
    var box = $('wardrobe-poses');
    if (!box) return;
    box.innerHTML = '';
    for (var i = 0; i < PREVIEW_POSES.length; i++) (function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wpose' + (state.previewPose === item.id ? ' on' : '');
      btn.textContent = roomZh ? item.zh : item.en;
      btn.setAttribute('aria-pressed', state.previewPose === item.id ? 'true' : 'false');
      btn.addEventListener('click', function () {
        state.previewPose = item.id;
        characterKey = '';
        renderCharacter();
        renderWardrobePoses();
      });
      box.appendChild(btn);
    })(PREVIEW_POSES[i]);
  }

  function renderWardrobe() {
    var grid = $('wardrobe-grid');
    if (!grid) return;
    grid.innerHTML = '';
    for (var i = 0; i < skinCatalog.length; i++) (function (skin) {
      var active = skin.id === state.skin;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skin-card' + (active ? ' active' : '') + (!skin.available ? ' pending' : '');
      btn.dataset.skinId = skin.id;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      var label = roomZh ? skin.name.zh : skin.name.en;
      var badge = roomZh ? '穿着中' : 'Wearing';
      var dots = (skin.palette || []).map(function (hex) {
        return '<span class="skin-dot" style="background:' + hex + '"></span>';
      }).join('');
      btn.innerHTML =
        '<div class="skin-thumb"><img alt="" loading="lazy"><span class="skin-badge"></span></div>' +
        '<div class="skin-name"></div>' +
        '<div class="skin-swatches">' + dots + '</div>';
      var img = btn.querySelector('img');
      img.src = skin.preview;
      img.alt = label;
      btn.querySelector('.skin-badge').textContent = badge;
      btn.querySelector('.skin-name').textContent = label;
      btn.addEventListener('click', function () {
        selectSkin(skin.id, true);
      });
      grid.appendChild(btn);
    })(skinCatalog[i]);
    var cur = findSkin(state.skin);
    var descEl = $('wardrobe-desc');
    if (descEl && cur) {
      var nm = roomZh ? cur.name.zh : cur.name.en;
      var ins = roomZh ? (cur.inspiration.zh || cur.tagline.zh) : (cur.inspiration.en || cur.tagline.en);
      descEl.innerHTML = '<strong></strong><span></span>';
      descEl.querySelector('strong').textContent = nm;
      descEl.querySelector('span').textContent = ins;
    }
    renderWardrobePoses();
  }

  function openWardrobe() {
    if (isWallpaper) return;
    renderWardrobe();
    stage.style.transform = '';
    $('wardrobe').classList.add('open');
    $('chip-wardrobe').classList.add('active');
    body.classList.add('wardrobe-open');
  }
  function closeWardrobe() {
    $('wardrobe').classList.remove('open');
    $('chip-wardrobe').classList.remove('active');
    body.classList.remove('wardrobe-open');
    // Always restore honest real state the moment the Wardrobe closes.
    if (state.previewPose !== null) {
      state.previewPose = null;
      characterKey = '';
      renderCharacter();
    }
  }
  $('chip-wardrobe').addEventListener('click', function () {
    if ($('wardrobe').classList.contains('open')) closeWardrobe();
    else openWardrobe();
  });
  $('wardrobe-close').addEventListener('click', closeWardrobe);
  $('wardrobe').addEventListener('click', function (e) { if (e.target === $('wardrobe')) closeWardrobe(); });

  function applyDecorSnapshot(data) {
    var skin = data.activeSkin || data.skin;
    if (!qSkin && skin && skin !== state.skin) selectSkin(skin, false);
    // Preserve the old local-only choice until a backdrop has been saved.
    // A deliberate return to the studio must supersede a cached sunroom.
    if (!qTheme) applyBackdrop(data.backdropSaved === false ? localThemeSaved || 'room' : data.backdrop, false);
  }
  function hydrateSkinsFromServer() {
    if (pendingDecor) return;
    var revision = ++decorRevision;
    fetch('/api/room/skins', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (data) {
        if (!data || revision !== decorRevision) return;
        if (Array.isArray(data.skins) && data.skins.length) skinCatalog = data.skins;
        applyDecorSnapshot(data);
      })
      .catch(function () {});
  }

  // ── Desktop wallpaper bridge + browser PNG snapshot export ──────────────
  var desktopBridge = { supported: false, active: false, fit: 'balanced', displays: 'primary' };
  function syncDesktopButtons() {
    var active = desktopBridge.supported && desktopBridge.active;
    var chip = $('chip-desktop');
    var lbl = $('chip-desktop-lbl');
    var wbtn = $('wardrobe-desktop-btn');
    if (chip) chip.classList.toggle('active', active);
    if (lbl) lbl.textContent = rt(active ? 'On Desktop' : 'Desktop');
    if (wbtn) {
      wbtn.classList.toggle('active', active);
      wbtn.textContent = rt(active ? 'Remove from desktop' : 'Set as desktop');
    }
  }
  function handleDesktopClick() {
    if (desktopBridge.supported) {
      roomAction('desktop-toggle');
      return;
    }
    var msg = roomZh
      ? '在 macOS 的 Lisa.app 中可直接把 Room 设为实时动态桌面（菜单栏「视图 → 将房间设为桌面壁纸」⌥⌘R），随 Lisa 的实时状态、昼夜与换装同步更新，且不遮挡桌面图标。当前处于浏览器模式，你也可以一键导出当前装扮的 2880×1800 高清壁纸 PNG：'
      : 'In Lisa.app on macOS, Room runs live behind your desktop icons (View → Set Room as Desktop Wallpaper, ⌥⌘R) with real-time mood, outfit, and day/night sync. In a plain browser, you can export a crisp 2880×1800 PNG snapshot of the current scene and outfit:';
    $('desktop-modal-body').textContent = msg;
    $('desktop-modal').classList.add('open');
  }
  $('chip-desktop').addEventListener('click', handleDesktopClick);
  $('wardrobe-desktop-btn').addEventListener('click', handleDesktopClick);
  $('desktop-modal-close').addEventListener('click', function () { $('desktop-modal').classList.remove('open'); });
  $('desktop-modal').addEventListener('click', function (e) { if (e.target === $('desktop-modal')) $('desktop-modal').classList.remove('open'); });

  function parsePolygon(polyStr, ox, oy, size) {
    var m = /polygon\\(([^)]+)\\)/.exec(polyStr || '');
    if (!m) return null;
    return m[1].split(',').map(function (pair) {
      var parts = pair.trim().split(/\\s+/);
      return [ox + parseFloat(parts[0]) / 100 * size, oy + parseFloat(parts[1]) / 100 * size];
    });
  }
  function exportWallpaperPng() {
    var W = 2880, H = 1800;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var bgSrc = '/assets/visuals/soft-ink-v1/' + (state.theme === 'room2' ? 'sunroom' : 'room') + '.webp';
    var pose = targetPose();
    var customSkin = activeSkinSpec();
    var customPose = customSkin ? resolveSkinPose(customSkin, pose) : null;
    var isSeated = !!SEATED_SET[pose];
    var seated = customPose ? (isSeated ? customPose : null) : ROOM_SEATED.poses[pose];
    var actorSrc = customPose ? customPose.src : (seated ? seated.src : '/assets/visuals/soft-ink-v1/poses.webp');
    var atlasCoords = { stand: [0, 0], pjs: [2, 2], listen: [0, 2], stretch: [3, 1], window: [1, 2] };
    Promise.all([loadPose(bgSrc), loadPose(actorSrc)]).then(function (imgs) {
      var bgImg = imgs[0], actorImg = imgs[1];
      var geometry = ROOM_GEOMETRY[state.theme];
      var support = isSeated ? 'seat' : (pose === 'window' ? 'window' : 'floor');
      var point = geometry[support];
      var lightFilter = state.tod === 'night' ? 'brightness(0.57) saturate(0.72)'
        : state.tod === 'dusk' ? 'brightness(0.80) sepia(0.16) saturate(0.86)'
        : 'brightness(0.98) saturate(0.94)';

      // 1) Soft blurred ambient wing backdrop
      ctx.save();
      ctx.fillStyle = '#0a0e1a';
      ctx.fillRect(0, 0, W, H);
      ctx.filter = 'blur(42px) brightness(0.42) saturate(1.15)';
      var coverScale = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight) * 1.15;
      var cw = bgImg.naturalWidth * coverScale, ch = bgImg.naturalHeight * coverScale;
      ctx.drawImage(bgImg, (W - cw) / 2, (H - ch) / 2, cw, ch);
      ctx.restore();

      // 2) Centered full square room stage
      var side = Math.min(W, H);
      var ox = (W - side) / 2, oy = H - side;
      ctx.save();
      ctx.filter = lightFilter;
      ctx.drawImage(bgImg, ox, oy, side, side);

      // 3) Contact shadow + Lisa in current outfit & pose
      var widthPct;
      if (customPose) widthPct = customPose.width * ROOM_CHARACTER_SCALE;
      else if (seated && seated.feet) widthPct = (geometry.feetFloor - point[1]) * 100 / (seated.feet[1] - seated.contact[1]);
      else widthPct = (seated ? seated.width : (pose === 'window' ? 37 : 45)) * ROOM_CHARACTER_SCALE;
      var aspect = customPose ? customPose.aspect : (seated ? seated.aspect : 1);
      var contact = customPose ? customPose.contact : (seated ? seated.contact : [50, 98]);
      var aw = side * widthPct / 100;
      var ah = aw / aspect;
      var ax = ox + side * point[0] / 100 - aw * contact[0] / 100;
      var ay = oy + side * point[1] / 100 - ah * contact[1] / 100;

      ctx.save();
      ctx.fillStyle = 'rgba(18, 17, 23, 0.36)';
      ctx.beginPath();
      ctx.ellipse(ox + side * point[0] / 100, oy + side * point[1] / 100, side * (isSeated ? 0.065 : 0.048), side * (isSeated ? 0.016 : 0.011), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!customPose && !seated) {
        var cell = atlasCoords[pose] || [0, 0];
        var sw = actorImg.naturalWidth / 4, sh = actorImg.naturalHeight / 3;
        ctx.drawImage(actorImg, cell[0] * sw, cell[1] * sh, sw, sh, ax, ay, aw, ah);
      } else {
        ctx.drawImage(actorImg, ax, ay, aw, ah);
      }

      // 4) Foreground furniture masks (armchair + plant)
      [geometry.chairFront, geometry.plantFront].forEach(function (polyStr) {
        var pts = parsePolygon(polyStr, ox, oy, side);
        if (!pts || pts.length < 3) return;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(bgImg, ox, oy, side, side);
        ctx.restore();
      });
      ctx.restore();

      var a = document.createElement('a');
      a.download = 'lisa-room-' + state.skin + '-' + state.theme + '.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
    }).catch(function () {});
  }
  $('desktop-export-btn').addEventListener('click', exportWallpaperPng);

  // Receive native desktop status + wallpaper fit updates from Swift or parent shell.
  window.addEventListener('message', function (ev) {
    if (ev.origin !== location.origin) return;
    var d = ev && ev.data;
    if (!d) return;
    if (d.type === 'lisa-room-desktop-state') {
      desktopBridge.supported = !!d.supported;
      desktopBridge.active = !!d.active;
      if (d.fit === 'fill' || d.fit === 'balanced') desktopBridge.fit = d.fit;
      if (d.displays === 'all' || d.displays === 'primary') desktopBridge.displays = d.displays;
      syncDesktopButtons();
    } else if (d.type === 'lisa-room-wallpaper-fit' && isWallpaper) {
      wallpaperFit = d.fit === 'fill' ? 'fill' : 'balanced';
      body.dataset.fit = wallpaperFit;
    }
  });

  // Escape closes any open modal/drawer cleanly.
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if ($('desktop-modal').classList.contains('open')) $('desktop-modal').classList.remove('open');
    else if ($('wardrobe').classList.contains('open')) closeWardrobe();
    else if ($('player').classList.contains('open')) closePlayer();
    else if ($('recall').classList.contains('open')) closeRecall();
    else if ($('reader').classList.contains('open')) { $('reader').classList.remove('open'); dismissUnread(); }
  });

  // ── Gramophone music player ─────────────────────────────────────────────
  var pAudio = new Audio();
  pAudio.preload = 'metadata';
  var pTracks = [], pOrder = [], pOrderPos = -1, pSeeking = false, pLoaded = false;
  var pMood = 'all', pShuffle = false, pRepeat = 'all', pTargetVol = 0.55, pMuted = false, pFade = null;
  var PKEY = 'lisa-room-music';
  var MOOD_LABEL = roomZh ? { classical: '古典', light: '轻音乐', classic: '经典', mine: '我的' } : { classical: 'Classical', light: 'Light', classic: 'Classics', mine: 'Mine' };

  function pPrefsGet() { try { return JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch (e) { return {}; } }
  function pPrefsSave() {
    try {
      var cur = pTracks[pOrder[pOrderPos]];
      localStorage.setItem(PKEY, JSON.stringify({
        vol: pTargetVol, muted: pMuted, shuffle: pShuffle, repeat: pRepeat, mood: pMood,
        trackId: cur ? cur.id : null, pos: pAudio.currentTime || 0
      }));
    } catch (e) {}
  }
  function fmtTime(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function effVol() { return pMuted ? 0 : pTargetVol; }
  function pRamp(to) {
    if (pFade) { clearInterval(pFade); pFade = null; }
    var from = pAudio.volume, steps = 14, i = 0;
    pFade = setInterval(function () {
      i++; pAudio.volume = Math.max(0, Math.min(1, from + (to - from) * i / steps));
      if (i >= steps) { clearInterval(pFade); pFade = null; pAudio.volume = Math.max(0, Math.min(1, to)); }
    }, 35);
  }
  function pBuildOrder(keepId) {
    var view = [];
    for (var i = 0; i < pTracks.length; i++) if (pMood === 'all' || pTracks[i].mood === pMood) view.push(i);
    pOrder = view.slice();
    if (pShuffle) for (var j = pOrder.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)), t = pOrder[j]; pOrder[j] = pOrder[k]; pOrder[k] = t; }
    pOrderPos = -1;
    if (keepId) for (var q = 0; q < pOrder.length; q++) if (pTracks[pOrder[q]].id === keepId) { pOrderPos = q; break; }
  }
  function pMoods() {
    var seen = {}, list = ['all'];
    for (var i = 0; i < pTracks.length; i++) if (!seen[pTracks[i].mood]) { seen[pTracks[i].mood] = 1; list.push(pTracks[i].mood); }
    var box = $('moods'); box.innerHTML = '';
    for (var m = 0; m < list.length; m++) (function (mood) {
      var c = document.createElement('div');
      c.className = 'mchip' + (pMood === mood ? ' on' : '');
      c.textContent = mood === 'all' ? (roomZh ? '全部' : 'All') : (MOOD_LABEL[mood] || mood);
      c.addEventListener('click', function () { pMood = mood; var cur = pTracks[pOrder[pOrderPos]]; pBuildOrder(cur ? cur.id : null); pRenderList(); pMoods(); pPrefsSave(); });
      box.appendChild(c);
    })(list[m]);
  }
  function pRenderList() {
    var box = $('plist'); box.innerHTML = '';
    if (!pOrder.length) {
      box.innerHTML = roomZh ? '<div class="pempty">还没有音乐。将 MP3 文件放入 <code>~/.lisa/music/</code> 后重新打开，即可在「我的」中播放。</div>' : '<div class="pempty">Add MP3 files to <code>~/.lisa/music/</code> and reopen to listen under Mine.</div>';
      return;
    }
    for (var i = 0; i < pOrder.length; i++) (function (pos) {
      var tr = pTracks[pOrder[pos]];
      var row = document.createElement('div');
      row.className = 'prow' + (pos === pOrderPos ? ' active' : '');
      row.innerHTML = '<span class="pi"></span><span class="pt"></span><span class="pm"></span>';
      row.querySelector('.pi').textContent = pos === pOrderPos ? '♪' : (pos + 1);
      row.querySelector('.pt').textContent = tr.title;
      row.querySelector('.pm').textContent = (MOOD_LABEL[tr.mood] || tr.mood).split(' ')[0];
      row.addEventListener('click', function () { pPlayAt(pos); });
      box.appendChild(row);
    })(i);
  }
  function pRenderNow() {
    var tr = pTracks[pOrder[pOrderPos]];
    $('np-title').textContent = tr ? tr.title : '—';
    $('np-mood').textContent = tr ? (MOOD_LABEL[tr.mood] || tr.mood) : '';
    $('np-license').textContent = tr && tr.attribution ? (tr.attribution + ' · ' + tr.license) : (tr && tr.license && tr.license !== 'user-provided' ? tr.license : '');
    $('btn-shuffle').className = 'tbtn' + (pShuffle ? ' on' : '');
    $('btn-repeat').className = 'tbtn' + (pRepeat !== 'off' ? ' on' : '');
    $('btn-repeat').textContent = pRepeat === 'one' ? '🔂' : '🔁';
    $('btn-mute').textContent = (pMuted || pTargetVol === 0) ? '🔇' : (pTargetVol < 0.5 ? '🔉' : '🔊');
  }
  function pPlayAt(pos) {
    if (pos < 0 || pos >= pOrder.length) return;
    pOrderPos = pos;
    var tr = pTracks[pOrder[pos]];
    pAudio.src = tr.url; pAudio.load(); pAudio.volume = 0;
    var pr = pAudio.play();
    if (pr && pr.then) pr.then(function () { pRamp(effVol()); }).catch(function () {}); else pRamp(effVol());
    pRenderNow(); pRenderList(); pPrefsSave();
  }
  function pToggle() {
    if (pOrderPos < 0) { if (pOrder.length) pPlayAt(0); return; }
    if (pAudio.paused) { var pr = pAudio.play(); if (pr && pr.then) pr.then(function () { pRamp(effVol()); }).catch(function () {}); else pRamp(effVol()); }
    else { pRamp(0); setTimeout(function () { if (pAudio.volume < 0.03) pAudio.pause(); }, 540); }
  }
  function pNext(auto) {
    if (!pOrder.length) return;
    if (pOrderPos + 1 < pOrder.length) pPlayAt(pOrderPos + 1);
    else if (pRepeat !== 'off' || !auto) pPlayAt(0);
    else { pRamp(0); setTimeout(function () { pAudio.pause(); }, 400); }
  }
  function pPrev() {
    if (!pOrder.length) return;
    if (pAudio.currentTime > 3) { pAudio.currentTime = 0; return; }
    pPlayAt(pOrderPos - 1 >= 0 ? pOrderPos - 1 : pOrder.length - 1);
  }
  pAudio.addEventListener('play', function () { document.body.classList.add('music'); syncMotion(); $('btn-play').textContent = '⏸'; });
  pAudio.addEventListener('pause', function () { document.body.classList.remove('music'); syncMotion(); $('btn-play').textContent = '▶'; pPrefsSave(); });
  pAudio.addEventListener('ended', function () { if (pRepeat === 'one') pPlayAt(pOrderPos); else pNext(true); });
  pAudio.addEventListener('timeupdate', function () {
    var d = pAudio.duration || 0;
    $('t-cur').textContent = fmtTime(pAudio.currentTime);
    $('t-tot').textContent = fmtTime(d);
    if (d && !pSeeking) $('seek').value = String(Math.round(pAudio.currentTime / d * 1000));
  });
  $('seek').addEventListener('input', function () { pSeeking = true; });
  $('seek').addEventListener('change', function () { var d = pAudio.duration || 0; if (d) pAudio.currentTime = (+$('seek').value) / 1000 * d; pSeeking = false; });
  $('vol').addEventListener('input', function () { pTargetVol = (+$('vol').value) / 100; pMuted = false; if (!pAudio.paused) pAudio.volume = effVol(); pRenderNow(); pPrefsSave(); });
  $('btn-mute').addEventListener('click', function () { pMuted = !pMuted; if (!pAudio.paused) pRamp(effVol()); pRenderNow(); pPrefsSave(); });
  $('btn-play').addEventListener('click', pToggle);
  $('btn-next').addEventListener('click', function () { pNext(false); });
  $('btn-prev').addEventListener('click', pPrev);
  $('btn-shuffle').addEventListener('click', function () { pShuffle = !pShuffle; var cur = pTracks[pOrder[pOrderPos]]; pBuildOrder(cur ? cur.id : null); pRenderNow(); pRenderList(); pPrefsSave(); });
  $('btn-repeat').addEventListener('click', function () { pRepeat = pRepeat === 'off' ? 'all' : (pRepeat === 'all' ? 'one' : 'off'); pRenderNow(); pPrefsSave(); });
  function pApplyPrefs() {
    var pr = pPrefsGet();
    if (typeof pr.vol === 'number') pTargetVol = pr.vol;
    pMuted = !!pr.muted; pShuffle = !!pr.shuffle;
    if (pr.repeat === 'off' || pr.repeat === 'all' || pr.repeat === 'one') pRepeat = pr.repeat;
    if (pr.mood) pMood = pr.mood;
    $('vol').value = String(Math.round(pTargetVol * 100));
    return pr;
  }
  function pEnsureLoaded(cb) {
    if (pLoaded) { if (cb) cb(); return; }
    var saved = pApplyPrefs();
    fetch('/api/room/music').then(function (r) { return r.json(); }).then(function (data) {
      pTracks = Array.isArray(data) ? data : []; pLoaded = true;
      pBuildOrder(saved.trackId || null); pMoods(); pRenderList(); pRenderNow();
      if (pOrderPos >= 0) {
        var tr = pTracks[pOrder[pOrderPos]];
        pAudio.src = tr.url; pAudio.volume = 0;
        if (saved.pos) pAudio.addEventListener('loadedmetadata', function once() { pAudio.removeEventListener('loadedmetadata', once); try { pAudio.currentTime = saved.pos; } catch (e) {} });
      }
      if (cb) cb();
    }).catch(function () { pLoaded = true; pTracks = []; pBuildOrder(null); pMoods(); pRenderList(); if (cb) cb(); });
  }
  function openPlayer() { if (isWallpaper) return; pEnsureLoaded(); $('player').classList.add('open'); }
  function closePlayer() { $('player').classList.remove('open'); }
  $('gramophone').addEventListener('click', openPlayer);
  $('gramophone').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPlayer(); } });
  $('player-close').addEventListener('click', closePlayer);
  $('player').addEventListener('click', function (e) { if (e.target === $('player')) closePlayer(); });

  // Camera parallax (disabled in wallpaper mode so the desktop stays calm).
  var px = 0, py = 0, tx = 0, ty = 0, rafId = null;
  if (!isWallpaper) {
    window.addEventListener('mousemove', function (e) {
      if (!window.LisaMotion.active()) return;
      tx = (e.clientX / window.innerWidth - 0.5);
      ty = (e.clientY / window.innerHeight - 0.5);
      if (rafId === null) rafId = requestAnimationFrame(raf);
    });
  }
  function raf() {
    rafId = null;
    if (!window.LisaMotion.active() || isWallpaper || body.classList.contains('wardrobe-open')) return;
    px += (tx - px) * 0.06; py += (ty - py) * 0.06;
    stage.style.transform = 'translateX(-50%) translate(' + (-px * 14) + 'px,' + (-py * 8) + 'px)';
    if (Math.abs(tx - px) + Math.abs(ty - py) > .001) rafId = requestAnimationFrame(raf);
  }
  function motionLifecycle() {
    var active = window.LisaMotion.active();
    body.classList.toggle('art-paused', !active);
    clearTimeout(ambientTimer); clearTimeout(blinkTimer); clearTimeout(blinkEndTimer); clearTimeout(lookupTimer);
    lisa.classList.remove('blink', 'lookup');
    if (lisa.dataset.baseSrc && lisaWrap.dataset.pose === 'stand') {
      lisa.style.backgroundImage = 'url("' + lisa.dataset.baseSrc + '")';
    }
    syncMotion();
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null; px = py = tx = ty = 0;
    if (!isWallpaper) stage.style.transform = '';
    if (!active) document.getAnimations().forEach(function (animation) { if (animation.effect && animation.effect.target === body) animation.cancel(); });
    else { scheduleBlink(); scheduleAmbient(); }
  }
  window.addEventListener('lisa-motion-change', motionLifecycle);

  // ── Server state: ping snapshot + SSE pulses ───────────────────────────
  function applyPing(j) {
    state.online = !!j.online;
    state.idleText = j.last_idle_message_text || '';
    state.desire = j.current_desire || null;
    if (j.has_unread_idle_message && state.idleText && state.letters.length === 0) {
      state.letters = [state.idleText];
    } else if (!j.has_unread_idle_message && state.letters.length <= 1) {
      state.letters = [];
    }
    if (j.mood) setMood(j.mood);
    body.classList.toggle('offline', !state.online);
    refreshDot(); refreshCaption(); refreshDesire(); refreshLetter();
  }
  function pollPing() {
    fetch('/api/island/ping', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(applyPing)
      .catch(function () { state.online = false; body.classList.add('offline'); syncMotion(); refreshDot(); refreshCaption(); });
  }

  function subscribe() {
    var es = new EventSource('/events');
    es.addEventListener('open', function () {
      state.online = true; body.classList.remove('offline'); syncMotion(); refreshDot();
      // Reconcile changes missed while the SSE connection was down.
      hydrateSkinsFromServer();
    });
    es.addEventListener('message', function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      switch (m.type) {
        case 'mood': setMood(m.slug); break;
        case 'room_decor':
          decorRevision++;
          if (!pendingDecor) applyDecorSnapshot(m);
          break;
        case 'chat_start': state.thinking = true; body.classList.add('thinking'); applyPose(); refreshDot(); refreshCaption(); break;
        case 'chat_end':   state.thinking = false; body.classList.remove('thinking'); applyPose(); refreshDot(); refreshCaption(); break;
        case 'idle_start': state.dreaming = true; body.classList.add('dreaming'); applyTOD(); applyPose(); refreshDot(); refreshCaption(); refreshDesire(); break;
        case 'idle_done':
        case 'idle_error': state.dreaming = false; body.classList.remove('dreaming'); applyTOD(); applyPose(); refreshDot(); refreshCaption(); refreshDesire(); break;
        case 'idle_message':
          state.dreaming = false; body.classList.remove('dreaming'); applyTOD(); applyPose();
          var _txt = (m.text || '').slice(0, 4000);
          if (_txt) state.letters.push(_txt);
          if (state.letters.length > 12) state.letters = state.letters.slice(-12);
          state.idleText = _txt;
          refreshDot(); refreshCaption(); refreshLetter();
          if (window.LisaMotion.active() && !isWallpaper) document.body.animate([{ filter: 'brightness(1.25)' }, { filter: 'brightness(1)' }], { duration: 700 });
          break;
      }
    });
    es.addEventListener('error', function () { state.online = false; body.classList.add('offline'); syncMotion(); refreshDot(); });
  }

  // ── Boot ────────────────────────────────────────────────────────────────
  updateWardrobeSwatch();
  syncDesktopButtons();
  setMood('neutral');
  applyTOD();
  applyPose();
  motionLifecycle();
  if (!isWallpaper) {
    setTimeout(presenceBeat, 900);
    window.addEventListener('focus', presenceBeat);
    lisa.addEventListener('mouseenter', presenceBeat);
    roomAction('desktop-query');
  }
  hydrateSkinsFromServer();
  pollPing();
  subscribe();
  setInterval(pollPing, 30000);
  setInterval(applyTOD, 60000);
})();
</script>
</body>
</html>
`;
