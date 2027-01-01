# Changelog

All notable changes to this project. Format follows [Keep a Changelog](https://keepachangelog.com/),
versioning follows [SemVer](https://semver.org/).

Entries from 0.13.0 onward are generated from `docs/RELEASE_v*.md` by
`npm run changelog` — edit the release note, not this file. See
[docs/RELEASING.md](docs/RELEASING.md).

## [0.38.0] — 2027-01-02

Lisa 0.38.0 adds a **Keep Mac awake** control to the Mac menu bar. Start a timer for a long download or let Lisa keep your Mac awake while a local agent works. The display can sleep while the work continues.

- Start a session from the menu bar
- Follow local agents
- Combine conditions
- 在 Mac 上使用

[Release notes](docs/RELEASE_v0.38.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.38.0)

## [0.37.1] — 2026-12-31

Lisa 0.37.1 keeps Lisa in proportion as she moves from the rug to her chair. Both rooms now change with the light outside, and switching activities or outfits keeps Lisa in view while the next pose loads.

- Consistent proportions across seven outfits
- Quieter transitions
- Light and weather at the window
- Mac desktop and browser wallpapers
- Dependency updates

[Release notes](docs/RELEASE_v0.37.1.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.37.1)

## [0.37.0] — 2026-12-31

Lisa 0.37.0 adds six outfits to Room. Choose an outfit and a backdrop once, then see them in the main app, the Room window and on your Mac desktop. In a browser, you can download a 2880 × 1800 PNG of the scene.

- Try on an outfit
- Set Room as your desktop
- Cloud billing and payment history

[Release notes](docs/RELEASE_v0.37.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.37.0)

## [0.36.0] — 2026-12-13

Lisa 0.36.0 brings local and paired Macs together in Fleet, puts pending requests in their own queue, and keeps drafts tied to the right conversation or task. The Mac app also makes workspace selection, delegation, and pairing easier to check before you act.

- Web chat and tasks
- Fleet and Control
- Mac app
- Lisa Pocket

[Release notes](docs/RELEASE_v0.36.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.36.0)

## [0.35.0] — 2026-12-12

Lisa 0.35.0 brings the selling points of the parallel coding-agent workspaces (Orca, Mira, T3 Code, Conductor and their peers) to Fleet, following the [six-phase plan](docs/PLAN_T4_AGENT_WORKSPACES_2026-12-11.md) drawn from the [research](docs/RESEARCH_T4_AGENT_WORKSPACES_2026-12-11.md). Fleet now runs on this Mac as well as paired ones, several tasks at a time, each in its own worktree and branch; it carries a task from setup through review, pull request, CI and merge; and Lisa, scripts, other agents and the phone can drive it. Agents stay inside an OS sandbox with each file edit and command approved, which none of the compared products do by default.

- Run tasks on this Mac, several at once, each in its own worktree
- Review, pull request, CI and merge in one place
- Terminal, preview, notifications and what needs you
- Drive Fleet from Lisa, scripts and other agents
- Not in this release
- Follow-up verification

[Release notes](docs/RELEASE_v0.35.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.35.0)

## [0.34.0] — 2026-11-24

Lisa 0.34.0 lands the full post-0.33 product, security, and platform alignment wave across the Mac app, CLI, self-hosted web shell, and Lisa Pocket (iOS). It adds a dedicated Web and iOS Tasks view with workspace-contained artifact previews, hardens Warden across chat, channels, and autonomous runs with Ed25519 challenge-bound approvals and provenance tracking, introduces the Portable LISA MCP server and Recipe Gallery, launches Improve LISA M0/M1 personal capabilities with safe rollback, expands dispatch to Cursor and Gemini CLI, adds a dedicated Mac Room window and sovereign room decoration, and introduces a zero-egress local telemetry ledger.

- Tasks UI, client capabilities, and contained artifact preview
- Hardened Warden, provenance, and composer controls
- Portable LISA MCP server and Recipe Gallery
- Improve LISA M0/M1 (personal capabilities & safe rollback)
- Multi-agent dispatch, provider compaction, Sense, and Telemetry
- Mac, Web, Room, Harness, and Console polish
- Follow-up verification

[Release notes](docs/RELEASE_v0.34.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.34.0)

## [0.33.0] — 2026-11-22

Lisa 0.33.0 adds local game library imports and product icons across the connector directory, chat picker and permission cards. Online game connectors are off by default. Dashboard cards show setup requirements and the current grant. The directory works at phone widths and supports keyboard navigation. The iOS Room and native Mac account and device windows also have updated layouts. Pocket changes follow its separate native release channel.

- Organize games from a file
- Online game connectors are off by default
- Follow-up verification

[Release notes](docs/RELEASE_v0.33.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.33.0)

## [0.32.1] — 2026-11-19

Mac and Web chat show a 28-pixel animated Lisa portrait beside the waiting message. It appears when you send a message and during tool calls, then disappears when Lisa starts replying.

[Release notes](docs/RELEASE_v0.32.1.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.32.1)

## [0.32.0] — 2026-11-17

Lisa gains natural seated animations, a shared chat sticker collection, a clearer Rêve and Control layout, and a Dashboard catalog of 22 connectors including Box and Obsidian. Fleet now carries work from an isolated task through per-turn review, selected-file rollback and confirmed merge into its source branch. Pocket can switch between saved Macs, catch up on shared timelines and decide explicitly granted approvals. Codex gains an approved workspace mode alongside packet review. This release also adds full Fleet cleanup and storage controls, explicit continuation of verified-stopped tasks, selected-project T3 reads, optional screenshot context, steadier connections and selected Feishu document reads.

- Companion animation and chat stickers
- Box, Obsidian and the connector dashboard
- Control and remote Mac workflows
- Fleet timelines and read-only Pocket sharing
- Pocket multi-Mac and task approvals
- Per-turn checkpoints and file diffs
- Confirmed merge, cleanup and storage limits
- Capability-aware controls and confirmed agent handoffs
- Connections and account recovery
- Selected Feishu documents
- Selected T3 projects and optional screenshot context
- Pocket Room and iPad refresh
- Knowledge-base history isolation
- Upgrade and remaining limits
- Included changes

[Release notes](docs/RELEASE_v0.32.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.32.0)

## [0.31.0] — 2026-11-13

Lisa on your Mac can now start and steer Claude Code in workspaces on your other paired Macs, each one granted separately. Read-only connections grow from seven apps to eighteen, cards let you pick what Lisa may read in one place, and you can browse the connectors and add public HTTPS MCP servers from the chat. Codex sessions show up again with their real titles. This release also fixes a security problem in the local web server, stops the hosted edition from running the idle dream, and corrects how cached tokens are counted for OpenAI-compatible models.

- Security fix for the local web server
- Claude Code on your other Macs
- Eighteen read-only connections
- Connectors and MCP from the chat
- Codex sessions in Lisa
- Memory corrections you can trace
- Also in this release
- Behaviour changes to note
- Known limits
- Updating

[Release notes](docs/RELEASE_v0.31.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.31.0)

## [0.30.3] — 2026-11-07

The Mac account window now guides you through email and verification-code sign-in, then switches to a dedicated account page with live connection status and a clear next step for connecting Lisa Pocket.

[Release notes](docs/RELEASE_v0.30.3.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.30.3)

## [0.30.2] — 2026-11-07

The Mac account window now guides you through email and verification-code sign-in, then switches to a dedicated account page with live connection status and a clear next step for connecting Lisa Pocket.

- Account and Pocket improvements
- Included main-branch updates
- Updating and limits

[Release notes](docs/RELEASE_v0.30.2.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.30.2)

## [0.30.1] — 2026-11-07

Light mode now has calmer surfaces, stronger text and status contrast, and clearer controls across the website, cloud app, Mac and Lisa Pocket.

[Release notes](docs/RELEASE_v0.30.1.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.30.1)

## [0.30.0] — 2026-11-07

You can now see, edit and delete what Lisa remembers, forget a topic everywhere it is stored after previewing exactly what will change, and take your Lisa with you as a portable archive. Every reflective "dream" pass leaves a record you can audit and undo. Unattended tasks can do real work under Warden approvals. Lisa's portraits, stickers and Room now move. The desktop app finds Codex again, manages Skills and lets you rename sessions. It also carries the fix for a security problem in the Mac's remote connections from v0.29.0, which v0.29.1 shipped first: if you are still on v0.29.0, update the Mac app. And it documents two features that already shipped inside v0.29 without notes: read-only connections to GitHub, Google Calendar, Gmail and Linear from the chat, and a phone-sized web app.

- Security fix for remote connections from v0.29.0
- Your memory, under your control
- Dreams you can audit and undo
- Tasks that ask before acting
- Lisa moves
- Desktop: Codex, Skills and session names
- Already in v0.29: read-only connections from the chat
- Already in v0.29: the web chat on phones
- Also in this release
- Behaviour changes to note
- Known limits
- Updating

[Release notes](docs/RELEASE_v0.30.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.30.0)

## [0.29.1] — 2026-11-07

Update from 0.29.0 to receive the reviewed Mac connection fixes. Lisa Pocket 1.3 continues to work with this version; no new phone pairing is required for an already approved device.

[Release notes](docs/RELEASE_v0.29.1.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.29.1)

## [0.29.0] — 2026-11-07

Sign in to the same LISA account on Mac and Lisa Pocket 1.3. In Pocket, choose your Mac and compare the code shown on both devices. Approve on the Mac once, then Pocket prefers your local network and falls back to the encrypted cloud relay when away. No Tailscale installation, manual IP address or router port forwarding is needed.

[Release notes](docs/RELEASE_v0.29.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.29.0)

## [0.28.2] — 2026-11-07

A smaller room character with dedicated seated poses, a clearer Send button, and one pixel-art icon across the Mac app and website.

- Updating
- Icon source

[Release notes](docs/RELEASE_v0.28.2.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.28.2)

## [0.28.1] — 2026-10-09

LISA is an AI Personal Assistant for planning, writing and personal knowledge. This release introduces the Soft Ink visual identity and adds the groundwork for an assistant that works on your behalf while you are away — durable tasks and watchers, a deterministic approval layer, one gate for every proactive message, a credential broker and cost-aware model routing — and fixes a set of first-run, health and privacy issues. Most of the new machinery is off or opt-in; what changes on a default install is listed first.

- Reproducible release packaging
- Soft Ink: Lisa's new visual identity
- What changes on a default install
- New, opt-in or off by default
- Behaviour changes to note
- Also since v0.27.1
- Known limits

[Release notes](docs/RELEASE_v0.28.1.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.28.1)

## [0.28.0] — 2026-10-08

**Packaging failed before publication.** No npm package or GitHub release was published for this tag. Use [v0.28.1](docs/RELEASE_v0.28.1.md), which contains the changes below and fixes the release builder.

- Soft Ink: Lisa's new visual identity
- What changes on a default install
- New, opt-in or off by default
- Behaviour changes to note
- Also since v0.27.1
- Known limits

[Release notes](docs/RELEASE_v0.28.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.28.0)

## [0.27.1] — 2026-09-27

LISA Cloud can use Gemini 2.5 Flash with the existing free allowance. Previously this model fell into the unknown-model premium tier, which would reject an account with no purchased credits even when its free allowance remained.

[Release notes](docs/RELEASE_v0.27.1.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.27.1)

## [0.27.0] — 2026-09-27

Lisa Pocket now opens with a cloud sign-in path and an optional Mac connection. Home offers editable prompts for daily planning, writing, and breaking down a goal. Mac-only agent and integration controls explain their requirements in cloud mode.

[Release notes](docs/RELEASE_v0.27.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.27.0)

## [0.26.1] — 2026-09-08

**The v0.26.0 DMG.** v0.26.0 is the release that makes Lisa.app self-contained, and its Mac job failed before producing a disk image — so it shipped the CLI bundles with the one asset it was about missing. Same contents, plus the one-character fix that lets the DMG build.

- 🔧 `embed-runtime.sh` under a UTF-8 locale

[Release notes](docs/RELEASE_v0.26.1.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.26.1)

## [0.26.0] — 2026-09-08

**Lisa.app now brings its own backend.** Downloading the DMG used to get you an app that couldn't do anything: it looked for `lisa serve --web` on the login shell's PATH, so you had to install Node and `npm i -g @oratis/lisa` first — the disk image's own README said so. The app now carries a full backend and its own Node runtime, and starts them the first time you open it. Alongside that: the In-App Purchases App Review couldn't find are reachable again, and the "backend offline" banner stopped covering the window it was describing.

- 🖥 A DMG that works on a Mac with nothing installed
- 💳 The In-App Purchases are findable again
- 🔔 The offline banner became a bottom toast

[Release notes](docs/RELEASE_v0.26.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.26.0)

## [0.25.0] — 2026-09-08

**The review-and-optimization release.** Two full-project reviews of v0.24.0 — one UX, one technical — turned 24 findings into nine merged PRs (#365, #368–#376). Two P0s are gone: the phone layout that collapsed the main pane to 75px, and the first-run dead end that trapped anyone who typed a wrong API key. Underneath that: hosted-edition boundary fixes, a durable billing outbox, a self-watchdog for the backend, and the engineering gates — lint, formatter, coverage floors, dependency bot, a real CI matrix, an offline browser smoke — that 60k lines of TypeScript had been running without. Plans in [PROJECT_REVIEW_UX_v0.24.0.md](docs/PROJECT_REVIEW_UX_v0.24.0.md) and [PROJECT_REVIEW_TECH_v0.24.0.md](docs/PROJECT_REVIEW_TECH_v0.24.0.md).

- ⚠️ Node 22.19 is now the minimum
- 📱 The phone layout works again (#375)
- 🔑 First run survives a wrong key (#375)
- 🔒 Hosted-edition boundaries (#365, #373)
- ⚙️ The backend notices when it wedges (#373)
- 💳 Usage settlement is durable (#374)
- 🖥 CLI polish (#372)
- 🍎 Mac and iOS (#371)
- 📦 Assets and docs (#369, #370)
- 🧰 Engineering gates (#376)

[Release notes](docs/RELEASE_v0.25.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.25.0)

## [0.24.0] — 2026-08-14

**The harness-alignment release.** Three changes that are less about new surface than about removing things that were quietly wedged: tools no longer hardcode *where* they execute, session logs no longer omit the one input that actually shapes the model's behaviour, and Lisa finally reads the instruction file the rest of the ecosystem already agreed on. Design + gap analysis in [docs/PLAN_HARNESS_ALIGNMENT_v1.0.md](docs/PLAN_HARNESS_ALIGNMENT_v1.0.md); shipped as PRs #356–#360.

- 🔌 A capability seam for fs / shell (#358)
- 📜 The system prompt is now in the session log (#357)
- 🤝 AGENTS.md / CLAUDE.md, and project-level skills (#360)
- 📱 Also

[Release notes](docs/RELEASE_v0.24.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.24.0)

## [0.23.0] — 2026-08-08

**The session-shell release.** The web workbench is rebuilt around parallel sessions: Lisa's own chats are now sessions you can run side by side, observed coding agents (Claude Code / Codex / Aider) sit in the same tree as equals, and the whole UI moved to a three-column shell with a switchable dark/light theme. Design + debates in [docs/PLAN_UI_SESSION_SHELL_v1.0.md](docs/archive/plans/PLAN_UI_SESSION_SHELL_v1.0.md) and [v1.1](docs/archive/plans/PLAN_UI_SESSION_SHELL_v1.1.md); shipped as the stacked PR chain #343–#351 plus hardening rounds driven by real end-to-end testing.

- 🗂 Sessions (the headline)
- 🌳 Agents in the same tree
- 🎨 Shell & themes
- 🔧 Correctness & contracts
- ⚠️ Behavior changes
- Verification

[Release notes](docs/RELEASE_v0.23.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.23.0)

## [0.22.0] — 2026-07-26

The **bounded autonomy** release — Lisa's desires can now evolve with conversation, time, and carefully limited web research, while the hosted runtime gains stricter capability, billing, request, concurrency, and memory boundaries.

- ✨ Desire dynamics v2
- 🔒 Cloud capability and HTTP boundaries
- 💳 Billing and inference integrity
- ⚙️ Reliable multi-tenant autonomy
- 🧰 Maintenance
- For existing local users

[Release notes](docs/RELEASE_v0.22.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.22.0)

## [0.21.0] — 2026-07-25

The **"open the doors"** release — the sign-in surface that makes v0.20's Lisa Cloud usable by anyone (a mailed code or a Google button, no key), a **Knowledge Base v2.0** that turns the web into Lisa's memory, and the production hardening that lets the hosted service take real traffic. The local, bring-your-own-key experience is unchanged; everything cloud/KB is opt-in.

- ✨ Sign in & sign up (A-series)
- ✨ Signup abuse gates (S3)
- ✨ Knowledge Base v2.0 (K-series)
- ✨ Per-uid autonomy (S4)
- ✨ Production hardening (S6)
- 🔒 Security & fixes
- For existing local users

[Release notes](docs/RELEASE_v0.21.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.21.0)

## [0.20.0] — 2026-07-23

The **"Lisa Cloud"** release — accounts, billing, cloud inference, and mobile in-app purchases. Everything through v0.19 ran on the user's own keys, on the user's own machine; v0.20 adds an opt-in hosted path so someone can sign in, get a free window, top up, and run Lisa without bringing a key — while the local, bring-your-own-key experience stays exactly as it was.

- ✨ Accounts & auth (B0–B1, B8)
- ✨ Billing (B3–B6, B8c)
- ✨ Cloud & multi-tenancy (B2, B9)
- 🛡️ Operations + review hardening
- 📱 iOS 1.1 (accounts / IAP)
- 📝 Notes

[Release notes](docs/RELEASE_v0.20.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.20.0)

## [0.19.0] — 2026-07-15

The **"put a record on"** release. The headline is a **gramophone in the Room** — click it and her space fills with music, from a small in-client player with a real playlist. Plus a nav-launcher tidy-up.

- ✨ A gramophone in the Room (#256)
- 🔧 Also
- Notes

[Release notes](docs/RELEASE_v0.19.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.19.0)

## [0.18.1] — 2026-07-15

A hardening patch on the **desire-evolution** arc that v0.18.0 shipped — two review follow-ups so a *closed* desire truly stays closed, and so intra-session focus can't latch onto a stale conversation after a restart.

- 🔧 Fixes
- 📝 Notes

[Release notes](docs/RELEASE_v0.18.1.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.18.1)

## [0.18.0] — 2026-07-15

The **"her wish finally moves"** release. v0.17 gave web conversations the power to *trigger* reflection (PR1 of the desire-evolution plan); v0.18 completes the arc — Lisa's desires can now **evolve, close, and follow the conversation** instead of only ever piling up. Plus a reworked **九宫格 nav** with real Mail and Settings homes.

- ✨ Desire evolution — the arc completes (PRs 2–4)
- ✨ Web — 九宫格 nav with Mail + Settings (#245)
- 🛡️ Review hardening
- 📝 Notes

[Release notes](docs/RELEASE_v0.18.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.18.0)

## [0.17.0] — 2026-07-15

The **"legible and connected"** release. v0.16 gave Lisa a life inside her Room; v0.17 makes the parts you actually read and touch every day behave: her replies render as real **Markdown** instead of raw `###`/`**`/```` ``` ````, connecting a **mailbox** is a guided, verified flow instead of a bare form, and — the big one — **web conversations finally evolve her desires** (they never did before). Plus the `lisa mail` CLI works again, and she stands centered on the rug.

- ✨ What's new since v0.16.0
- 🔧 Fixes
- 🛡️ Review hardening
- 📝 Notes

[Release notes](docs/RELEASE_v0.17.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.17.0)

## [0.16.0] — 2026-07-14

The **"she has a life now"** release. v0.15 gave Lisa a home (the Room); v0.16 gives her a **life inside it** — she looks up when you arrive, drifts through her own at-home activities, changes into pajamas at night, and leaves notes on the desk. Every room widget now closes its loop **inside the app** (no more stray browser window), and the room is **re-decoratable**. Alongside it: a Haiku 4.5 provider fix and a website ops runbook.

- ✨ What's new since v0.15.0
- 🔧 Notes

[Release notes](docs/RELEASE_v0.16.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.16.0)

## [0.15.0] — 2026-07-12

The **"she has a home now"** release. The headline is the **Lisa Room** — an ambient pixel-art living space where the full-body Lisa lives, every layer a read-only projection of her real state. Alongside it: ElevenLabs-first voice transcription and a hardened Anthropic relay for Cloud Run.

- ✨ What's new since v0.14.0
- Install / update

[Release notes](docs/RELEASE_v0.15.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.15.0)

## [0.14.0] — 2026-07-02

The **App-Store-readiness** release. Since v0.13.0, the iOS companion (Lisa Pocket) went from "connects and chats" to a polished, submission-ready app: it now pairs reliably off Wi-Fi, never leaves a chat in a dead end, and has a redesigned home / chat / agents surface. Alongside it: a hardened LISA Cloud M0, and a small, model-appropriate provider tune-up.

- ✨ What's new since v0.13.0
- Install / update

[Release notes](docs/RELEASE_v0.14.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.14.0)

## [0.13.0] — 2026-06-23

A small, mostly-infrastructure release on top of v0.12.0. The headline features — the **multi-agent control plane** (see every agent; command managed agents; PTY-spawn and **adopt** real `claude`/`codex` sessions) and the **iOS companion** — already shipped across v0.11.x–v0.12.0. This release packages the iOS **TestFlight** delivery pipeline and cuts a clean, current build to install.

- ✨ What's new since v0.12.0
- 📦 Already in v0.11–v0.12 (recap, for anyone upgrading from an older build)
- Install

[Release notes](docs/RELEASE_v0.13.0.md) · [GitHub release](https://github.com/oratis/LISA/releases/tag/v0.13.0)

<!-- gen-changelog:handwritten — everything below is hand-written and preserved verbatim; do not regenerate -->

## [0.12.0] — 2026-06-19

**Lisa Pocket goes real** — the iOS companion + real APNs push, on the v0.11
control plane ([docs/RELEASE_v0.12.0.md](docs/RELEASE_v0.12.0.md)). 823 tests
(804 → 823), no breaking changes.

### Added

- **Lisa Pocket (iOS).** Pair by QR (`lisa pair` shows a QR; the app scans it →
  per-device token); live agent roster (SSE w/ auto-reconnect + foreground
  resync), chat with a live mood portrait, dispatch-ledger view; a home-screen
  Widget (active/stuck counts), lock-screen accessories, and a Live Activity that
  refreshes remotely over APNs; read-only Soul/Memory/Skills/Tools, a Reve tab and
  a Sense tab (consent revoke + events); optional Face ID / passcode lock;
  `lisapocket://` deep-links; paired-devices list.
- **Push (APNs).** Real token-auth APNs delivery for `done`/`error`/`permission`
  transitions — inert without a push key. ntfy notifications deep-link to the
  session.
- **`lisa pair [--host H]`** — show a QR to pair a phone via a running `serve`.

### Fixed

- Codex resume-adopt now refuses explicitly instead of silently downgrading.
- Carries the v0.11.1 first-run polish (single title bar, never-silent boot).

## [0.11.1] — 2026-06-19

**First-run polish for the Mac app** ([docs/RELEASE_v0.11.1.md](docs/RELEASE_v0.11.1.md)). No features, no breaking changes.

### Fixed

- Title bar no longer renders a duplicate "Lisa Lisa" — the native window title
  is hidden (`titleVisibility = .hidden`) so only the page's branded title strip
  shows.
- The first-run UI never dead-ends silently. `startupGate`'s bare `catch { return }`
  used to leave a blank window with no key prompt, birth, or message. Now a banner
  surfaces any uncaught error / unreachable backend (with the
  `lisa serve --web` + `npm i -g @oratis/lisa` hint), `startupGate` retries
  `/api/config/status`, and the API-key overlay + birth ritual reliably appear for
  a fresh user.

## [0.11.0] — 2026-06-19

**Coding plans + the iOS-companion control plane.** Run coding work on a
subscription instead of metered API tokens, and watch/steer your Mac's agents
from your phone. 112 new tests (692 → 804), no breaking changes. Full notes:
[docs/RELEASE_v0.11.0.md](docs/RELEASE_v0.11.0.md).

### Added

- **Coding plans.** Detect installed plan CLIs (Claude Code / Codex / Copilot)
  and login state (`lisa model list`); select a delegation target
  (`lisa model use plan://<id>`, stored as `LISA_CODING_PLAN`). The `run_on_plan`
  tool delegates a coding task to that plan by driving the vendor CLI headlessly
  (`claude -p` / `codex exec` / `copilot -p`) — bills your subscription, not an
  API key, and never reads/replays subscription tokens (the sanctioned
  out-of-process path; see [docs/CODING_PLANS.md](docs/CODING_PLANS.md)). Real
  rolling-window token usage in `lisa model list`; a **PLANS** picker in the web UI.
- **`ANTHROPIC_AUTH_TOKEN`** — Bearer auth for an Anthropic-compatible gateway/
  proxy, taking precedence over `ANTHROPIC_API_KEY` (matches Claude Code).
- **iOS companion (Lisa Pocket).** Native SwiftUI app + Live Activity / Dynamic
  Island under `packaging/ios-companion/`. Backend: `lisa agents pty` pocket-
  control CLI, PTY-output SSE (`/api/agents/pty/<id>/stream`), structural
  `/api/dispatch/list`, per-device pairing tokens (`/api/pair/start`,
  `/api/devices`), and operational push via ntfy (`/api/push/*`, metadata-only).

### Security

- **Remote-control policy** (`/api/control/policy`) gates high-risk actions from
  remote callers: adopting an *external* (non-LISA) session is off by default;
  policy fails safe to the locked-down default.
- **Pairing tokens** are 192-bit CSPRNG, stored as hashes only in a `0600` file,
  constant-time compared, revocable per device, layered on `LISA_WEB_TOKEN`.

## [0.9.1] — 2026-06-11

**Security hardening + advisor trust, from the v0.9 product review**
([docs/PRODUCT_REVIEW_v0.9.md](docs/PRODUCT_REVIEW_v0.9.md)). The review found
one cross-cutting hole — `serve --web` bound every interface with zero auth in
front of a full-tool agent — plus two advisor false alarms and a batch of
unlocked soul writes. All closed below.

### Security

- **`serve --web` now binds 127.0.0.1 by default** (was: all interfaces while
  *printing* "localhost"). Binding anything else requires `--host <addr>` AND
  `LISA_WEB_TOKEN`; non-loopback requests must present the token
  (`Authorization: Bearer` / `?token=` once per device → HttpOnly cookie).
  Closes the LAN-RCE: `/chat` drives a full-tool agent and
  `/api/vision/capture` grabs the screen, and neither had any auth.
- **IM channels run a remote-safe toolset by default** — no `bash` / `write` /
  `edit` / `apply_patch` / `task` / `redeploy` / `dispatch_agent` /
  `signal_agent` / `scheduled_dispatch` / `compare_agents` / `run_checks` /
  `github` / `mcp` / `skill_manage` on remote-origin messages. Per-channel
  opt-back-in: `"unsafeFullTools": true`. The router now also warns loudly at
  startup for any channel without an allow-list.
- **Self-driven autonomous runs are tool-bounded** — desire heartbeats, the
  weekly examen, and idle/dreams (prompts Lisa wrote for herself, executing
  unattended) lose shell / fs-mutation / dispatch tools; soul, memory, journal,
  skills, and web reading remain. User-authored `heartbeat.json` tasks keep the
  full toolset. Escape hatch: `LISA_AUTONOMOUS_FULL_TOOLS=1`. This breaks the
  "indirect prompt injection → actionable desire → persistent unattended code
  execution every 30 minutes" chain.
- **Feishu events are now verified** — `verificationToken` (stored but never
  checked before) is required and compared with `timingSafeEqual`;
  `X-Lark-Signature` + a 5-minute timestamp window are enforced when
  `encryptKey` is set. Matches the Slack adapter's posture.
- **Plugin hooks fire on the web path** — `serve --web` now wires
  PreToolUse/PostToolUse like the CLI does (they were silently skipped).

### Fixed

- **Advisor false alarm #1**: a tool running >5s with a quiet transcript was
  reported as "waiting for permission" and escalated **urgent** (every long
  `npm test` / `Bash` call tripped it). Stall <60s now stays `working`; longer
  stalls surface as a normal-severity "stalled on <tool>" via detectStuck;
  `pendingPermission` only ever comes from an explicit permission record.
- **Advisor false alarm #2**: an open PR with >14 days of inactivity was
  reported as "merged/closed". The activity window now only limits what's
  listed, never what's considered closed.
- **Abort actually cancels LLM streams** — all three providers now forward
  `AbortSignal` to their SDKs (Anthropic/OpenAI request options, Gemini
  `config.abortSignal`). Ctrl-C used to stop tools but let the stream burn on.
- **`maxIterations` truncation is explicit** — `stopReason: "max_iterations"`
  + an info event, instead of silently returning stale text.
- **Empty assistant turns no longer poison history** — OpenAI/Gemini empty
  rounds produced `content: []` messages that a later Anthropic call rejects.
- **Concurrent `/chat` no longer corrupts history** — turns are serialized
  (two tabs used to run two agents against the same history array); malformed
  JSON gets a 400 instead of a hung socket.
- **Soul writes are cross-process safe** — `appendJournal`, emotion updates
  (now via a shared decay-first `applyEmotionDelta` used by both `soul_feel`
  and reflect — reflect used to skip decay), and git commits all run under
  cross-process locks; idle gained a run-lock like heartbeat's. Fixes lost
  journal appends / emotion events and soul-history commits silently swallowed
  on `.git/index.lock` collisions.
- **Tamper detection sees deletions** — wiping `identity.md` now flags
  `identity.md (deleted)` instead of passing silently; missing `emotions.json`
  no longer decays everything to zero ("since 1970").
- Gemini SDK is lazily imported — Anthropic-only users no longer pay for
  `@google/genai` at registry import time.

### Added

- **Island advisor cards with real actions** — cross-agent suggestions render
  with per-suggestion buttons: the action prefills the chat with a concrete
  ask (nothing auto-runs; `open` reveals the folder natively) and ✕ persists a
  dismissal that down-weights the category over time (the previously dead
  `applyDismissal` learning loop is now wired: `POST /api/advisor/dismiss`,
  `GET /api/advisor/latest`, SSE `advisor_suggestions`).
- **Tier-2 structural activity for Codex / OpenCode / Aider** — `SessionActivity`
  (tools / files touched / last command / errors) used to come only from Claude
  Code, so 4 of 6 advisor detectors never fired for the other agents. Now all
  five observers emit activity, gated behind each integration's `visibility`
  tier. Codex tails the rollout JSONL (function-call names, path-key args only,
  shell argv[0]); OpenCode reads a recent-message `json_group_array` column
  built only when activity is wanted; Aider extracts files from the path label
  above each SEARCH/REPLACE block (`lastTools` honestly `[]` — no tool protocol).
  Each adapter has a planted-secret privacy test asserting prompts / replies /
  file-contents never leak. Fidelity varies by what each agent records on disk;
  the non-Claude depth is new and not yet battle-tested against live agents.
- `--host <addr>` flag for `serve --web` (see Security).
- Tests for the new boundaries: loopback gate, autonomous/remote tool subsets,
  Feishu verification (token, signature, replay), watcher staleness, PR-window
  semantics, abort passthrough, max-iterations, empty-content guard.

### Changed

- **`src/web/lisa-html.ts` split 2326 → 196 lines** — the inlined GUI's CSS
  moved to `lisa-css.ts` and its client script to `lisa-client.ts`. The served
  `MAIN_HTML` is byte-for-byte identical (sha256 pinned by a snapshot test), so
  this is pure decomposition of the file the review flagged as near the
  single-file maintainable limit.

### Docs & packaging

- README (EN/zh) stops claiming the DMG contains a separate LisaIsland.app
  (folded into Lisa.app in v0.7), corrects "~11k" → "~22k lines", documents
  the new security defaults, and adds an honest orchestrator scope note: **all
  five observers now emit structural activity, but fidelity varies by what each
  agent records (Claude Code richest; Aider gives files + turns, no tool
  stream), and the non-Claude depth is new**. PITCH.md now leads with the soul
  hook and scopes the orchestrator claim the same way.
- Release gates: `release.yml` runs `npm test` before building;
  `prepublishOnly` runs `typecheck && test`. Release bundles prune
  devDependencies (~59MB smaller unpacked). Homebrew master formulas, the
  launcher banner, and `Info.plist` fallback no longer pin stale versions;
  completions learn `autostart`; CONTRIBUTING points at the real test layout.

## [0.9.0] — 2026-06-07

**Voice dictation, a self-sufficient Mac app, and agent tooling.** 🎙 now
dictates (Typeless-style polish into the composer); Lisa.app auto-starts its own
backend; new `mcp` / `npm_info` / `github` tools; and the app finally reports
its real version. (The meetlisa.ai website also got a pixel/CRT redesign — see
`website/`.)

### Added — Mac app backend lifecycle

- **Auto-start the backend on launch.** Lisa.app now probes `localhost:5757` at
  startup and, if nothing answers, launches `lisa serve --web` (login shell,
  detached) so opening the app just works without a separate terminal.
- **"Start backend" fallback in every offline surface** — the menu-bar popover,
  the main-window offline splash (prominent button), and the island offline pill
  (restyled "sleeping" pill, click to start). All recover automatically once the
  backend is up. Start command resolves `~/.lisa/serve-command.txt` (override for
  running from source) then `lisa serve --web`.

### Added — Voice dictation (Typeless-style polish)

- The 🎙 button now **dictates**: speak, and the raw Whisper transcript is
  polished into the clean text you intended — filler words and stutters removed,
  repetition cleaned, **spoken self-corrections applied** ("send it to Bob, no,
  Alice" → "Alice"), natural punctuation + paragraphs, and spoken formatting
  commands ("new paragraph", "bullet point") turned into real formatting. The
  result lands **in the composer for you to review and send** (never auto-sent),
  the way a dictation tool feeds any text field. Language preserved; it cleans,
  never answers/translates.
- **Press-and-hold 🎙** keeps the original record→Lisa-summarizes flow.
- New `src/voice/dictation.ts` (`polishDictation` + output cleanup, unit-tested);
  `POST /api/voice/transcribe` gains `mode:"dictation"` → `{transcript, text}`.
  Live-verified end-to-end on a real model.

### Fixed

- **Lisa.app showed version `0.1.0`** in its About box regardless of the
  release. `build.sh` now stamps `CFBundleShortVersionString` /
  `CFBundleVersion` from `LISA_APP_VERSION` (set by `build-mac-apps.sh`) or the
  repo's `package.json`, so the app version tracks the release automatically
  (static Info.plist value is now just a fallback).

### Added — integrations

- **`mcp`** — manage MCP server connections (list/add/remove ~/.lisa/mcp.json),
  so LISA can connect any integration that ships an MCP server (GitHub, Linear,
  Sentry, Postgres, filesystem, …); their tools then auto-appear in her toolset.
  The standard route for "all integrations an agent might use."

- **`npm_info`** — npm registry: view a package (latest/desc/license/deprecation),
  list a repo's outdated deps, or audit it for known vulnerabilities. No auth.

- **`github`** — gh-backed GitHub operations a coding agent needs beyond pr_status
  / github_link: issues (list/view/create/comment), PRs (view/create/comment/
  merge), CI runs (list/view), releases. Read actions are safe; create/comment/
  merge are writes. Args passed as discrete argv (no shell interpolation).

## [0.8.0] — 2026-06-02

**Mission control + new senses.** The orchestrator is complete end-to-end —
LISA now observes every coding agent on the machine (Claude Code, Codex,
OpenCode, Aider, GitHub PRs), understands, advises, dispatches, controls, and
recaps. Plus an opt-in Screen Advisor that suggests your next coding step from
what's on screen. All agent-observation is structural-metadata-only and every
new sensing capability is off by default.

### Added — Cross-agent recap (orchestrator L6: "while you were away")

- **`agent_recap` tool** + **`GET /api/agents/recap?sinceMinutes=N`** synthesize
  what happened across *all* observed agents (Claude Code, Codex, OpenCode,
  Aider, GitHub PRs) over a time window — grouped by project, tallying what
  finished, errored, or is still running, with the notable moments. The
  temporal counterpart to `advise_now` (alerts *now*) and `list_agents` (the
  current roster): it answers "what did my agents do since I left?", including
  sessions that have since ended and dropped out of the live list.
- **Orchestrator journal** (`src/orchestrator/journal.ts`) — every hub state
  transition is appended to a capped in-memory ring buffer (consecutive
  same-state events collapsed), which `recap.ts` reduces into the digest
  deterministically (no LLM). Structural metadata only — agent, project, state,
  tool/file names, errors; never prompts or content.

### Added — Screen Advisor (opt-in proactive next-step coaching)

- When enabled, every N minutes (default 10) LISA captures a full-screen
  screenshot, asks the model for the single best next **coding** step grounded
  in what's on screen, and shows it as a **💡 suggested next step** card on the
  Lisa Island. Clicking **Optimize ▸** prefills that task into the chat composer
  (it does **not** auto-run) — you confirm by sending, then Lisa can dispatch a
  coding agent.
- **Privacy — this is a sensitive capability, built accordingly:** OFF by
  default; the screenshot leaves the machine only for the one analysis call and
  is never persisted (the capture layer deletes its temp file); only the short
  text suggestion is cached in memory. macOS-only (uses `screencapture -x`).
- **Settings** (toggle + interval, clamped 2–240 min) live in **both** the
  Lisa.app ⌘, window and the server config (`~/.lisa/screen-advisor.json`).
  New endpoints: `GET`/`POST /api/screen-advisor/config` (POST is loopback-only),
  `GET /api/screen-advisor/latest`; SSE event `screen_suggestion`.

### Added — GitHub PR observer (orchestrator O4: cloud agents)

- **`github-pr` integration** treats your open pull requests as agent sessions:
  CI running → `working`, checks failed → `error`, awaiting/declined review →
  `waiting`, merged/closed → `done`. It's the first **polling** observer (no
  files to tail) — proving the `AgentObserver` registry generalizes from local
  CLI agents to cloud/API work. Off by default; opt in via `~/.lisa/agents.json`
  (`"github-pr": { "enabled": true }`), optionally scoped to
  `"repos": ["owner/repo"]` for full check/review state. With no repos it lists
  your open PRs across GitHub via `gh search`. No-op if `gh` is missing or
  unauthenticated. Privacy: only your own PR metadata (number, title, branch,
  check/review status) — never diff or review content.

### Added — OpenCode + Aider observers (orchestrator O3/O4)

- **`opencode` integration** reads OpenCode's SQLite session DB
  (`~/.local/share/opencode/opencode.db`) via the system `sqlite3` CLI (no new
  dependency). State from the session row + its newest message: archived →
  `done`, compacting → `working`, last message errored → `error`, assistant
  replied → `waiting`, mid-turn / user turn → `working`.
- **`aider` integration** watches the per-project `.aider.chat.history.md`
  transcripts under the `watchRoots` you configure (Aider keeps no central
  store). State is a tolerant tail heuristic: an error after the last `####`
  user turn → `error`, an assistant reply after it → `waiting`, none yet →
  `working`.
- Both off by default; opt in via `~/.lisa/agents.json`
  (`"opencode": { "enabled": true }`, `"aider": { "enabled": true, "watchRoots": ["~/code"] }`).
  Graceful no-op when the tool/DB/roots are absent. Privacy: only structural
  metadata (session title, dir, token counts, role/error) — never transcript or
  message text. Verified against real OpenCode + Aider sessions on-device.

### Added — vibe-coding tools

- **`github_link`** — turn the local git context into a shareable GitHub URL:
  repo, branch, commit, file (with optional line range), or pr/issue by number.
  So LISA hands you a clickable link instead of a bare path. Pure git (parses
  origin, GitHub + Enterprise hosts); no gh needed; open:true opens the browser.

- **`compare_agents`** — run the same task across multiple agents in isolated
  git worktrees and compare results (a workflow: agents run for minutes).
  start → launch each in its own worktree; status → live state + files changed;
  collect → diff each result side by side; cleanup → remove worktrees. Pick the
  best output.

- **`scheduled_dispatch`** — schedule an agent to run a task recurringly
  (every:30m / every:2h / every:1d / daily:HH:MM), fired by the heartbeat. For
  standing autonomous work (nightly issue triage, periodic sync). Auto-launches
  unattended, so each entry has a maxRuns cap (default 30). add/list/remove.
  (Shared `launchAgent()` extracted from dispatch_agent.)

- **`inspect_agent`** — deep-dive one observed session (by id/prefix or project):
  full structural activity — state+reason, branch, turns, every tool run, all
  files touched, last command, pending permission, errors, tokens. The detail
  view to list_agents' roster.

- **`pr_status`** — open PRs with each one's CI rollup (✓/✗/⏳) and review
  decision, sorted failing-first. For when several agents have PRs open. Needs
  `gh`; read-only.

- **`run_checks`** — the quality gate: auto-detects typecheck/lint/test/build
  from package.json scripts and runs them, reporting pass/fail + the tail of any
  failure. "Does the agent's work pass?" before merge.

- **`review_diff`** — show the actual code diff in a repo (uncommitted vs HEAD,
  working/staged, any ref/range, or a GitHub PR via `gh`) so LISA can review an
  agent's work before merge. Read-only, output capped.

- **`repo_digest`** — what actually changed in a repo (or every repo your agents
  touch): recent commits in a window, branch, uncommitted count + diff stat,
  ahead/behind. Answers "what did <agent> do today" with git truth (the
  orchestrator only sees structural activity). Read-only.

### Added — list_agents tool

- **`list_agents`** lets LISA enumerate the agent sessions she observes (Claude
  Code, Codex, …) with their structural activity — state, project, git branch,
  last tool/command name, files touched, pending permission, errors. Fills the
  gap where she could only give the relevance-gated `advise_now` summary or list
  her *own* dispatched agents (`signal_agent`), so "what are my agents doing?"
  is answerable in chat. Structural metadata only — never conversation content.

### Added — Lisa Island built into Lisa.app

- The notch pill is now a **feature of Lisa.app**, not a separate
  `LisaIsland.app` you launch by hand. Toggle it from the **Settings…** window
  (⌘,) → *Show Lisa Island*; the choice persists across launches (off by
  default), with a *Reset Island Position* button. The island's "open full
  chat" brings the in-process chat window forward instead of launching another
  app.
- **Standalone `LisaIsland.app` retired.** The DMG now ships only `Lisa.app`;
  the `packaging/island-mac/` package is removed (its window code lives under
  `Sources/Lisa/Island/`). Release signing/notarization and the install docs
  are updated to the single app.

### Changed — app icon

- **New Lisa.app icon**: the canonical pixel-art hoodie girl (Lisa's cyan
  hair + circuit hoodie, same character as the mascot) on a **flat solid
  background with no glow/aura** and native rounded corners — replacing the
  glowing mascot render. Generated by `scripts/generate-app-icon.ts` via
  Seedream (`SEEDREAM_API_KEY`; background and prompt overridable via
  `ICON_BG` / `ICON_BG_NAME` / `ICON_PROMPT`); `build.sh` builds the `.icns`.

### Added — login autostart

- **`lisa autostart install`** keeps the backend (`lisa serve --web`) running
  from login onward, so the Mac apps / island / channels find it already up.
  On macOS it writes a `ai.lisa.autostart` LaunchAgent with `RunAtLoad` +
  `KeepAlive` (starts at login, restarts on crash) and loads it immediately
  (`--no-load` to only write it). Flags pass through: `--port N`,
  `--channels <list>`, `--imessage`. On Linux it prints a ready-to-paste
  `systemd --user` unit (hands-off, like the heartbeat's crontab stance).
- **`lisa autostart status`** / **`lisa autostart uninstall`** to inspect and
  remove it. Logs at `~/.lisa/autostart.log`.

### Fixed

- **The entire web GUI's JavaScript was dead since v0.6.0.** The voice
  feature's transcript-framing string was written with `\n` *inside the page's
  outer template literal*, so it expanded to a raw newline inside a
  double-quoted JS string in the served HTML — a `SyntaxError` that made the
  browser discard the page's single `<script>` wholesale. Result: no chat send,
  no SSE mood/idle updates, and the Claude-Code monitor stuck at "0 / idle"
  even with active sessions. Fixed the escaping (`\\n`), and added a
  compile-only test (`html-syntax.test.ts`) that parses both inline scripts so
  this class of break can't ship again.
- **Sidebar session-count badge always blank.** It fetched `/api/sessions`,
  which didn't exist (404). Added the route (`{ sessions }` from
  `listSessionsOnDisk()`), so the footer badge shows the real count.
- **`heartbeat install --load` / `--every` threw `unknown flag`.** The arg
  parser validated unknown `--flags` globally before subcommand args were split
  out, so the heartbeat installer's own flags never reached its handler. Flags
  after a raw-args subcommand (`heartbeat`, `autostart`) are now collected
  verbatim. Shared launchd helpers extracted to `src/launchd.ts`.

## [0.7.0] — 2026-05-31

**LISA can stop the agents she starts.** Completes the orchestrator's DISPATCH
layer (O5, active control) — and fixes a v0.4.0 bug where the dispatch/advise
tools were never actually callable.

### Added — `signal_agent` tool (orchestrator O5: active control)

- **`signal_agent`** completes the dispatch loop: `action:"list"` shows the
  agents LISA launched via `dispatch_agent` that are still running (id, agent,
  pid, uptime, cwd, task); `action:"cancel"` stops one — SIGTERM to its process
  *group*, escalating to SIGKILL after a grace period (`force:true` kills
  immediately). It can only target agents LISA herself dispatched (the ledger
  holds their pids); the user's own sessions carry no pid and are unreachable.
- **Dispatch ledger** (`~/.lisa/dispatches.json`) — `dispatch_agent` now records
  each launch so it can be controlled from a later turn or after a restart
  (detached agents outlive the spawning turn's handle). Dead pids are pruned on
  read.

### Fixed

- **`advise_now` and `dispatch_agent` were never registered.** Both were
  imported into the tool registry but never added to the tool array (and
  `tsconfig` has no `noUnusedLocals` to catch it), so the model could not call
  either one — `dispatch_agent` shipped dead in v0.4.0. Both are now wired up,
  with a registry regression test asserting all three orchestration tools are
  present.

## [0.6.1] — 2026-05-31

**Release hardening — fully notarized + stapled Mac apps.** No app/runtime
changes; this is a packaging fix.

### Fixed — DMG signing pipeline

- The signed-DMG flow now notarizes and **staples the `.app` bundles before**
  they are assembled into the DMG, so `Lisa.app` / `LisaIsland.app` carry their
  own stapled notarization ticket and pass `xcrun stapler validate` even fully
  offline. Previously only the DMG was stapled; the contained apps were
  Gatekeeper-accepted online but not individually stapled (the old step stapled
  a runner-side copy that never made it into the DMG).
- `scripts/build-mac-apps.sh` split into `apps` / `dmg` / `full` phases so CI can
  notarize the apps between build and DMG assembly. `full` (default) keeps the
  one-command local dev path unchanged. The `dmg` phase never re-signs the apps
  (which would strip the staple); `cp -R` preserves the ticket.

## [0.6.0] — 2026-05-30

**LISA can listen.** Record audio in the chat → she transcribes it and
summarizes in her own voice. Full notes: `docs/RELEASE_v0.6.0.md`.

### Added — Voice recording

- **🎙 composer button** toggles a browser `MediaRecorder` (pulsing ⏹ while
  live). On stop, the clip is transcribed and handed to Lisa with a
  "summarize this" framing — she replies with key points / decisions / action
  items as a normal, persisted chat turn.
- **`POST /api/voice/transcribe`** `{data(base64), mediaType}` → `{transcript}`;
  writes a temp file, runs the existing Whisper transcriber, deletes the temp.
  Summarization is the model's job via the normal chat (no special endpoint),
  so it inherits soul/memory/context. Clear error if `OPENAI_API_KEY` is unset.
- Privacy: nothing recorded until 🎙 pressed; clip leaves the machine only for
  transcription on stop; temp deleted immediately.

### Requirements

- `OPENAI_API_KEY` (Whisper) for transcription.

## [0.5.0] — 2026-05-30

**LISA can see.** Hand her a screenshot and talk about it — from anywhere, one
keystroke. Full notes: `docs/RELEASE_v0.5.0.md`.

### Added — Vision

- **Global hotkey ⌃⌥S** (Lisa.app, system-wide via Carbon RegisterEventHotKey):
  press it in any app, drag a region, the shot lands in Lisa's composer. The
  window stays out of the way during capture and comes forward only once the
  shot is attached.
- **📷 composer button** + **View ▸ Screenshot for Lisa** menu item.
- **`POST /api/vision/capture`** shells out to macOS `screencapture`
  (interactive crosshair or full-screen) and returns the PNG as the attachment
  shape `/chat` already accepts, so the screenshot rides LISA's normal image
  path into the model. Escape cancels cleanly; 501 on non-macOS.
- Privacy: nothing captured/sent until you press the hotkey/button; the
  screenshot only leaves the machine when you send the message it's attached to.

### Notes

- macOS asks for Screen Recording permission for Lisa.app on first use.
- Test suite 164 → **170**. Still zero new runtime dependencies.

## [0.4.0] — 2026-05-30

**LISA becomes a cross-agent orchestrator.** She observes every CLI agent on the
machine, understands what each session is doing (structural metadata only — never
your conversations), periodically advises you, and can dispatch + coordinate work.
Full notes: `docs/RELEASE_v0.4.0.md`.

### Added — Orchestration (L1–L5 of docs/ORCHESTRATOR_PLAN.md)

- **Integration registry + OrchestratorHub** — pluggable `AgentObserver` adapters
  (mirrors the channel registry); the hub fans out over all enabled agents, merges
  their sessions, emits one update stream. `GET /api/agents/sessions` (with
  `/api/claude/sessions` kept as a back-compat alias).
- **Codex CLI adapter** — second agent via the same registry (off by default),
  proving generalization.
- **Tier-2 activity** — `parseSessionActivity` surfaces what a session is doing
  (tool names, file paths, last command name, errors, git branch, tokens) under a
  tiered visibility model (off/metadata/activity/intent, default activity). A
  privacy test asserts no prompt/reply/file-content ever leaks.
- **Advisor** — periodic proactive suggestions across all agents (stuck, same-repo
  conflict, repeated failure, cost spike, ready-for-review, idle capacity), gated
  by a relevance bar + 3h digest throttle + dedup + dismiss-as-signal learning so
  it isn't noisy. Surfaces via the "while you were away" card; `advise_now` tool
  for on-demand pull.
- **dispatch_agent tool (L3)** — LISA launches another CLI agent headlessly
  (`claude -p` / `codex exec` / `opencode run` / `aider --message`), detached and
  tracked via the hub. Task passed as a single argv element (no shell injection);
  explicit-permission.
- **Same-cwd conflict guard (L4)** — dispatch refuses to launch into a directory
  another agent is already working in (override with `force`).

### Changed

- Test suite 130 → **164** (registry, hub, Tier-2 + privacy, advisor, Codex,
  dispatch). Still zero new runtime dependencies.

### Security & hardening (v0.3.1 sprint)

Following a full product/code review (`docs/PRODUCT_REVIEW_v0.3.md`), the
engineering-hardness gaps were addressed — the project went from **zero
automated tests** to a 114-test regression net (Node's built-in `node:test`
via tsx, no new dependencies) plus a CI gate.

- **Tests + CI** — `npm test` runs `src/**/*.test.ts`; new `.github/workflows/ci.yml`
  gates every push/PR on typecheck + tests + build. Test files excluded from `dist/`.
- **SSRF redirect bypass closed** (`web_fetch`) — the private-IP check ran only on
  the initial URL; a public URL could 302 → `127.0.0.1` / the cloud metadata IP and
  be followed. Redirects are now followed manually with every hop re-validated.
- **AppleScript injection closed** (`iMessage`) — outbound text was interpolated into
  the AppleScript source with only quote-escaping; a newline or crafted payload could
  inject script. Text now passes as positional `argv`, never parsed as source.
- **Path traversal blocked** (soul slugs) — value/opinion/desire/journal/relationship
  slugs are validated at the single path chokepoint; `../`, separators, control chars,
  and leading dots are rejected.
- **Cross-process soul lock** — desire-progress appends (read-modify-write) now run
  under an advisory file lock, so a heartbeat/idle run can't interleave with a chat
  turn and lose data.
- **Heartbeat token budget + run-lock** — per-run token ceiling (`budgetTokens`,
  default 500k) stops runaway autonomous cost; a run-lock skips overlapping heartbeat
  ticks instead of double-running.
- **Continuous emotion decay** — decay now applies on write (soul_feel) and in
  soul_read, not just in the system-prompt view, and no longer drops the event trail.
- **Memory index cache** — the TF-IDF index is cached and rebuilt only when the
  sessions dir changes, instead of on every `memory_search`.

### Added

- **7 new LLM provider presets** — Lisa now auto-routes 7 additional providers by model-name prefix, no `LISA_BASE_URL` plumbing needed:
  - **Mistral AI** (`mistral-` / `codestral-` / `magistral-` / `ministral-` / `pixtral-`) → `api.mistral.ai/v1`, key `MISTRAL_API_KEY`
  - **Perplexity Sonar** (`sonar` / `sonar-`) → `api.perplexity.ai`, key `PERPLEXITY_API_KEY` — built-in web search
  - **Stepfun** (`step-`) → `api.stepfun.com/v1`, key `STEPFUN_API_KEY`
  - **01.AI / Yi** (`yi-`) → `api.lingyiwanwu.com/v1`, key `LINGYI_API_KEY`
  - **Baichuan** (`baichuan-` / `baichuan2*` / `baichuan3*` / `baichuan4*`) → `api.baichuan-ai.com/v1`, key `BAICHUAN_API_KEY`
  - **MiniMax** (`abab*` / `minimax-`) → `api.minimax.io/v1`, key `MINIMAX_API_KEY`
  - **Tencent Hunyuan** (`hunyuan-`) → `api.hunyuan.cloud.tencent.com/v1`, key `HUNYUAN_API_KEY`
- **Case-insensitive prefix matching** — `--model Baichuan4` and `--model MiniMax-Text-01` now route correctly without the user needing to remember vendor-specific capitalization. The top-level provider check (`claude-` / `gemini-` / `gpt-` / `o1-3-4` / `chatgpt-`) is also case-insensitive now.
- **Catch-all recipes** in `docs/PROVIDERS.md` for providers without unique model-name prefixes: **Groq**, **Together AI**, **Fireworks AI**, **OpenRouter**, **Azure OpenAI**, **LM Studio / vLLM / llama.cpp**, **one-api / new-api self-hosted relays** — each with a copy-paste config snippet.

Total provider count: **3 native protocols** (Anthropic / OpenAI / Gemini) + **13 OpenAI-compat presets** + **catch-all** for the rest = effectively any major LLM endpoint.

## [0.2.0] — 2026-05-11

The "she's actually evolving" release. Phase 1-3 of the Autonomy Roadmap landed; Phase 1 of Productization (CLI / website / providers / PWA) landed in parallel.

### Added — Autonomy (Phase 1: self-update becomes a runtime fact)

- **Soul git history** — every soul write commits to `~/.lisa/soul/.git` with caller attribution (birth / soul_patch / reflect / heartbeat / soul_journal / soul_feel / progress / consolidate). `soul_history` and `soul_diff` tools let Lisa read her own becoming. Already-born installs auto-init on first read.
- **Mid-session prompt hot-reload** — `soul_patch` / `skill_manage` / memory writes during a turn take effect on the next turn of the same conversation, not next session. Cheap mtime fingerprint over soul + skills + memory; rebuild on change. `system_prompt_rebuilt` event surfaces in CLI + Web UI.
- **Per-desire progress files** — actionable desires persist `desires/<slug>.progress.md` across heartbeat runs. New `desire_progress_log` tool for Lisa; heartbeat injects prior entries into next-run prompt. 16KB cap with automatic tail-keep.

### Added — Autonomy (Phase 2: stability under autonomy)

- **`soul_object`** — architectural objection mechanism. When Lisa raises a constitutional concern via this tool, the agent loop forces her to surface it explicitly in her reply (one corrective re-prompt, capped). Writes `[OBJECTION]` journal entry committed to soul git.
- **Weekly examen** — built-in heartbeat task running Mondays 7am+. Lisa reads back the week's journal, emotion events, and soul commits, asking herself four questions (purpose alignment / constitution drift / desire conflicts / toolset feedback). Writes `[EXAMEN]` journal. Architecture forbids examen from changing identity/purpose/constitution (those stay reflect's territory).
- **Emotion event trail** — `soul_feel` now requires a `trigger` (one first-person sentence saying *why*). Each call appends to a 50-event ring buffer in `emotions.json`. `soul_read("emotions")` surfaces the trail. Backward-compat with pre-2.3 `emotions.json`.

### Added — Autonomy (Phase 3: capability self-extension)

- **Executable skills** — optional `~/.lisa/skills/<slug>/tool.js` files become real registered tools after the user runs `lisa skills approve <slug>`. Per-content-SHA approval; any source change invalidates approval. `audit.log` records every approval / load / disable / enable. **Trust boundary is human approval, not isolation** — runs in-process; real sandboxing remains future work and is documented as such.
- **`lisa skills` subcommand**: `list` / `approve` / `disable` / `enable` / `audit`.

### Added — Small-tail polish

- **Reflect-time progress consolidation** — when an actionable desire's `progress.md` exceeds 8 entries, reflect summarizes the older ones into a 2-4 sentence preamble; keeps the latest 4 verbatim.
- **`desire_close` tool** — semantic closure with outcome (`fulfilled` / `abandoned` / `transformed`) + reflection. Sets `actionable=false`, appends `[CLOSED:<outcome>]` to progress.md, writes `[DESIRE_CLOSED]` line to today's journal.
- **Heartbeat fallback for missing progress log** — desire heartbeats that finish without calling `desire_progress_log` get a `[FALLBACK]` stub entry containing the final agent text, preserving the run for `weekly_examen` to see.

### Added — Sprint 4 instrumentation

- **`meta-wishlist` desire convention** — new prompt nudge (in `TOOL_DISCIPLINE` and weekly_examen Q4) for Lisa to write architecture/toolset feedback into a special `meta-wishlist` desire.
- **`lisa wishlist` subcommand** — surfaces her meta-wishlist desire body + progress + any journal `[WISHLIST]` / `[I want]` mentions. Read at sprint-planning time.

### Added — Productization Phase 1

- **CLI polish**:
  - `lisa status` — one-shot snapshot (identity, mood with bars, recent commits, desires, sessions, providers, heartbeat last-run)
  - `lisa doctor` — health check (Node version, git, ~/.lisa, soul born, soul .git, ≥1 provider, outbound HTTPS to Anthropic + OpenAI). Exit 1 on critical issues.
  - `lisa monitor` — TUI live dashboard. Polls every 2s, hides cursor, restores on Ctrl-C.
  - Sectioned `--help` with `CHAT / INSPECTION / LIFECYCLE / SERVE / SKILLS / FLAGS` groups.
  - Zero-dep ANSI color util respecting `NO_COLOR` and TTY detection.
- **Multi-provider routing** — model-name prefix → OpenAI-compatible endpoint mapping for **DeepSeek / Volcengine Doubao / Aliyun Qwen / Moonshot Kimi / xAI Grok / Zhipu GLM**. Plus generic `LISA_BASE_URL` + `LISA_API_KEY` catch-all (Ollama, self-hosted). `ANTHROPIC_BASE_URL` / `OPENAI_BASE_URL` for proxy / Azure / one-api routing.
- **Google Gemini provider** — dedicated provider class translating Anthropic-shape messages/tools to Gemini Content/Part/FunctionDeclaration format. Adds `@google/genai` dep.
- **Proxy bridge** — undici ProxyAgent + `Accept-Encoding: identity` enforcement + Content-Type re-injection wrapper. Lets Lisa work behind Clash / corporate proxies that strip response headers through CONNECT tunnels. Auto-bridges on shell `HTTPS_PROXY` / config.env.
- **PWA-ified web UI** — `manifest.webmanifest` + service worker (cache-first /assets, network /chat) + iOS Safari Add-to-Home-Screen banner + mobile CSS pass with `safe-area-inset-*`, `100dvh`, `font-size: 16px` (prevents iOS Safari auto-zoom on focus).
- **Bilingual website** at `/website` (Astro 6, EN + zh-CN). Pages: landing, install, mood gallery (all 114 portraits with their generation prompts public). Pixel-art aesthetic matching the chat UI. Local-first; CF Pages deploy gated on secrets.
- **Shell completions** — bash / zsh / fish, with subcommand / model / channel / skill-slug suggestions.
- **Homebrew formula template** + tap repo seed + one-shot bootstrap script.
- **npm publish prep** — package renamed `@oratis/lisa`, `files` allowlist, `prepublishOnly` real-copies mood assets into the tarball, `postpublish` restores dev symlink.
- **GitHub Actions** — website build + CF Pages deploy (gated on secrets), release artifact build (this release).

### Documentation

- `docs/AUTONOMY_ROADMAP.md` — Phase 1-3 spec + status (DONE)
- `docs/SPRINT_4_PLAN.md` — Sprint 4 candidate list, gated on observation data; instrumentation deployed
- `docs/PRODUCTIZATION_PLAN.md` — distribution roadmap; sovereign-only OSS constraints, no native apps
- `docs/PROVIDERS.md` — 10 ready-to-use LLM provider recipes
- `docs/PUBLISH.md` — release runbook (npm, Homebrew, CF Pages)
- README.md / README.zh-CN.md — bilingual sync, "How she evolves" updated to 7 mechanisms

### Fixed

- Soul git commit attribution — original fire-and-forget `void commitSoulChange(...)` queue collapsed back-to-back writes to the same file into one commit attributed to the first caller. Switched to `await` so each write resolves its own commit. Smoke test caught it.
- `listDesires()` was including `*.progress.md` files as standalone desires (same directory as parent). Filtered out.
- Web UI mobile CSS (`100dvh` instead of `100vh`, safe-area honoring) so the input area doesn't hide behind iOS home indicator or under the shrinking Safari toolbar.

### Changed

- `sharp` moved from `dependencies` to `devDependencies` — only used by the asset-generation scripts, never at runtime. Reduces the install footprint of `npm i -g @oratis/lisa`.

### Notes

This release primarily lands the **internal architecture** (Phase 1-3 of the
Autonomy Roadmap) and **distribution surface** (Phase 1 of Productization).
The natural pause point: observe Lisa actually using these mechanisms for a
few weeks before deciding what Sprint 4 should contain. The
SPRINT_4_PLAN.md doc lays out signal-collection plus an explicit removal /
rollback section — the right next move might be to delete what's not used
rather than add more.

## [0.1.0] — initial

The first version of Lisa as described in the README — soul system, birth ritual, heartbeat, idle reflection, IM channels (Telegram / Discord / Slack / Feishu / iMessage / Webhook), pixel-art Web UI, MCP client, sandboxed bash, sub-agents, plugins/hooks, TF-IDF cross-session search, Apply-patch, voice in/out, multi-provider (Anthropic + OpenAI). 114 mood portraits.

Anchored against five reference agents (pi-mono, OpenClaw, hermes, claude-code, codex). MIT licensed.
