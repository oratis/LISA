# LISA docs

Everything in `docs/` — indexed, so you can tell in one screen whether a file is
something to read, something to implement, or something that already happened.

The rule this index enforces: **a plan whose work has shipped moves to
[`archive/plans/`](./archive/plans/)**. What stays in `docs/` is either
documentation you use or work still open. If a plan here is finished, archive it.

- [Start here](#start-here) · [Current plans](#current-plans) · [Completed plans (archive)](#completed-plans-archive)
- [Releases](#releases) · [Reviews](#reviews) · [Runbooks](#runbooks) · [Research](#research) · [Design notes](#design-notes)

---

## Start here

| Doc | What it is |
|---|---|
| [GUIDE.md](./GUIDE.md) · [中文](./GUIDE.zh-CN.md) | The full user guide — install, every surface, soul, knowledge base, mail, channels, heartbeat, tools, config, REPL, layout. The [README](../README.md) is the 60-second version. |
| [PROVIDERS.md](./PROVIDERS.md) | Ready-to-use configs for 20+ LLM providers, including local ones. |
| [CODING_PLANS.md](./CODING_PLANS.md) | Running Lisa's coding work on a Claude Pro/Max, ChatGPT or Copilot subscription instead of a metered key — and why token extraction was refused. |
| [PTY_AGENTS.md](./PTY_AGENTS.md) | Steering a real `claude` / `codex` CLI through a pseudo-terminal, and adopting a session you started yourself. |
| [RELEASING.md](./RELEASING.md) | How to cut a release: version bump, notes, changelog, tags, npm, Homebrew, signing and notarization. |
| [PUBLISH.md](./PUBLISH.md) | The distribution channels themselves and the one-time credentials each needs. |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | Where to help, the norms, the local dev loop. |

The October 24 [product research](./RESEARCH_PRODUCT_ALIGNMENT_2026-10-24.md) informs the
[implementation proposal](./PLAN_PRODUCT_ALIGNMENT_2026-10-24.md) and the
[cross-platform design](./DESIGN_CROSS_PLATFORM_ASSISTANT_v1.0.md). The documents record the
v0.28.1 baseline and the features proposed at that time.

## Current plans

Open work. Each plan carries its own status line — trust that over this table.

**The spine**

| Plan | Scope |
|---|---|
| [ROADMAP_v1.0.md](./ROADMAP_v1.0.md) | The 1.0 roadmap: four pillars (Sense · Dispatch · Reve · Model) and what "1.0" means. Never archived — it is the map. |
| [PLAN_ALWAYS_ON_UPGRADE_2026-09-30.md](./PLAN_ALWAYS_ON_UPGRADE_2026-09-30.md) | Approved 2026-10-02, in progress: the upgrade after the always-on agent wave — Task Engine, Warden, Home + Relay, one portable Lisa; re-prioritizes the pillars and redefines 1.0. |
| [PLAN_PRODUCT_ALIGNMENT_2026-10-24.md](./PLAN_PRODUCT_ALIGNMENT_2026-10-24.md) | Proposed App, Mac and Web workflows, dependencies and acceptance criteria. |
| [PLAN_PLUGINS_CONNECTORS_2026-11-07.md](./PLAN_PLUGINS_CONNECTORS_2026-11-07.md) | GitHub read-only connection preview with durable chat continuation; roadmap for a shared plugin and connector system. |
| [PLAN_CONNECTOR_EXPANSION_2026-11-07.md](./PLAN_CONNECTOR_EXPANSION_2026-11-07.md) | Other connector research, provider-specific authorization limits, and phased Calendar / Gmail / Linear integration plan. |
| [POLICY_REACH_OUT.md](./POLICY_REACH_OUT.md) | The Reach-out charter: when Lisa may contact you first — dial, budget, quiet hours, red lines. Replaces the autonomy roadmap's "never reach out" non-goal. |
| [AUTONOMY_ROADMAP.md](./AUTONOMY_ROADMAP.md) | The autonomy arc (idle, heartbeat, examen, soul evolution) behind the Reve pillar. |
| [PLAN_PERSONAL_ASSISTANT_2026-09-27.md](./PLAN_PERSONAL_ASSISTANT_2026-09-27.md) | The personal-assistant review and execution plan behind v0.27 and Lisa Pocket 1.2. Its open follow-ups (durable tasks, cross-device Lisa, cloud connectors, tenant push) are picked up by PLAN_ALWAYS_ON_UPGRADE. |

**Four pillars**

| Plan | Scope |
|---|---|
| [PLAN_SENSE_v1.0.md](./PLAN_SENSE_v1.0.md) | Resident ambient perception, consent-gated. |
| [PLAN_SENSE_S2_v1.0.md](./PLAN_SENSE_S2_v1.0.md) | Ambient vision + voice — the most privacy-sensitive block; gated on the consent framework. |
| [PLAN_SENSE_SOCIAL_CONNECTORS_v1.0.md](./PLAN_SENSE_SOCIAL_CONNECTORS_v1.0.md) | Conversational social publishing through connected accounts. |
| [PLAN_DISPATCH_v1.0.md](./PLAN_DISPATCH_v1.0.md) | The unified command layer over local CLI agents + TakoAPI. |
| [Remote Mac agent design](./PLAN_REMOTE_MAC_AGENTS_2026-11-08.md) | Three-Mac design, first implementation, setup and validation of Claude Code approvals and reconnects. Physical-host acceptance remains open. |
| [PLAN_OBSERVER_DEEPENING_v1.0.md](./PLAN_OBSERVER_DEEPENING_v1.0.md) | Tier-2 fidelity for the codex / opencode / aider observers. |
| [PLAN_MODEL_v1.0.md](./PLAN_MODEL_v1.0.md) | From "bring your own endpoint" to real local deployment. |
| [PLAN_FOUNDATIONS_v1.0.md](./PLAN_FOUNDATIONS_v1.0.md) | The cross-cutting floor the other three stand on: consent, security, tests. |

**Cloud, accounts, identity**

| Plan | Scope |
|---|---|
| [PLAN_CLOUD_v1.0.md](./PLAN_CLOUD_v1.0.md) | LISA Cloud on GCP. M0 deployed; per-user isolation still open. |
| [PLAN_ACCOUNTS_BILLING_v1.0.md](./PLAN_ACCOUNTS_BILLING_v1.0.md) | Centralized accounts and token billing. |
| [Web3 and crypto payments (中文)](./PLAN_WEB3_PAYMENTS_2026-12-22.md) | Every payment touchpoint with a verdict. In code and off by default: stablecoins through the existing Stripe Checkout, and the owner's choice of USDC/USDT0 on X Layer straight to their own wallet. Agent top-ups wait for evidence; iOS and outbound wallets are excluded. |
| [PLAN_IDENTITY_v1.0.md](./PLAN_IDENTITY_v1.0.md) | "One identity, two data planes" — who you are vs. where your Lisa lives. |
| [PLAN_WEB_SIGNUP_v1.0.md](./PLAN_WEB_SIGNUP_v1.0.md) | Signup / login on meetlisa.ai and the signed-in web app. |

**Capabilities**

| Plan | Scope |
|---|---|
| [PLAN_HARNESS_ALIGNMENT_v1.0.md](./PLAN_HARNESS_ALIGNMENT_v1.0.md) | Aligning with the DeepSeek harness: capability seam, sandbox modes, prompt in the session log. |
| [T3 Code agent workflow proposal](./PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md) | Three implemented Fleet phases: timelines, scoped Pocket viewing, per-turn diffs and agent handoffs; optional follow-up proposals remain separate. See the [user guide](FLEET.md). |
| [T4-class agent workspace plan (中文)](./PLAN_T4_AGENT_WORKSPACES_2026-12-11.md) | Proposed six-phase plan that brings Fleet's review loop to the local Mac and reaches parity with Orca, Mira and peers: per-task worktrees and lifecycle scripts, in-app review and PRs, terminal and preview, a programmable control surface, best-of-N, and limited sharing. |
| [PLAN_MAIL_v1.0.md](./PLAN_MAIL_v1.0.md) | The read-only mailbox and its daily digest. |

**Clients and surfaces**

| Plan | Scope |
|---|---|
| [IOS_COMPANION_PLAN.md](./IOS_COMPANION_PLAN.md) | The Lisa Pocket design. |
| [PLAN_MAC_APP_STORE_v1.0.md](./PLAN_MAC_APP_STORE_v1.0.md) | Whether Lisa.app can ship on the Mac App Store (verdict: only the thin client). |
| [MAC_ISLAND_PLAN.md](./MAC_ISLAND_PLAN.md) | The menu-bar island. |
| [PLAN_ROOM_v1.0.md](./PLAN_ROOM_v1.0.md) | The room she lives in — research and design (Phases 1–4 landed; v2.0 is archived). |
| [Room skins, wardrobe and desktop wallpaper (中文)](./PLAN_ROOM_SKINS_AND_DESKTOP_2026-12-30.md) | Six new Soft Ink outfits inspired by the model-girl archetype archive, in-Room Wardrobe with SSE sync and sovereign `room_decorate` support, and macOS live desktop wallpaper mode. |
| [PLAN_WEBSITE_REBUILD_v1.0.md](./PLAN_WEBSITE_REBUILD_v1.0.md) | Rebuilding meetlisa.ai in the Hakko design language. |

**Older plans, kept for their reasoning**

| Plan | Scope |
|---|---|
| [ORCHESTRATOR_PLAN.md](./ORCHESTRATOR_PLAN.md) | The original "LISA as mission control" plan (2026-05). |
| [PRODUCTIZATION_PLAN.md](./PRODUCTIZATION_PLAN.md) | CLI polish / website / providers / Mac app under the sovereign-only, OSS-only constraint. |
| [SPRINT_4_PLAN.md](./SPRINT_4_PLAN.md) | A data-gated candidate list, deliberately never committed to. |

## Completed plans (archive)

Shipped. Kept because the reasoning and the debates are still worth reading —
several are cited by name from source comments.

| Plan | Shipped as |
|---|---|
| [Web, Mac and Pocket UX plan (中文)](./archive/plans/PLAN_UX_2026-12-13.zh-CN.md) | [Lisa 0.36.0 and Pocket 1.6](./RELEASE_v0.36.0.md) · [Implementation, 19 comparisons and verification](./design/2026-12-13-ux/implementation.md). |
| [PLAN_AUTH_OTP_GOOGLE_v1.0.md](./archive/plans/PLAN_AUTH_OTP_GOOGLE_v1.0.md) | Email-OTP + Google Sign-In (status: IMPLEMENTED, 2026-07-24). |
| [PLAN_KNOWLEDGE_BASE_v1.0.md](./archive/plans/PLAN_KNOWLEDGE_BASE_v1.0.md) | The 3-layer personal knowledge base (PRs #235–#242). |
| [PLAN_KNOWLEDGE_BASE_v2.0.md](./archive/plans/PLAN_KNOWLEDGE_BASE_v2.0.md) | Knowledge base v2: URL ingest, the daily brief, the link graph. |
| [HANDOFF_KNOWLEDGE_BASE_v2.0.md](./archive/plans/HANDOFF_KNOWLEDGE_BASE_v2.0.md) | The K-series handoff; the work landed in v0.21.0. |
| [PLAN_REVE_v1.0.md](./archive/plans/PLAN_REVE_v1.0.md) | Hardening autonomous reflection: quality gates, budgets, observability. |
| [PLAN_DISPATCH_D2B_v1.0.md](./archive/plans/PLAN_DISPATCH_D2B_v1.0.md) | D2b — A2A adapter putting remote agents in the hub. |
| [PLAN_DISPATCH_D4_v1.0.md](./archive/plans/PLAN_DISPATCH_D4_v1.0.md) | D4 — multi-agent monitor and advisor actions. |
| [PLAN_DESIRE_EVOLUTION_v1.0.md](./archive/plans/PLAN_DESIRE_EVOLUTION_v1.0.md) | Desire evolution while preserving sovereignty. |
| [PLAN_MODEL_TUNING_v1.0.md](./archive/plans/PLAN_MODEL_TUNING_v1.0.md) | Per-model knobs for the Anthropic provider. |
| [PLAN_IOS_ONBOARDING_v1.0.md](./archive/plans/PLAN_IOS_ONBOARDING_v1.0.md) | First launch and pairing on iOS. |
| [PLAN_IOS_REACHABILITY_v1.0.md](./archive/plans/PLAN_IOS_REACHABILITY_v1.0.md) | "Always reach Lisa" — R1–R5 reachability and cloud relay. |
| [PLAN_GRAMOPHONE_v1.0.md](./archive/plans/PLAN_GRAMOPHONE_v1.0.md) | Opt-in ambient music in the room. |
| [PLAN_UI_SESSION_SHELL_v1.0.md](./archive/plans/PLAN_UI_SESSION_SHELL_v1.0.md) | The three-column session shell, phases 1–3 (PRs #343–#345). |
| [PLAN_UI_SESSION_SHELL_v1.1.md](./archive/plans/PLAN_UI_SESSION_SHELL_v1.1.md) | Its follow-up wave F1–F7 (PRs #346–#350). |
| [PLAN_ROOM_v2.0.md](./archive/plans/PLAN_ROOM_v2.0.md) | The room's life system, phases A–E (PRs #221, #222 + 换景). |
| [PLAN_DESIRE_DYNAMICS_v2.0.md](./archive/plans/PLAN_DESIRE_DYNAMICS_v2.0.md) | Desire dynamics v2, PRs A–C including cloud parity. |

## Releases

- [v0.38.0 — Keep your Mac awake while agents work](./RELEASE_v0.38.0.md)
- [v0.37.1 — Smoother movement and evening light in Room](./RELEASE_v0.37.1.md)
- [v0.37.0 — Room wardrobe and live Mac desktop](./RELEASE_v0.37.0.md)
- [v0.36.0 — Chat, task workflows and Fleet approvals](./RELEASE_v0.36.0.md)
- [v0.35.0 — Fleet coding-agent workbench](./RELEASE_v0.35.0.md)
- [v0.34.0 — Always-on Tasks, Hardened Warden, Portable MCP, and Improve LISA](./RELEASE_v0.34.0.md)
- [v0.33.0 — Game libraries and app connectors](./RELEASE_v0.33.0.md)
- [v0.32.0 — Follow the work, review each turn](./RELEASE_v0.32.0.md) · [release checklist](./RELEASE_CHECKLIST_v0.32.0.md)
- [v0.31.0 — Your other Macs, more of your apps](./RELEASE_v0.31.0.md)
- [v0.30.3 — A clearer account and Pocket experience](./RELEASE_v0.30.3.md)
- [v0.30.2 — A clearer account and Pocket experience](./RELEASE_v0.30.2.md)
- [v0.30.1 — a clearer everyday view](./RELEASE_v0.30.1.md)
- [v0.30.0 — Yours to see, keep and undo](./RELEASE_v0.30.0.md)
- [v0.29.1 — Mac connection security and reliability](./RELEASE_v0.29.1.md)
- [v0.29.0 — Pocket connects to your Mac anywhere](./RELEASE_v0.29.0.md)
- [v0.28.2 — a little more room](./RELEASE_v0.28.2.md)
- [v0.28.1 — Soft Ink, Tasks & Trust](./RELEASE_v0.28.1.md)

[RELEASING.md](./RELEASING.md) is the how. [CHANGELOG.md](../CHANGELOG.md) is
generated from the notes below by `npm run changelog` — so the note is the
source, and the changelog is the summary.

[v0.24.0](./RELEASE_v0.24.0.md) ·
[v0.23.0](./RELEASE_v0.23.0.md) ·
[v0.22.0](./RELEASE_v0.22.0.md) ·
[v0.21.0](./RELEASE_v0.21.0.md) ·
[v0.20.0](./RELEASE_v0.20.0.md) ·
[v0.19.0](./RELEASE_v0.19.0.md) ·
[v0.18.1](./RELEASE_v0.18.1.md) ·
[v0.18.0](./RELEASE_v0.18.0.md) ·
[v0.17.0](./RELEASE_v0.17.0.md) ·
[v0.16.0](./RELEASE_v0.16.0.md) ·
[v0.15.0](./RELEASE_v0.15.0.md) ·
[v0.14.0](./RELEASE_v0.14.0.md) ·
[v0.13.0](./RELEASE_v0.13.0.md) ·
[v0.12.0](./RELEASE_v0.12.0.md) ·
[v0.11.1](./RELEASE_v0.11.1.md) ·
[v0.11.0](./RELEASE_v0.11.0.md) ·
[v0.10.0](./RELEASE_v0.10.0.md) ·
[v0.9.1](./RELEASE_v0.9.1.md) ·
[v0.6.0](./RELEASE_v0.6.0.md) ·
[v0.5.0](./RELEASE_v0.5.0.md) ·
[v0.4.0](./RELEASE_v0.4.0.md) ·
[v0.3.1](./RELEASE_v0.3.1.md) ·
[v0.3.0](./RELEASE_v0.3.0.md) ·
[v0.2.0](./RELEASE_v0.2.0.md)

## Reviews

- [2026-10-07 PA review and iOS remediation](REVIEW_2026-10-07.md): merged versus pending capabilities, October 5 rejection and current fixes.

Point-in-time assessments. Each names its baseline commit; read the newest first.

| Review | Baseline |
|---|---|
| [Web, Mac and Pocket UX review (中文)](./REVIEW_UX_v0.35.0.zh-CN.md) | v0.35.0 (`275d36ac`), 2026-12-13. [Baseline evidence and prototypes](./design/2026-12-13-ux/README.md) for the Web shell, native Mac windows, Lisa Pocket and Fleet. |
| [REVIEW_DESIGN_MAC_WEB_v0.31.0.md](./REVIEW_DESIGN_MAC_WEB_v0.31.0.md) | v0.31.0 (`ae84d9a7`), 2026-11-13: visual and interaction design of the Mac app and the web shell. 20 findings with before/after [mockups](./design/2026-11-13-mac-web-review/README.md). Proposals only, awaiting confirmation. |
| [REVIEW_SKILLS_IMPORT_2026-11-07.md](./REVIEW_SKILLS_IMPORT_2026-11-07.md) | Installed Mac backend 0.29.1: 28 personal skill entries deduplicated to 17; two skill executions in one real chat. |
| [PROJECT_REVIEW_AND_OPTIMIZATION_v0.21.0.md](./PROJECT_REVIEW_AND_OPTIMIZATION_v0.21.0.md) | Whole-project review, 2026-07-26. |
| [REVIEW_IOS_APP_v1.0.md](./REVIEW_IOS_APP_v1.0.md) | Lisa Pocket layout + functionality. |
| [PRODUCT_REVIEW_v0.9.md](./PRODUCT_REVIEW_v0.9.md) | Product capability review at v0.9. |
| [PRODUCT_REVIEW_v0.3.md](./PRODUCT_REVIEW_v0.3.md) | The first capability review + tuning plan. |

The [v0.24.0 UX](./PROJECT_REVIEW_UX_v0.24.0.md) and [technical reviews](./PROJECT_REVIEW_TECH_v0.24.0.md)
(2026-09-05, baseline `26266a5`) superseded the v0.21.0 review.

## Runbooks

Operational procedures for things that are live.

| Runbook | For |
|---|---|
| [RUNBOOK_CLOUD_PROD.md](./RUNBOOK_CLOUD_PROD.md) | The production Cloud Run deployment. |
| [RUNBOOK_ACCOUNTS_LAUNCH.md](./RUNBOOK_ACCOUNTS_LAUNCH.md) | Launching accounts / auth: the operational config the code alone doesn't cover. |
| [WEBSITE_OPS.md](./WEBSITE_OPS.md) | meetlisa.ai — deploys, DNS, rollbacks. |
| [FOOTPRINT.md](./FOOTPRINT.md) | What the resident service actually costs in CPU, memory and wakeups. |
| [OBSERVER_FIDELITY.md](./OBSERVER_FIDELITY.md) | Which fields each observer really produces, with the live-verification log. |
| [TELEMETRY.md](./TELEMETRY.md) | L1 local-only telemetry ledger schema, 30-day retention, opt-out (`LISA_TELEMETRY=off`), and L2/L3 scope. |

## Research

Background reading that shaped a design, kept separate from the plans so a
finding is never mistaken for a commitment.

| Note | Subject |
|---|---|
| [Web3 and crypto payments (中文)](./RESEARCH_WEB3_PAYMENTS_2026-12-22.md) | Stripe stablecoins, Coinbase Business and other acquirers, x402 and MPP, OpenRouter's crypto credits, and the App Store, China, US and EU limits, with sources and open gaps. |
| [T4-class agent workspaces (中文)](./RESEARCH_T4_AGENT_WORKSPACES_2026-12-11.md) | Orca, Mira, T4 Code, T3 Code since November and their peers, with an 84-row capability matrix against LISA 0.34.0. Source notes in [research/t4-agent-workspaces-2026-12/](./research/t4-agent-workspaces-2026-12/README.md). |
| [Game platform connectors (中文)](./RESEARCH_GAME_PLATFORM_CONNECTORS_2026-11-22.md) | Player authorization, publisher-only APIs, local library exports, and a read-only integration roadmap for LISA. |
| [THREAT_MODEL.md](./THREAT_MODEL.md) | The threat model: what Warden, taint, hygiene and the relay defend against, and what is shipped vs planned. |
| [RESEARCH_PRODUCT_ALIGNMENT_2026-10-24.md](./RESEARCH_PRODUCT_ALIGNMENT_2026-10-24.md) | Manus, Dot and Muse research with a [source register and LISA capability inventory](./research/product-alignment-2026-10/README.md). |
| [RESEARCH_PLUGINS_CONNECTORS_2026-11-07.md](./RESEARCH_PLUGINS_CONNECTORS_2026-11-07.md) | Grok Bot and Manus plugin/connector research, in-chat authorization, and the LISA baseline. |
| [RESEARCH_ALWAYS_ON_AGENTS_2026-09-30.md](./RESEARCH_ALWAYS_ON_AGENTS_2026-09-30.md) | The always-on agent wave — Grok Bot, Cue, Muse, Dots and the landscape — compared against LISA. Source memos in [research/always-on-agents-2026-09/](./research/always-on-agents-2026-09/README.md). |
| [RESEARCH_MUSE_2026-09-27.md](./RESEARCH_MUSE_2026-09-27.md) | Meta Muse, read for the Lisa Pocket 1.2 submission. |
| [RESEARCH_DEEPSEEK_HARNESS.md](./RESEARCH_DEEPSEEK_HARNESS.md) | The dsh harness, and what LISA should take from it. |
| [RESEARCH_KNOWLEDGE_INTERNALIZATION.md](./RESEARCH_KNOWLEDGE_INTERNALIZATION.md) | How an agent might internalize what it reads. |
| [RESEARCH_LEARNING_IN_REFERENCING.md](./RESEARCH_LEARNING_IN_REFERENCING.md) | Learning-in-referencing — the research track behind Reve. |
| [RESEARCH_OPEN_SOURCE_GAME_MODELS.md](./RESEARCH_OPEN_SOURCE_GAME_MODELS.md) | Open-source game/character models surveyed for the room. |

## Design notes

Smaller, self-contained design write-ups that aren't plans with phases.

| Note | Subject |
|---|---|
| [Interactive design review (中文)](./design/2026-12-13-ux/README.md) | [Open the 19 scenarios locally](./design/2026-12-13-ux/index.html) to compare v0.35.0, interactive prototypes and [implementation captures](./design/2026-12-13-ux/index.html?view=implemented). [Cross-platform coverage](./design/2026-12-13-ux/coverage.md) lists the behaviors to preserve. |
| [DESIGN_CROSS_PLATFORM_ASSISTANT_v1.0.md](./DESIGN_CROSS_PLATFORM_ASSISTANT_v1.0.md) | Proposed layouts and interaction states for tasks, approvals and results across App, Mac and Web. |
| [DESIGN_COMPRESSION_GATE.md](./DESIGN_COMPRESSION_GATE.md) | The compression-gain consolidation gate. |
| [DESIGN_CONCEPT_BENCH.md](./DESIGN_CONCEPT_BENCH.md) | A constructed-language benchmark that turns misunderstanding into a controlled variable. |
| [DESIGN_LEXICAL_ENTRY.md](./DESIGN_LEXICAL_ENTRY.md) | Token-triggered lexical-entry memory. |
| [SHOW_HN_DRAFT.md](./SHOW_HN_DRAFT.md) | The launch post draft. |

- [2026-10-07 open PR integration and App Store audit](./REVIEW_OPEN_PRS_2026-10-07.md) — per-PR fixes, AI Personal Assistant positioning and release gates.
- [2026-10-24 Lisa Pocket live verification](./REVIEW_POCKET_LIVE_2026-10-24.md) — confirmed US App Store availability, Cloudflare 1010 diagnosis and production native-client login/chat checks.

## Desktop fixes and personal improvement planning

| Document | Scope |
|---|---|
| [PLAN_IMPROVE_LISA_2026-11-07.md](PLAN_IMPROVE_LISA_2026-11-07.md) | Dedicated improvement sessions, personal capability versions, activation/rollback and upstream PRs. |
| [REVIEW_E2E_2026-11-07.md](REVIEW_E2E_2026-11-07.md) | Historical installed-app diagnosis and E01–E07 findings. |
| [REVIEW_E2E_FIXES_2026-11-07.md](REVIEW_E2E_FIXES_2026-11-07.md) | Historical local repair, regression and installation receipt; PR checks are recorded separately. |
