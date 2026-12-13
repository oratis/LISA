import { readFileSync } from "node:fs";
import { expressionCatalog } from "../expressions/catalog.js";
/**
 * Lisa.app chat HTML — the main /web shell.
 *
 * Extracted out of server.ts so the visual layer (CSS + body markup +
 * client JS) can evolve as one piece without bloating the server module.
 *
 * Design language follows reference/mockups/lisa-session-shell.html
 * (PLAN_UI_SESSION_SHELL_v1.0):
 *   - Glass-morphism dark UI ("Nebula") with cyan (#6ad4ff) brand accent,
 *     plus a light "Calm" theme via <body data-theme="calm"> (fnbar toggle)
 *   - 3-column shell: 272px sidebar (identity card · 3×3 nav grid ·
 *     session footer) · main view stack · 320px right panel (currently
 *     wanting · agents monitor · mail · last reflection)
 *
 * IDs preserved from the previous pixel-art shell so the existing
 * client-side JS (history loading, mood updates, modal panels, birth
 * ritual, cfg gate, attachments, send + SSE streaming) keeps working
 * unchanged:
 *   log, input, form, sendBtn, sessionId, fileInput, attachPreview,
 *   mascot, mascotTag, modalBg, modalTitle, modalBody, modalClose,
 *   cfgOverlay, cfgForm, cfgTitle, cfgReason, cfgConsole, cfgProvider,
 *   cfgKeyLabel, cfgKey, cfgBaseUrlField, cfgBaseUrl, cfgModelField, cfgModel,
 *   cfgSave, cfgError,
 *   birthOverlay, birthSteps, birthFinal, birthEnter, birthError, birthActions,
 *   attachBtn
 *
 * New IDs for the sidebar live blocks (wired in the trailing
 * "sidebar live wiring" script section):
 *   identitySub, sbDesire, sbClaudeCard, sbClaudeCount, sbClaudeRows,
 *   sbReflection, sbReflectionBody, sbSessionBadge,
 *   connPill, switcherOverlay, switcherInput, switcherList
 */

import { SOFT_INK_JS } from "./soft-ink.js";
import { MAIN_CSS } from "./lisa-css.js";
import { MAIN_CLIENT_JS } from "./lisa-client.js";
import { renderMarkdown } from "./md-render.js";

/**
 * Source-injected Markdown renderer (same pattern as agent-roster.ts →
 * island.ts): the browser runs this exact, unit-tested function rather than a
 * hand-escaped copy inside the no-interpolation MAIN_CLIENT_JS literal. It sits
 * in the same <script> right before MAIN_CLIENT_JS, so the client can call
 * `renderMarkdown(...)` directly.
 *
 * The leading `function __name(t){return t}` is an identity shim: when the
 * server runs under tsx, esbuild's keepNames wraps this function's nested
 * helpers in `__name(...)` calls that ride along in `.toString()`; the shim
 * makes them no-ops. The production tsc build emits no such calls, so it's
 * unused there. (md-render.test.ts rebuilds under the same shim.)
 */
const MD_RENDER_JS = `function __name(t){return t}\n${renderMarkdown}`;

const GAME_CLIENT_JS = ["game-import.js", "public-games.js"]
  .map((name) => readFileSync(new URL("./assets/client/" + name, import.meta.url), "utf8"))
  .join("\n");
const CONNECTOR_MARKS = readFileSync(
  new URL("./assets/connector-marks.svg", import.meta.url),
  "utf8",
);

/**
 * Content-Security-Policy for the shell (T-4).
 *
 * The page carries inline <script> blocks, so a policy without
 * 'unsafe-inline' needs a per-response nonce — which is the point: with a
 * nonce, an injected <script> (from a tool result, a mail subject, an agent's
 * output rendered as Markdown) cannot run, because the attacker cannot guess
 * the nonce. The stylesheet stays 'unsafe-inline': the client sets style="…"
 * on elements in dozens of places and nonces do not apply to style attributes.
 *
 * Every directive is as narrow as the shell actually needs:
 *   img-src / media-src   data: + blob: for attachment previews and recorded
 *                         dictation, which are read into object URLs.
 *   frame-src 'self'      the Room iframe loads /room from this origin.
 *   connect-src 'self'    fetch + EventSource only ever talk to the backend.
 *   object-src 'none'     nothing embeds plugins.
 * Applied to the main shell and bundled illustration gallery. JSON and
 * image responses do not need a document policy.
 */
export function mainHtmlCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob: data:",
    "connect-src 'self'",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join("; ");
}

/**
 * Render the shell. `nonce` is stamped on every inline <script> tag so they
 * survive the script-src above; omit it (the MAIN_HTML export below) and the
 * page is byte-identical to the pre-CSP version, which is what the tests and
 * any non-HTTP consumer want.
 */
export function renderMainHtml(
  opts: {
    nonce?: string;
    accountScope?: string;
    remoteFleet?: boolean;
    connectorCatalog?: boolean;
    chatControls?: boolean;
  } = {},
): string {
  const nonceAttr = opts.nonce ? ` nonce="${opts.nonce}"` : "";
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">${opts.accountScope && /^[a-f0-9]{24}$/.test(opts.accountScope) ? `<meta name="lisa-account-scope" content="${opts.accountScope}">` : ""}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>LISA</title>
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#07091a">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="LISA">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png">
<link rel="icon" type="image/png" href="/assets/lisa-mascot.png">
<style>
${MAIN_CSS}
</style>
</head><body>
<script${nonceAttr}>
// Apply appearance before any visible content, including first-run overlays.
(() => {
  let theme = 'system';
  try { theme = localStorage.getItem('lisa-theme'); } catch (_) {}
  const light = theme === 'calm' || (theme !== 'nebula' && !matchMedia('(prefers-color-scheme: dark)').matches);
  if (light) document.body.dataset.theme = 'calm';
  document.documentElement.style.colorScheme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]').content = light ? '#f5f6fa' : '#07091a';
})();
</script>

<!-- Right-panel default = COLLAPSED. Applied here, before .frame is parsed,
     so a fresh profile never flashes the 3-column layout during the long tail
     of inline JS at the end of <body>. MAIN_CLIENT_JS re-applies the same
     class idempotently and owns the toggle from then on. -->
<script${nonceAttr}>
try { if (localStorage.getItem('lisaRightbar') !== 'open') document.body.classList.add('rb-collapsed'); }
catch (e) { document.body.classList.add('rb-collapsed'); }
</script>

${opts.connectorCatalog ? CONNECTOR_MARKS : ""}
<div class="frame">

  <!-- ╔════════════════ Title bar (drag zone) ════════════════╗ -->
  <div class="titlebar">
    <button class="mobile-only mobile-icon" id="mobileMenuBtn" type="button" aria-label="Open navigation and sessions" aria-haspopup="dialog" aria-controls="mobileMenu" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h12M4 18h16"/></svg></button>
    <span class="titlebar-brand"><img class="mobile-only" id="mobileAvatar" src="/assets/icon-192.png" alt=""><span id="mobileName">Lisa</span></span><span class="session-tag" id="titlebarSession"></span>
    <!-- Backend liveness (UX-10). Hidden until the /events stream is down or
         has gone silent past the heartbeat window. -->
    <span class="conn-pill" id="connPill" role="status" aria-live="polite" hidden></span>
    <button class="mobile-only mobile-icon" id="mobileNewChat" type="button" aria-label="New chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 3l5 5M10 14l1-5 7-7 5 5-7 7-6 1Z"/></svg></button>
  </div>

  <!-- ╔════════════════ Sidebar ════════════════╗ -->
  <aside class="sidebar">

    <!-- Identity card -->
    <div class="identity">
      <a class="avatar-wrap" href="/assets/visuals/soft-ink-v1/gallery.html" target="_blank" rel="noopener" aria-label="Lisa illustrations and stickers">
        <img id="mascot" src="/assets/icon-192.png" alt="Lisa" draggable="false">
      </a>
      <div>
        <h1>Lisa</h1>
        <p class="sub" id="identitySub">—</p>
        <div class="mood" id="mascotTag">neutral</div>
        <!-- Lisa's current autonomous pursuit, compressed to two lines
             (moved out of the right rail — full text in the tooltip). -->
        <p class="identity-desire" id="sbDesire" title="">—</p>
      </div>
    </div>

    <!-- Primary navigation (3×3 tile grid view switcher — wired in setupConsole) -->
    <nav class="nav-list" id="navList">
      <button class="nav-item active" type="button" data-view="chat"><span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg></span><span class="nav-label">Chat</span></button>
      <button class="nav-item" type="button" data-view="dashboard"><span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg></span><span class="nav-label">Dashboard</span></button>
      <button class="nav-item" type="button" data-view="control"><span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/></svg></span><span class="nav-label">Control</span><span class="nav-tag" id="navAgentCount">0</span></button>
      <button class="nav-item" type="button" data-view="reve"><span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg></span><span class="nav-label">Rêve</span></button>
      <button class="nav-item" type="button" data-view="room"><span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg></span><span class="nav-label">Room</span></button>
      <button class="nav-item" type="button" data-view="sense"><span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg></span><span class="nav-label">Sense</span></button>
      <button class="nav-item" type="button" data-view="memory"><span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6h4M2 10h4M2 14h4M2 18h4"/><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M16 2v20"/></svg></span><span class="nav-label">Memory</span></button>
      <button class="nav-item" type="button" data-view="kb"><span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg></span><span class="nav-label">Knowledge</span></button>
      <button class="nav-item" type="button" data-view="settings"><span class="nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></span><span class="nav-label">Settings</span></button>
    </nav>

    <button class="sb-improve-btn" id="sbImproveBtn" type="button" title="Improve LISA (personal capabilities &amp; safe rollback)">✦ Improve LISA</button>

    <!-- (currently wanting / agents / mail / reflection → right panel) -->
    <!-- (SOUL/SKILLS/TOOLS/PLANS → top function bar; MEMORY → rail view) -->
    <!-- (Proactive / Compact toggles moved into the Settings rail view) -->

    <!-- Session tree — Lisa's own sessions as the first root group; the
         monitored-agent groups join as sibling roots (control-tree phase).
         Wired by the sidebar-live block (renderSessionTree). -->
    <div class="sb-sessions">
      <div class="sb-sessions-head">
        <h2>Sessions</h2>
        <span class="sb-head-actions">
          <button class="tree-mode-btn" id="sbTreeMode" type="button" title="Group by agent / by project">⇄</button>
          <button class="new-btn" id="sbNewSession" type="button" title="Start a new session">＋ New</button>
        </span>
      </div>
      <div class="tree" id="sessionTree"></div>
    </div>

    <!-- Footer: current session id -->
    <div class="sb-footer">
      <span class="session-id" id="sessionId">—</span>
      <span class="badge-count" id="sbSessionBadge" title="total sessions">·</span>
    </div>
  </aside>

  <!-- ╔════════════════ Main pane ════════════════╗ -->
  <div class="main">

    <!-- Chat view (default home) — function bar + log + attachments + composer -->
    <div class="view active" id="viewChat">

    <!-- Top icon function bar: session tabs (left) + quick panels
         + find (right). #tabStrip is rendered by the sidebar-live block. -->
    <div class="fnbar" id="fnbar">
      <div class="tabstrip" id="tabStrip"></div>
      <span class="fbar-spacer"></span>
      <input id="fnFind" class="fn-find" type="text" placeholder="find in chat…" autocomplete="off" style="display:none">
      <button class="fbtn" type="button" id="fnSearchBtn" title="Find in conversation (⌘F)" aria-label="Find"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></button>
      <button class="fbtn" type="button" id="fnKbSelect" title="Select messages to save to your Knowledge Base" aria-label="Save messages to knowledge base"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg></button>
      <span class="fbar-sep" aria-hidden="true"></span>
      <button class="fbtn" type="button" data-panel="soul" title="Soul" aria-label="Soul"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.2 6.6L21 12l-6.8 2.4L12 21l-2.2-6.6L3 12l6.8-2.4z"/></svg></button>
      <button class="fbtn" type="button" data-panel="skills" title="Skills" aria-label="Skills"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 10-12h-7z"/></svg></button>
      <button class="fbtn" type="button" data-panel="tools" title="Tools" aria-label="Tools"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></button>
      <button class="fbtn" type="button" data-panel="plans" title="Coding plans" aria-label="Coding plans"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg></button>
      <span class="fbar-sep" aria-hidden="true"></span>
      <button class="fbtn" type="button" id="fnMail" title="Mail" aria-label="Mail"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></button>
      <button class="fbtn" type="button" data-panel="pair" title="Connect Lisa Pocket" aria-label="Connect Lisa Pocket"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2" width="10" height="20" rx="2"/><line x1="11" y1="18" x2="13" y2="18"/></svg></button>
      <span class="fbar-sep" aria-hidden="true"></span>
      <button class="fbtn" type="button" id="fnPanel" title="Collapse / expand the right panel" aria-label="Toggle right panel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="15" y1="3" x2="15" y2="21"/></svg></button>
      <button class="fbtn" type="button" id="fnTheme" title="Theme: Nebula ↔ Calm" aria-label="Toggle theme"><svg id="fnThemeMoon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg><svg id="fnThemeSun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg></button>
      <button class="fbtn mobile-only" type="button" id="mobileToolsBtn" aria-label="Conversation actions" aria-haspopup="dialog" aria-controls="mobileTools" aria-expanded="false"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button>
    </div>

    <!-- Agent read-only stream (F1) — swaps in for the chat surface while
         an agent tab is active; wired by the sidebar-live block. -->
    <div id="agentStream">
      <div class="as-head" id="asHead"></div>
      <div class="as-perm" id="asPerm" style="display:none"></div>
      <div class="as-steps" id="asSteps"></div>
      <div class="as-foot" id="asFoot"></div>
    </div>

    <!-- Screen-reader status for the chat (aria-live): coarse turn state only
         ("Lisa is thinking" / "replying" / "finished"), never the streamed
         text — position:absolute via .sr-only so it takes no grid row. -->
    <div id="chatStatus" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>

    <!-- Chat log (messages, tool blocks, idle blocks injected here) -->
    <div id="log"></div>

    <!-- Attachment chip strip (above composer) -->
    <div id="attachPreview"></div>
    <div id="expressionDraft" hidden></div>

    <!-- Composer -->
    <form id="form">
      <!-- tabindex=-1: it is off-screened (1×1, opacity 0) and opened by the
           ＋ menu, so it must not be a keyboard Tab stop. -->
      <input type="file" id="fileInput" accept="image/*,.pdf,.txt,.md,.csv,.json" multiple tabindex="-1">
      <div class="plus-wrap">
        <button type="button" id="plusBtn" title="Chat options" aria-label="Chat options"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button>
        <div class="plus-menu" id="plusMenu">
          <button type="button" id="pmAttach"><span class="g" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg></span> Attach file</button>
          ${opts.connectorCatalog ? '<button type="button" id="pmConnectors"><span class="g" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M17.5 14v7M14 17.5h7"/></svg></span> Browse app connectors</button>' : ""}
          <button type="button" id="pmShot"><span class="g" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></span> Screenshot</button>
          <button type="button" id="pmShotContext"><span class="g" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></svg></span> Screenshot + front-window text</button>
        </div>
      </div>
      <button type="button" id="expressionPickerBtn" aria-label="Lisa stickers" title="Lisa stickers"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 14c1 4 7 4 8 0M8 9h.01M16 9h.01"/></svg></button>
      <button type="button" id="recordBtn" title="Dictate — speak and Lisa drops polished text in the box (hold to record a summary)" aria-label="Dictate"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="19" x2="12" y2="22"/></svg></button>
      <textarea id="input" rows="1" aria-label="Message Lisa" placeholder="Message Lisa…" title="Enter to send · Shift+Enter for a new line"></textarea>
      <button type="submit" id="sendBtn" aria-label="Send message" title="Send message">
        <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M12 19V5m-6 6 6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Send</span>
      </button>
      ${
        opts.chatControls
          ? `<div class="chat-controls" id="chatControls" hidden>
        <details class="permission-menu" id="permissionMenu">
          <summary id="chatPermission"></summary>
          <div class="permission-options" id="permissionOptions"></div>
        </details>
        <select id="chatModel" aria-label="Chat model"></select>
        <select id="chatEffort" aria-label="Reasoning effort" hidden></select>
      </div>`
          : ""
      }
    </form>
    </div><!-- /#viewChat -->

    <!-- Console views (populated lazily by setupConsole in lisa-client.ts) -->
    <section class="view" id="viewDashboard"></section>
    <section class="view" id="viewControl"${opts.remoteFleet ? ' data-remote-fleet="true"' : ""}></section>
    <section class="view" id="viewReve"></section>
    <section class="view" id="viewRoom">
      <iframe id="roomFrame" title="Lisa's room" style="flex:1;width:100%;border:0;display:block;background:#0a0e1a"></iframe>
    </section>
    <section class="view" id="viewSense"></section>
    <section class="view" id="viewMemory"></section>
    <section class="view" id="viewKb"></section>
    <section class="view" id="viewMail"></section>
    <section class="view" id="viewTasks"></section>
    <section class="view" id="viewSettings"></section>
    <section class="view" id="viewImprove"></section>
  </div>

  <nav class="mobile-only mobile-tabs" id="mobileTabs" aria-label="Main navigation">
    <button class="mobile-tab" id="mobileMore" type="button" aria-label="More" aria-haspopup="dialog" aria-controls="mobileMenu" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg><span>More</span></button>
  </nav>

  <!-- ╔════════════════ Right panel (status rail) ════════════════╗
       The relocated sidebar lower half as one structured panel:
       uniform sections + hairlines (PLAN_UI_SESSION_SHELL_v1.0 §1.3).
       IDs are unchanged so the existing sidebar-live wiring keeps
       working (setupSidebarLive resolves them unguarded). -->
  <aside class="rightbar">

    <!-- Needs you — every agent decision waiting on the user, actionable
         inline (approve/deny/open). The rail's top slot: this is the
         multi-agent console's highest-value surface. -->
    <div class="rb-sec" id="sbNeeds">
      <div class="h">
        <div class="left">needs you</div>
        <!-- aria-live: a new approval request is announced ("2 agents need
             you") without the user having to find the rail. -->
        <div class="count" id="sbNeedsCount" aria-live="polite" aria-atomic="true"></div>
      </div>
      <div id="sbNeedsRows">
        <div class="session-empty">all clear ✓</div>
      </div>
    </div>

    <!-- Inspector — detail card for the session selected in the sidebar
         tree (agent or Lisa session; auto-selects the top problem session).
         #sbClaudeRows is the inspector body (id kept: setupSidebarLive
         resolves it unguarded); the live-agent count stays in the header. -->
    <div class="rb-sec" id="sbClaudeCard">
      <div class="h">
        <div class="left">inspector</div>
        <div class="count">▶︎ <span id="sbClaudeCount">0</span> live</div>
      </div>
      <div id="sbClaudeRows">
        <div class="session-empty">(idle)</div>
      </div>
      <button id="sbDelegateBtn" class="delegate-btn" type="button" title="Start an agent">
        ＋ delegate a task
      </button>
    </div>

    <!-- Mail digest (connect a mailbox → daily classified digest) -->
    <div class="rb-sec" id="sbMailCard">
      <div class="h">
        <div class="left">mail</div>
        <div class="count" id="sbMailCount"></div>
      </div>
      <div id="sbMailBody">
        <div class="session-empty">(not connected)</div>
      </div>
      <button id="sbMailConnectBtn" class="delegate-btn" type="button" title="Connect a mailbox">
        ＋ connect mailbox
      </button>
    </div>

    <!-- While you were away — Lisa's latest idle reflection. Hidden until
         one exists (same label as the chat's idle cards). -->
    <div class="rb-sec" id="sbReflection" style="display:none;">
      <div class="h">
        <div class="left">★ while you were away</div>
      </div>
      <p class="body-text" id="sbReflectionBody"></p>
    </div>

    <!-- Token source + usage (bottom of the rail; wired in setupSidebarLive) -->
    <div class="rb-sec" id="sbTokens">
      <div class="h">
        <div class="left">tokens</div>
        <div class="count" id="sbTokenModel"></div>
      </div>
      <div class="stats" id="sbTokenStats"></div>
      <div class="kvrows" id="sbTokenRows"></div>
    </div>

  </aside>
</div>

<!-- ╔════════════════ Overlays ════════════════╗ -->

<!-- The existing sidebar and action buttons move into these sheets on phones. -->
<dialog class="mobile-sheet" id="mobileMenu" aria-labelledby="mobileMenuTitle">
  <div class="mobile-sheet-head"><h2 id="mobileMenuTitle">Explore Lisa</h2><button class="mobile-icon" type="button" data-close-sheet aria-label="Close navigation">✕</button></div>
</dialog>
<dialog class="mobile-sheet" id="mobileTools" aria-labelledby="mobileToolsTitle">
  <div class="mobile-sheet-head"><h2 id="mobileToolsTitle">Conversation</h2><button class="mobile-icon" type="button" data-close-sheet aria-label="Close actions">✕</button></div>
  <div class="mobile-actions" id="mobileActions"></div>
</dialog>

<div class="modal-bg" id="modalBg">
  <div class="modal">
    <div class="modal-head">
      <div class="modal-title" id="modalTitle">…</div>
      <button class="modal-close" id="modalClose">Close · esc</button>
    </div>
    <div class="modal-body" id="modalBody">…</div>
  </div>
</div>

<!-- API key config overlay (shown if no key configured yet) -->
<div class="cfg-overlay" id="cfgOverlay">
  <div class="cfg-card">
    <div class="cfg-stars">✦  ✦  ✦  ✦  ✦</div>
    <div class="cfg-title" id="cfgTitle">SET · API · KEY</div>
    <!-- Only filled when the gate is REOPENED after a failed birth (UX-1):
         it explains why the user is looking at this form a second time. -->
    <div class="cfg-reason" id="cfgReason" style="display:none"></div>
    <div class="cfg-sub">
      Lisa needs one model API key to wake up.<br>
      <a id="cfgConsole" href="https://console.anthropic.com/" target="_blank" rel="noopener">Get one at console.anthropic.com</a>
    </div>
    <form id="cfgForm">
      <!-- Provider picker (UX-1 wave 2). Options are built at runtime from
           /api/config/status.providers, with a built-in table as the fallback
           for servers that don't report one yet. -->
      <label class="cfg-field">
        <span class="cfg-label">PROVIDER</span>
        <select class="cfg-input" id="cfgProvider"></select>
      </label>
      <label class="cfg-field">
        <span class="cfg-label" id="cfgKeyLabel">ANTHROPIC_API_KEY</span>
        <input class="cfg-input" id="cfgKey" type="password" autocomplete="off"
               spellcheck="false" placeholder="sk-ant-..." required>
      </label>
      <label class="cfg-field" id="cfgBaseUrlField" style="display:none">
        <span class="cfg-label">BASE URL <span class="opt">(OpenAI-compatible endpoint)</span></span>
        <input class="cfg-input" id="cfgBaseUrl" type="text" autocomplete="off"
               spellcheck="false" placeholder="https://host/v1">
      </label>
      <label class="cfg-field" id="cfgModelField">
        <span class="cfg-label">MODEL <span class="opt">(optional · provider default)</span></span>
        <input class="cfg-input" id="cfgModel" type="text" autocomplete="off"
               spellcheck="false" placeholder="claude-sonnet-4-6">
      </label>
      <div class="cfg-help">
        Saved to <code>~/.lisa/config.env</code> with mode 0600. Stays on this machine.
      </div>
      <div class="cfg-actions">
        <button class="cfg-save" id="cfgSave" type="submit">SAVE &amp; CONTINUE</button>
      </div>
      <div class="cfg-error" id="cfgError"></div>
    </form>
  </div>
</div>

<!-- ⌘K session switcher (UX-11). Hidden until opened; the list is built
     from the same session cache the sidebar tree uses. -->
<div class="kbd-overlay" id="switcherOverlay" hidden>
  <div class="kbd-panel" role="dialog" aria-modal="true" aria-label="Switch session">
    <input class="kbd-input" id="switcherInput" type="text" autocomplete="off"
           spellcheck="false" placeholder="Switch session…" aria-controls="switcherList">
    <div class="kbd-list" id="switcherList" role="listbox"></div>
  </div>
</div>

<!-- Birth ritual full-screen overlay -->
<div class="birth-overlay" id="birthOverlay">
  <div class="birth-content">
    <div class="birth-stars">✦  ✦  ✦  ✦  ✦</div>
    <div class="birth-title">B I R T H · R I T U A L</div>
    <div id="birthSteps"></div>
    <div class="birth-final" id="birthFinal"></div>
    <button class="birth-enter" id="birthEnter">ENTER</button>
    <div class="birth-error" id="birthError"></div>
    <!-- Cancel while streaming; Change key / Try again after a failure (UX-1).
         Empty and hidden otherwise. -->
    <div class="birth-actions" id="birthActions" style="display:none"></div>
    <div class="birth-stars" style="margin-top: 24px;">✦  ✦  ✦  ✦  ✦</div>
  </div>
</div>

<script${nonceAttr}>
${MD_RENDER_JS}
${SOFT_INK_JS}
window.LISA_EXPRESSION_CATALOG = ${JSON.stringify(expressionCatalog).replace(/</g, "\\u003c")};
${MAIN_CLIENT_JS}
${opts.connectorCatalog ? GAME_CLIENT_JS : ""}
</script>
</body></html>`;
}

/**
 * The nonce-less shell. Kept as a named export because every consumer that is
 * not an HTTP response (tests, tooling) wants a stable string, and because a
 * page served without the CSP header must not carry a nonce attribute that
 * says nothing.
 */
export const MAIN_HTML = renderMainHtml();
