# LISA v0.34.0 — current capabilities for coordinating coding agents (internal codebase inventory)

Scope and conventions. Sources are local files in the worktree `t4-agent-research-lisa-improvements-b1542e` (branch tip `f45c07c`, release 0.34.0, read 2026-12-11). Links are relative to this notes file; `path:line` anchors were read directly. Status labels: **IMPLEMENTED** (shipped in code, limits stated), **PARTIAL**, **ABSENT**. "Flagged" = behind an env flag and off by default. "Doc-only" = stated in docs, not verified in code. Nothing was built, run or tested; all statements about runtime behaviour are from reading code and docs.

LISA has four distinct ways of touching coding agents, which the rest of this file keeps apart because they have very different capabilities:

| Layer | What it is | Where |
|---|---|---|
| **Observe (Control)** | Read-only adapters that tail other CLIs' on-disk session files and normalise them into one roster | `src/integrations/*`, hub in `src/integrations/hub.ts` |
| **Dispatch** | LISA's chat tools spawn a vendor CLI headless and detached (`claude -p`, `codex exec`, …), tracked in a ledger | `src/tools/dispatch_agent.ts`, `compare_agents.ts`, `run_on_plan.ts`, `scheduled_dispatch.ts` |
| **Managed / PTY** | Managed = LISA's own agent loop with per-tool approval; PTY = real `claude`/`codex` under a pseudo-terminal (flagged, experimental) | `src/agents/managed.ts`, `src/agents/pty.ts` |
| **Fleet** | A controlling Mac starts an approval-gated, sandboxed task in an authorised workspace on a paired executing Mac; durable timeline, per-turn checkpoints, handoff, restore, merge | `src/remote/fleet/*` |

Compact status matrix (details and evidence in the sections below):

| Area | Status |
|---|---|
| Observe Claude Code / Codex / OpenCode / Aider / Cursor CLI / Gemini CLI | IMPLEMENTED (only Claude Code on by default; non-Claude observers fixture-tested, not live-verified) |
| Launch headless: claude, codex, opencode, aider, copilot, cursor, gemini | IMPLEMENTED (fire-and-forget; log tail + exit status; no follow-up turns) |
| Pi agent; user-defined custom CLI agent via config | ABSENT |
| Git worktree isolation | PARTIAL (compare_agents auto-creates; Fleet owner-created; none for dispatch/managed/PTY) |
| Setup scripts, env-file copy, port allocation per worktree | ABSENT |
| Parallel agents on one machine | PARTIAL (dispatch + compare_agents yes; Fleet is one task per host) |
| Embedded interactive terminal | ABSENT (line-oriented PTY input + 4,000-char text tail, flagged) |
| Per-task durable timeline with reconnect catch-up | IMPLEMENTED for Fleet only |
| Per-turn checkpoints, file diff, single-file restore, merge-with-preview | IMPLEMENTED for Fleet only (checkpointed worktree workspaces) |
| Inline diff comments fed back to agent | ABSENT |
| Commit / push / PR creation from the task UI | ABSENT in UI (chat tool `github` can `pr_create`/`pr_merge` via `gh`) |
| Issue tracker → task | ABSENT as a flow (GitHub/Linear/Jira connectors are read-only) |
| Portable MCP server exposing agent/Fleet control | ABSENT (MCP exposes persona/memory/KB/tasks only) |
| Team / multiplayer | ABSENT (single owner) |
| In-app browser / dev-server preview | ABSENT |
| Subscription "coding plans" | IMPLEMENTED for dispatch/PTY paths; Fleet requires API keys |
| Windows / Linux / Android clients for agent control | ABSENT (Fleet adapters are macOS-only; iOS Pocket only on mobile) |

## 1. Agent support matrix: observe, launch/manage, hand off, and how a new agent is added

### Takeaway
LISA can passively observe six coding CLIs and launch seven headlessly, but deep control (follow-up turns, per-tool approval, checkpoints, handoff) exists only for Claude Code and Codex inside Fleet, plus a flagged PTY path for `claude`/`codex`. There is no Pi support and no config-driven way to register a custom CLI agent: every layer has a hard-coded agent list that must be edited in code.

### Cited Findings
Support matrix as implemented in code:

| Agent | Observe | Headless dispatch | compare_agents / scheduled_dispatch | run_on_plan (subscription) | PTY (flagged) | Fleet adapter |
|---|---|---|---|---|---|---|
| Claude Code | Yes, **on by default**, richest (incl. pending permission; loopback-only transcript view) | `claude -p` | Yes / Yes | `plan://claude` | Yes, plus resume-adopt of idle sessions | `claude-code` (Read/Edit/Write with per-call approval, follow-up turns) |
| Codex | Yes, opt-in | `codex exec` | Yes / Yes | `plan://codex` | Yes (new sessions only; resume-adopt refused) | `codex` (one-shot packet review) and `codex-workspace` (List/Read/Edit/Write via Fleet tools) |
| OpenCode | Yes, opt-in (needs `sqlite3` CLI) | `opencode run` | Yes / Yes | No | No | No |
| Aider | Yes, opt-in (needs `watchRoots`) | `aider --message … --yes` | Yes / Yes | No | No | No |
| Cursor CLI | Yes, opt-in | `agent -p` / `cursor-agent` / `LISA_CURSOR_CMD` | **No / No** | No | No | No |
| Gemini CLI | Yes, opt-in | `gemini -p` / `LISA_GEMINI_CLI_CMD` | **No / No** | No | No | No |
| GitHub Copilot CLI | **No observer** | `copilot -p` | No / No | `plan://copilot` | No | No |
| Pi | No | No | No | No | No | No |

- Dispatch backends are the fixed tuple `claude, codex, opencode, aider, copilot, cursor, gemini`, each with a capability profile used for `agent:"auto"` routing — [src/orchestrator/capabilities.ts:10-134](../../src/orchestrator/capabilities.ts); argv per backend is a `switch` — [src/tools/dispatch_agent.ts:107-137](../../src/tools/dispatch_agent.ts).
- Observers registered at startup: claude-code, codex, cursor, gemini-cli, github-pr, opencode, aider, git, shell, takoapi, managed, pty (twelve; no `copilot` directory exists) — [src/integrations/registry.ts:60-85](../../src/integrations/registry.ts). Defaults: only `claude-code`, `managed`, `pty` enabled; the rest are opt-in in `~/.lisa/agents.json` — [src/integrations/hub.ts:28-75](../../src/integrations/hub.ts).
- `capabilities.ts` declares `observerKind: "copilot"` for the Copilot backend although no such observer is registered (code inconsistency) — [src/orchestrator/capabilities.ts:119-132](../../src/orchestrator/capabilities.ts).
- `compare_agents` and `scheduled_dispatch` accept only `claude | codex | opencode | aider`; the 0.34.0 Cursor/Gemini backends were not added to them — [src/integrations/comparisons.ts:13](../../src/integrations/comparisons.ts), [src/integrations/scheduled-dispatch.ts:16](../../src/integrations/scheduled-dispatch.ts), [src/tools/compare_agents.ts:82-86](../../src/tools/compare_agents.ts).
- Observed sessions are normalised to `AgentSession` with states `working | waiting | error | idle | done | unknown`; an externally started CLI has no `controllable` field and is observe-only — [src/integrations/types.ts:14-103](../../src/integrations/types.ts).
- Observer fidelity differs: among the four agents in the fidelity table, `pendingPermission` is available only for Claude Code; Aider has no tool stream or tokens; Codex/OpenCode/Aider rows in the live-verification log are still "pending" — [docs/OBSERVER_FIDELITY.md](../../docs/OBSERVER_FIDELITY.md). The newer Gemini CLI observer also derives a pending-approval tool name; the Codex observer sets it to `undefined`, and the Cursor observer has no such field (the fidelity doc has not been extended to Cursor/Gemini) — [src/integrations/gemini-cli/observer.ts:12,256-273](../../src/integrations/gemini-cli/observer.ts), [src/integrations/codex/observer.ts:543](../../src/integrations/codex/observer.ts).
- Coding plans exist for exactly `claude`, `codex`, `copilot` — [src/model/plans.ts:27](../../src/model/plans.ts).
- PTY agents: real `claude`/`codex` under `node-pty`, off unless `LISA_PTY_AGENTS=1`; resume-adopt (`claude --resume <id>`) is Claude-only and refused for live sessions (HTTP 409) and for Codex (HTTP 400) — [docs/PTY_AGENTS.md](../../docs/PTY_AGENTS.md), [src/agents/pty.ts:116,347-380](../../src/agents/pty.ts).
- Fleet agents are the closed union `"claude-code" | "codex" | "codex-workspace"`; capability flags per task are `observe/append/cancel/approve/resume/handoff`, with `resume` always false and `append`/`approve` false for `codex` packet mode — [src/remote/fleet/types.ts:71-109](../../src/remote/fleet/types.ts).
- Handoff between agents exists only in Fleet: after a task ends, pick another Fleet agent and one checkpointed turn, preview the exact packet (initial requirement, that turn's request/result, file diffs, user notes), confirm within ten minutes; maximum 20 files / 96 KiB; same executing Mac and workspace only — [docs/FLEET.md](../../docs/FLEET.md), [src/remote/fleet/host-service.ts:1057-1123](../../src/remote/fleet/host-service.ts).
- Adapter seams that exist: (a) observer — `AgentObserver { agent; start(emit); list(); stop() }` registered with `registerIntegration(name, factory)` — [src/integrations/types.ts:163-175](../../src/integrations/types.ts), [src/integrations/registry.ts:13](../../src/integrations/registry.ts); (b) Fleet runner — `ClaudeRunner { reason(); start(cwd, events) → { pid, send, decide, cancel } }`, implemented by `LocalClaude`, `LocalCodex`, `LocalCodexWorkspace` and wired by name in `FleetApi` — [src/remote/fleet/claude.ts:20-39](../../src/remote/fleet/claude.ts), [src/remote/fleet/api.ts:26-33](../../src/remote/fleet/api.ts).
- Managed agents are LISA's own loop (own provider/model), not an external CLI; they pause on every mutating tool and are denied the tools that launch or feed other agents — [src/agents/managed.ts:1-66](../../src/agents/managed.ts), [src/tools/registry.ts:284-314](../../src/tools/registry.ts).
- Docs disagree with code in three places: README says Control observes "Claude Code, Codex, OpenCode and Aider" (code also has Cursor and Gemini observers) — [README.md:65](../../README.md); ORCHESTRATOR_PLAN still lists Codex/OpenCode/Aider observers as "planned" although they exist — [docs/ORCHESTRATOR_PLAN.md:58-63](../../docs/ORCHESTRATOR_PLAN.md); the GUIDE tool table describes `dispatch_agent` as launching "managed + PTY" agents, whereas the code spawns a detached headless CLI — [docs/GUIDE.md:520](../../docs/GUIDE.md) vs [src/tools/dispatch_agent.ts:1-25](../../src/tools/dispatch_agent.ts).

### Inferences
- Adding a new CLI agent today means code changes in up to five places: an observer module plus an import line in `registerBuiltinIntegrations`; `DISPATCH_BACKENDS` + `AGENT_CAPABILITIES`; the `buildDispatchArgv`/`resolveDispatchBinary` switches and the tool's JSON-schema enum; optionally `CompareAgentKind`/`ScheduledAgent`; and, for Fleet, a new `ClaudeRunner` plus the `FleetAgent` union and `adapter()` switch. A declarative "custom agent" descriptor (command template, session-store location, capabilities) would most naturally extend `src/orchestrator/capabilities.ts` and `src/integrations/registry.ts`.
- The widest gap versus parallel-agent workspaces is that the rich path (Fleet) supports the fewest agents, while the broad path (dispatch) is fire-and-forget with no follow-up, approval or diff.

### Gaps
- Whether community observer modules can be loaded dynamically (plugin path) was not confirmed; the registry comment says adapters "slot in by importing one more module", and only static imports were found.
- Live behaviour of the Cursor, Gemini, OpenCode, Aider and Codex observers against current CLI versions is not verified by the project itself (per OBSERVER_FIDELITY) and was not tested here.
- Pi appears only as an architecture credit in the README; no integration code was found.

## 2. Isolation: worktrees, setup scripts, env/ports, cleanup, quotas

### Takeaway
Worktree isolation is PARTIAL and exists in two unrelated forms: `compare_agents` auto-creates one branch-backed worktree per agent, and Fleet lets the executing Mac's owner manually create a detached worktree workspace that then gets checkpoints, merge and cleanup. Ordinary dispatch, managed and PTY agents run directly in the given directory, and there is no setup-script, env-copy or port-allocation mechanism anywhere.

### Cited Findings
- `compare_agents start`: for each agent, `git worktree add -b lisa-compare/<jobId>-<agent> <lisaHome>/compare/<jobId>/<agent> HEAD` (branch, not detached; based on the repo's current HEAD), then launches the agent there; `cleanup` runs `git worktree remove --force` and `git branch -D`; job ledger in `<lisaHome>/comparisons.json` — [src/tools/compare_agents.ts:105-157,212-231](../../src/tools/compare_agents.ts), [src/integrations/comparisons.ts:32-38](../../src/integrations/comparisons.ts). Triggered by the model calling the tool in chat.
- `dispatch_agent`'s `worktree: true` only declares that the supplied cwd is already an isolated worktree so the cwd lock is skipped; it does not create one — [src/tools/dispatch_agent.ts:58-80,257-269](../../src/tools/dispatch_agent.ts).
- Same-directory protection for non-worktree mutating dispatches: exclusive lock keyed on the canonical realpath, reclaimed for dead PIDs or after 24 h, plus a check of live hub sessions in that cwd; overridable with `force`, `worktree` or `readOnly` — [src/integrations/cwd-lock.ts:1-20](../../src/integrations/cwd-lock.ts), [src/tools/dispatch_agent.ts:87-104,502-515](../../src/tools/dispatch_agent.ts).
- Fleet worktree: owner-only action on the executing Mac (`POST /api/fleet/worktrees`) → `git worktree add --detach <parent-of-source>/lisa-fleet-<UUID> <HEAD commit>`; uncommitted source changes are not copied; smudge/clean filters disabled; registered as a new workspace named "<source> · Fleet" that must be granted to the controller separately; creation provenance (source workspace, git identity, base commit, branch) is recorded for later merge — [src/remote/fleet/checkpoints.ts:73-106](../../src/remote/fleet/checkpoints.ts), [src/remote/fleet/host-service.ts:1179-1205](../../src/remote/fleet/host-service.ts), [docs/FLEET.md](../../docs/FLEET.md).
- Fleet limits: at most 32 non-archived workspaces per host; workspace roots must be ≥3 path components, not under dot-directories, not the home directory itself, not overlapping LISA's home or system roots — [src/remote/fleet/host-service.ts:420-451,1183](../../src/remote/fleet/host-service.ts).
- Fleet cleanup: a separate checkbox in the merge preview; only the recorded LISA-owned worktree, after identity/content recheck; ignored files block cleanup; removed workspaces stay visible for history but cannot start tasks; older worktrees without provenance need manual merge — [docs/FLEET.md](../../docs/FLEET.md).
- Fleet storage quotas: checkpoint snapshots capped at 2,000 entries / 16 MiB each, 64 KiB per displayed diff, first 100 turns; cross-task checkpoint quota default 512 MiB with optional retention in days; exceeding quota skips the snapshot without stopping the agent — [src/remote/fleet/checkpoints.ts:17-19](../../src/remote/fleet/checkpoints.ts), [docs/FLEET.md](../../docs/FLEET.md), [docs/EXECUTION_FLEET_COMPLETE_RELEASE_2026-11-14.md](../../docs/EXECUTION_FLEET_COMPLETE_RELEASE_2026-11-14.md).
- Fleet process isolation for Claude: macOS Seatbelt profile allowing read/write only in the workspace and a private scratch dir, denying `/Users`, `/Volumes`, temp dirs, LISA home, the workspace's `.git` and `.claude`; env reduced to `PATH=/usr/bin:/bin`, scratch `CLAUDE_CONFIG_DIR`, API key; `--bare --setting-sources "" --strict-mcp-config --disable-slash-commands`, hooks disabled — [src/remote/fleet/claude.ts:104-182](../../src/remote/fleet/claude.ts).
- Task Engine runs get a per-task folder `<lisaHome>/task-workspaces/<taskId>/`, not a worktree of a user repo — [src/tasks/workspace.ts:1-28](../../src/tasks/workspace.ts).
- A search of `src/remote`, `src/tools`, `src/integrations`, `src/agents` for setup-script, post-create, port-allocation or env-copy logic returned nothing (grep for `setup.?script|postCreate|port.?alloc|worktree.?setup|copy.?env`).

### Inferences
- A Fleet worktree workspace is a long-lived workspace reused by successive tasks until merged/cleaned, not a fresh worktree per task; "one task = one worktree = one branch" as in Conductor-style tools does not exist. Automating it would extend `FleetHostService.createWorktree` and `createCheckpointWorkspace`, and a per-repo setup hook would attach at the same point.
- Because Fleet denies `.git` to the agent and gives it only Read/Edit/Write, the agent cannot commit, run installs or tests inside the worktree; isolation is strong but the worktree is not a runnable dev environment.
- `compare_agents` worktrees start from committed HEAD only; dirty-state handling is implicit (uncommitted changes are simply not present), with no warning in the code read.

### Gaps
- No quota or count limit was found for `compare_agents` worktrees or dispatch logs beyond the 24 h dispatch-ledger retention; not confirmed whether stale comparison worktrees are ever garbage-collected automatically.
- Whether Fleet's detached worktree is ever given a branch at merge time was not read in `merge.ts`; docs state the result is one new commit fast-forwarded onto the source branch.

## 3. Parallelism: several agents at once, comparison, concurrency limits, orchestrator and subagents

### Takeaway
Parallelism is PARTIAL: LISA can fan out detached CLI agents and race different agent kinds on one task in separate worktrees, but comparison output is a text diff-stat in chat with no UI, and Fleet deliberately runs exactly one task per executing Mac. Scaling out in Fleet means more Macs, not more tasks per Mac.

### Cited Findings
- Fleet rejects a new task with `409 host_busy` whenever any run is active, any session object exists, or a maintenance reservation is held — [src/remote/fleet/host-service.ts:483-489,748](../../src/remote/fleet/host-service.ts). The remote-Mac plan was designed and accepted for "a few machines (three)" under a single owner — [docs/PLAN_REMOTE_MAC_AGENTS_2026-11-08.md](../../docs/PLAN_REMOTE_MAC_AGENTS_2026-11-08.md).
- `compare_agents`: at least two **distinct** agent kinds (deduplicated with `Set`) from claude/codex/opencode/aider; actions `start`, `status` (live hub state + changed-file count), `collect` (`git diff HEAD --stat` plus untracked files per worktree), `cleanup`, `list`; the user then inspects one worktree with `review_diff` — [src/tools/compare_agents.ts:96-211](../../src/tools/compare_agents.ts).
- `dispatch_agent` spawns detached processes that outlive LISA; several can run at once in different directories; output is captured to a log, exit status recorded, ledger retained 24 h; `dispatch_status` reads status + tail, `signal_agent` lists/cancels only agents LISA dispatched — [src/tools/dispatch_agent.ts:243-422](../../src/tools/dispatch_agent.ts), [src/integrations/dispatch-ledger.ts:56](../../src/integrations/dispatch-ledger.ts), [src/tools/signal_agent.ts:80-86](../../src/tools/signal_agent.ts).
- Capability routing: `agent:"auto"` / `recommendOnly:true` rank backends by task keywords, filtered to installed CLIs and penalising busy agents — [src/tools/dispatch_agent.ts:478-500](../../src/tools/dispatch_agent.ts), [src/orchestrator/capabilities.ts](../../src/orchestrator/capabilities.ts).
- Subagents: the `task` tool runs `runSubagent` (LISA's own loop, 32 iterations max, low effort by default, optional token and USD caps); it is marked not concurrency-safe, and parallel tool execution is only enabled when no approval gate and no cost cap are active — [src/subagent.ts:64-107](../../src/subagent.ts), [src/tools/task.ts:21-40](../../src/tools/task.ts), [src/agent.ts:138-157,660-662](../../src/agent.ts).
- Orchestrator modules: `capabilities.ts` (routing), `journal.ts` (in-memory capped ring of state transitions for the current server uptime), `recap.ts` (cross-agent "while you were away" digest), `evidence.ts` (completion-evidence gate requiring test pass + screenshot + PR URL, and a PR-patrol summary) — [src/orchestrator/journal.ts:1-17](../../src/orchestrator/journal.ts), [src/orchestrator/evidence.ts:1-13](../../src/orchestrator/evidence.ts).
- `evidence.ts` has no importer outside its own tests (grep for `verifyCompletionEvidence|buildPrPatrolSummary|PR_PATROL_PRESET` and `orchestrator/evidence` across `src`), so the completion-evidence gate is library code that no product path calls.
- Advisor detectors over the roster: pending permission, stuck session, same-repo conflict, cost spike, ready/finished work, idle capacity — [src/advisor/detectors.ts:36-224](../../src/advisor/detectors.ts).

### Inferences
- "Run the same prompt N times with one agent and pick the best" is not possible with `compare_agents` because agent kinds are deduplicated and the worktree path is keyed by agent name.
- No global concurrency cap was found for dispatched agents or managed agents; the machine-level limit is whatever the user's hardware tolerates. A scheduler with a configurable cap would sit naturally next to `cwd-lock.ts` and the dispatch ledger.
- The natural place for a side-by-side comparison UI is the Control view fed by `comparisons.json`; for multi-task Fleet, the `hostBusy()` gate and the single-slot recovery logic in `host-service.ts` are the constraint to relax.

### Gaps
- Whether a limit on simultaneous managed agents exists was not confirmed (`ManagedRegistry.start` showed none in the portion read).
- No evidence of automatic result judging, test-based winner selection, or merge of a comparison winner.

## 4. Terminal / PTY: embedded terminal, persistence, built vs planned

### Takeaway
There is no embedded interactive terminal in the web or Mac UI. The PTY feature is an explicitly experimental, flagged spike that gives line-oriented input, a 4,000-character ANSI-stripped output tail and an SSE stream, with status guessed from output quiescence.

### Cited Findings
- No terminal emulator dependency: runtime dependencies include `ws`; `node-pty` is an optional dependency; the only `xterm` reference in `src` is the PTY `TERM` name `xterm-256color` — [package.json:80-111](../../package.json), [src/agents/pty.ts:385](../../src/agents/pty.ts).
- PTY status is "EXPERIMENTAL. Off by default"; enabled with `LISA_PTY_AGENTS=1`; supports `claude` and `codex` only — [docs/PTY_AGENTS.md](../../docs/PTY_AGENTS.md).
- Built: spawn fresh PTY agent, send one line of text, cancel, one-shot output tail, SSE stream (snapshot then chunks then end), adopt an idle Claude session via `--resume`, `lisa agents pty` terminal client, GUI row controls (type-into-CLI box, "View output" modal, cancel, adopt), iOS `PTYStreamView` — [docs/PTY_AGENTS.md](../../docs/PTY_AGENTS.md), [src/web/server.ts:4784-5020](../../src/web/server.ts), [packaging/ios-companion/Sources/PTYStreamView.swift](../../packaging/ios-companion/Sources/PTYStreamView.swift).
- Stated limits: input is line-oriented, "not a raw keystroke passthrough … Raw attach is future work"; cannot attach to a CLI the user already has open; state is inferred from quiescence (`IDLE_MS = 4000`), tail ring is `RING_MAX = 4000` chars — [docs/PTY_AGENTS.md](../../docs/PTY_AGENTS.md), [src/agents/pty.ts:179-180](../../src/agents/pty.ts).
- Planned/not built: Codex resume-adopt (blocked on a liveness signal), raw TUI attach, control of live external sessions (would need Claude Code's undocumented peer protocol, "not attempted") — [docs/PTY_AGENTS.md](../../docs/PTY_AGENTS.md).
- Remote policy: a paired remote device may control LISA-owned managed/PTY agents by default (`remoteControl: true`) but may not adopt external sessions unless the Mac owner opts in (`remoteAdoptExternal: false`) — [src/control/policy.ts:1-30](../../src/control/policy.ts).

### Inferences
- PTY agents live in an in-process registry (`ptyRegistry`), so a backend restart loses the handle to a running CLI; continuity for Claude comes only from resume-adopting the transcript afterwards. Persistent, re-attachable terminal sessions (tmux-like) do not exist.
- An embedded terminal (xterm.js over the existing `/api/agents/pty/<id>/stream` plus a raw-input endpoint) would extend `src/agents/pty.ts` and the Control detail inspector in `src/web/assets/client/main.js`.

### Gaps
- Whether the Mac app adds any native terminal surface beyond the web view was not found (no such Swift file in `packaging/mac-client/Sources/Lisa`).
- PTY registry persistence across restart was inferred from the in-memory registry, not traced end to end.

## 5. Timeline and status: event log, reconnect catch-up, status detection, notifications

### Takeaway
A durable per-task event log with cursor-based reconnect exists and is well specified, but only for Fleet tasks. Local observed/dispatched/managed agents get a live roster with structural status, an in-memory journal for recaps, push/Live Activity/island attention signals, and no durable per-task timeline.

### Cited Findings
- Fleet timeline: SQLite ledger on the executing Mac; per-task sequence numbers; state change and its event committed in one transaction; last 500 events kept per task, pages of 100; `GET /api/agent-host/v1/runs/{id}/events?after=<seq>&limit=<n>` returns snapshot + events; expired history is reported as a gap; a cursor ahead of the ledger forces a re-read — [src/remote/fleet/host-service.ts:81-107,400-401,581](../../src/remote/fleet/host-service.ts), [docs/PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md](../../docs/PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md).
- Fleet event types: `turn_started, approval_requested, approval_decided, approval_resolved, tool_blocked, turn_completed, turn_failed, cancel_requested, run_ended, outcome_unknown, owner_released, orphan_released, history_started, checkpoints_cleared, handoff_started, file_restored, continuation_started, worktree_merged` — [src/remote/fleet/host-service.ts:81-100](../../src/remote/fleet/host-service.ts).
- Events store summaries only: first 500 chars of the instruction, last 4,000 chars of each turn result — [src/remote/fleet/host-service.ts:103-107](../../src/remote/fleet/host-service.ts).
- Fleet clients poll (web every 4 s; Pocket every 4 s in foreground), there is no push stream for Fleet — [src/web/assets/fleet/fleet.js:1023-1049](../../src/web/assets/fleet/fleet.js), [docs/PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md](../../docs/PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md).
- Fleet recovery: idempotent operation IDs return the original receipt; after a backend restart an active task is marked `outcome_unknown` and is never resumed; the owner must verify the old process stopped before "Continue from saved context" starts a new task — [docs/FLEET.md](../../docs/FLEET.md).
- Local roster: hub merges observers and emits updates; Control shows counts for active / needs-attention / total and sorts error → waiting → working; per-session detail has structural steps; message transcript of an observed session is served loopback-only — [src/web/assets/client/main.js:6794-6820](../../src/web/assets/client/main.js), [src/web/server.ts:5047-5090](../../src/web/server.ts), [src/integrations/types.ts:104-140](../../src/integrations/types.ts).
- "Waiting for approval" detection for external sessions is explicit for Claude Code and, in code, Gemini CLI (`pendingPermission`); Codex, OpenCode, Aider and Cursor sessions only show generic `waiting`; PTY state is quiescence-based; managed agents report exact pending approvals with an approval id — [docs/OBSERVER_FIDELITY.md](../../docs/OBSERVER_FIDELITY.md), [src/integrations/gemini-cli/observer.ts:256-273](../../src/integrations/gemini-cli/observer.ts), [src/agents/managed.ts:30-46](../../src/agents/managed.ts).
- Journal is "in-memory + capped", covering only the current server uptime — [src/orchestrator/journal.ts:13-17](../../src/orchestrator/journal.ts).
- Push notifications for agent sessions: done / error / needs-permission events from hub updates, with per-category prefs and deep links; transports are `ntfy` (works without Apple infrastructure) and APNs (inert until Apple push key env vars are set); payloads are metadata only — [src/web/push.ts:1-60,203-253](../../src/web/push.ts), [src/web/server.ts:1516](../../src/web/server.ts).
- Mac: island pill with aggregate state ("loudest signal wins": error > waiting > working), native notification wrapper for "Claude is waiting", menu-bar status — [src/web/agent-roster.ts:50-66](../../src/web/agent-roster.ts), [packaging/mac-client/Sources/Lisa/Island/Notifier.swift](../../packaging/mac-client/Sources/Lisa/Island/Notifier.swift), [docs/GUIDE.md:206-212](../../docs/GUIDE.md).
- iOS: Live Activity for a pinned agent (remote refresh needs an Apple push key), an agent-count widget — [packaging/ios-companion/Sources/LiveActivityController.swift](../../packaging/ios-companion/Sources/LiveActivityController.swift), [packaging/ios-companion/Widgets](../../packaging/ios-companion/Widgets).

### Inferences
- Fleet tasks are invisible to the hub-driven push/island pipeline: Fleet launches Claude with a scratch config dir and no session persistence, so the Claude Code observer cannot see it, and no push producer exists under `src/remote/fleet`. Attention for Fleet approvals therefore depends on an open Fleet page or a foregrounded Pocket.
- Unifying the two worlds (a durable timeline for local dispatched/managed agents, and push for Fleet events) would extend the Fleet `record()` event path and `PushBridge` in `src/web/push.ts`.

### Gaps
- The T3 workflow plan mentions Pocket "opening an already-handled approval notification"; no code that sends a Fleet-specific notification was found, so Fleet push is marked not confirmed rather than absent.
- Whether the one-hour Fleet timer at [host-service.ts:911](../../src/remote/fleet/host-service.ts) applies per turn or per run was not traced.

## 6. Review and source control: checkpoints, diffs, comments, restore, merge, commit/push/PR, CI

### Takeaway
Fleet has a careful review loop (per-turn checkpoints, bounded file diffs, signed single-file restore, preview-then-confirm merge as one local commit), but only inside checkpointed worktree workspaces and with no inline commenting, no push and no PR step. Everything GitHub-related is a chat tool over the `gh` CLI or a read-only connector.

### Cited Findings
- Checkpoints: start/end snapshot per turn via a temporary index into a private bare Git store at `$LISA_HOME/fleet/checkpoints/<runId>`; user index/branch untouched; ignored untracked files excluded; submodules/special files degrade to "unavailable"; diffs cannot be attributed to the agent and are labelled so — [src/remote/fleet/checkpoints.ts:108-123](../../src/remote/fleet/checkpoints.ts), [docs/FLEET.md](../../docs/FLEET.md), [docs/PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md](../../docs/PLAN_T3_CODE_AGENT_WORKFLOWS_2026-11-11.md).
- Ordinary (non-worktree) workspaces run tasks without checkpoints — [docs/FLEET.md](../../docs/FLEET.md).
- Diff API: `GET /runs/{id}/changes`, `/changes/{turn}`, `/changes/{turn}/{file}` — [src/remote/fleet/types.ts:51-70](../../src/remote/fleet/types.ts), [contracts/lisa-api-v1.openapi.json](../../contracts/lisa-api-v1.openapi.json).
- Single-file restore: after the task ends, signed preview bound to turn/file/current bytes/inode/permissions, explicit confirm; restores to the selected turn's start; never through symlinks/hardlinks; Git index unchanged — [docs/FLEET.md](../../docs/FLEET.md), [src/remote/fleet/restore.ts](../../src/remote/fleet/restore.ts).
- Merge: after the task ends, "Preview merge into source branch" → full file list and diff → confirm one new commit; requires control grants on both worktree and source workspace, a clean source on its original branch/commit; hooks, filters and signing disabled; merges all differences since worktree creation, not only agent edits — [docs/FLEET.md](../../docs/FLEET.md), [src/remote/fleet/merge.ts](../../src/remote/fleet/merge.ts).
- Feedback channel to the agent is free text only: append a follow-up turn when the task is `waiting`, or add "verification notes" to a handoff packet — [src/remote/fleet/host-service.ts:700-702](../../src/remote/fleet/host-service.ts), [docs/FLEET.md](../../docs/FLEET.md).
- `review_diff` tool: read-only `git diff` (uncommitted vs HEAD, working, staged, any ref/range) or `gh pr diff <n>`, capped at 600 lines by default (max 4,000) — [src/tools/review_diff.ts:61-129](../../src/tools/review_diff.ts).
- `github` tool (via `gh`): `issue_list, issue_view, issue_create, issue_comment, pr_view, pr_create, pr_comment, pr_merge, run_list, run_view, release_list`; write actions go through the approval layer — [src/tools/github.ts:1-40](../../src/tools/github.ts).
- CI/PR status: `pr_status` lists open PRs with CI ✓/✗/⏳ and review decision; the `github-pr` observer turns the user's open PRs into roster sessions (opt-in, polls `gh`); `run_checks` runs the repo's own typecheck/lint/test/build scripts — [src/tools/pr_status.ts:68-72](../../src/tools/pr_status.ts), [src/integrations/github-pr/observer.ts:1-22](../../src/integrations/github-pr/observer.ts), [src/tools/run_checks.ts:66-70](../../src/tools/run_checks.ts).
- GitHub connector is a pinned read grant: repository, commits, issues, pulls, runs, releases — [src/connectors/github-driver.ts:24-32](../../src/connectors/github-driver.ts).
- Fleet agents cannot run tests: Claude is limited to Read/Edit/Write; "Neither Codex mode runs project commands or tests" — [src/remote/fleet/claude.ts:11](../../src/remote/fleet/claude.ts), [docs/FLEET.md](../../docs/FLEET.md).
- A grep for inline/line/review comment handling in `src` found nothing relevant (matches were unrelated code comments).

### Inferences
- Inline diff comments, "send review to agent", and a commit → push → PR → CI panel are all missing as product surfaces. The data needed for the first is already present (per-turn file IDs and bounded diffs in `checkpoints.ts`; follow-up turn endpoint `/messages`), so comments could be serialised into an appended turn. PR creation would extend the merge preview in `merge.ts` or reuse `src/tools/github.ts` argv builders.
- For non-Fleet agents, review is conversational: Lisa calls `repo_digest` → `review_diff` → `run_checks` in chat; there is no diff viewer in the local Control tab.

### Gaps
- `merge.ts` and `restore.ts` were not read line by line; their behaviour is taken from FLEET.md and the execution record.
- No evidence of rebase/conflict-resolution tooling; docs say Fleet refuses when the source moved.

## 7. Issue trackers: GitHub Issues, Linear, Jira

### Takeaway
Issue-tracker access is read-only context for chat, not a task source. No flow starts a coding task from an issue, links a task to an issue, or writes status back.

### Cited Findings
- Linear connector exposes four read tools through Linear's MCP: `get_user, list_teams, get_team, list_issues` — [src/connectors/linear-driver.ts:44](../../src/connectors/linear-driver.ts).
- Jira is a workspace-catalog connector with scope `read:jira-work` and a "review open issues in my selected Jira projects" prompt; write verbs are filtered out — [src/connectors/workspace/catalog.ts:75-85,167-178](../../src/connectors/workspace/catalog.ts).
- README: 22 read-only source connectors; "not yet implemented: cross-device memory sync and general write connectors" — [README.zh-CN.md:66,99-102](../../README.zh-CN.md).
- GitHub Issues can be read with the connector and read or written with the `gh`-backed `github` tool (`issue_create`, `issue_comment`) under approval — [src/tools/github.ts:13-24](../../src/tools/github.ts).
- T3 Code connector reads project lists and thread-list metadata only for selected projects; no thread bodies or writes — [docs/EXECUTION_FLEET_COMPLETE_RELEASE_2026-11-14.md](../../docs/EXECUTION_FLEET_COMPLETE_RELEASE_2026-11-14.md), [src/connectors/t3-driver.ts](../../src/connectors/t3-driver.ts).
- Connectors are managed only on the Mac host; unavailable to Cloud and remote devices — [src/web/client-capabilities.ts:84-97](../../src/web/client-capabilities.ts).

### Inferences
- In an attended local chat Lisa could chain "read issue → `dispatch_agent`" with the user approving the launch, but nothing persists the issue↔task link, and Fleet has no issue field.
- An "issue → task" feature would combine the connector resource pickers (`src/connectors/service.ts`) with Fleet's run-start payload or the dispatch tool.

### Gaps
- Linear and Jira drivers were only skimmed at the top; exact fields returned for issues were not inventoried.

## 8. Access surfaces: web, Mac app, CLI, Pocket iOS, Cloud, remote pairing, other platforms

### Takeaway
Agent control is a Mac-hosted capability reachable from the local web workspace, the Mac app, a thin CLI, and the iOS Pocket app over LAN or an encrypted relay. LISA Cloud explicitly excludes all host agent features, and there is no Windows, Linux-desktop or Android control surface and no SSH-host mode.

### Cited Findings
- Web workspace (`lisa serve --web`, 127.0.0.1:5757 by default): Control view has a "This Mac" tab (roster, session inspector, Delegate button, Codex observation toggle, policy display) and a "Remote Macs" tab that embeds `/fleet` in an iframe — [src/web/assets/client/main.js:6746-6792](../../src/web/assets/client/main.js), [docs/FLEET.md](../../docs/FLEET.md).
- Mac app (Lisa.app): bundles Node and backend, hosts the web workspace, menu-bar item with agent status, notch-aware island, Remote Devices window, Cloud workspace, Room window, global screenshot hotkey — [README.zh-CN.md:27](../../README.zh-CN.md), [packaging/mac-client/Sources/Lisa](../../packaging/mac-client/Sources/Lisa).
- CLI subcommands relevant here: `lisa agents` (roster snapshot), `lisa agents pty <claude|codex> "<task>"` and `lisa agents pty --resume <id>`, `lisa model list|use plan://<id>`, `lisa tasks list|show|run|enable|disable|rm`, `lisa approvals` / `lisa warden`, `lisa pair`, `lisa mcp serve`, `lisa recipes`, `lisa monitor`, `lisa heartbeat`, `lisa serve --web|--channels` — [src/cli.ts:296-742](../../src/cli.ts), [src/cli/agents.ts](../../src/cli/agents.ts), [src/cli/tasks.ts:1-58](../../src/cli/tasks.ts).
- There is no `lisa fleet` subcommand; `fleet` does not appear in `src/cli` (grep).
- Pocket (iOS/iPadOS 17+, v1.4 on the US App Store): roster and session steps, start/send/cancel/approve managed agents, start/send/cancel/stream PTY agents, adopt idle Claude sessions (if the Mac allows remote adoption), dispatch ledger with log tail, Fleet shared tasks, Tasks view, Warden approvals — [packaging/ios-companion/Sources/LisaClient.swift:137-146,588-722](../../packaging/ios-companion/Sources/LisaClient.swift), [docs/GUIDE.md:212](../../docs/GUIDE.md).
- Pocket + Fleet: only tasks the executing Mac's owner shares with that securely paired phone; default is read-only summaries and approval outcomes (no diffs, no tool input); a separate per-task grant enables Allow/Deny with full tool input up to 32 KiB; up to 32 saved Macs; data held in memory only — [docs/FLEET.md](../../docs/FLEET.md), [src/remote/fleet/types.ts:21-30](../../src/remote/fleet/types.ts).
- Multi-Mac switching and Fleet approvals in Pocket are in the "complete-extension" build, which was in internal TestFlight while public 1.4 predates it — [README.zh-CN.md:98](../../README.zh-CN.md), [docs/RELEASE_v0.32.0.md](../../docs/RELEASE_v0.32.0.md).
- Remote connectivity: same LISA account, per-device pairing with code comparison (v2), authenticated LAN preferred, encrypted cloud relay fallback (X25519 + HKDF + AES-256-GCM; relay sees routing metadata only); Mac must be awake; "There is no offline task queue" — [docs/REMOTE_CONNECTIONS.md](../../docs/REMOTE_CONNECTIONS.md).
- LISA Cloud: separate instance, no sync with the Mac; "does not expose your Mac's shell, mail, coding agents or host-level push services"; Mac-only capabilities disabled in cloud edition are `pty`, `dispatch-local`, `sense`, `agent-control`; Fleet routes return 403 in cloud; cloud tool allow-list contains only soul/memory/KB/web tools — [README.md:32](../../README.md), [src/edition.ts:38-44](../../src/edition.ts), [src/web/server.ts:3040-3048](../../src/web/server.ts), [src/tools/registry.ts:334-366](../../src/tools/registry.ts).
- Platform constraints: Fleet's Claude adapter returns `mac_sandbox_required` unless `darwin` with `/usr/bin/sandbox-exec`; requires a native Claude Code binary — [src/remote/fleet/claude.ts:73-101](../../src/remote/fleet/claude.ts). CLI/self-hosted web needs Node 22.19+; Linux gets bubblewrap sandboxing and a printed systemd unit — [docs/GUIDE.md:210,539-551](../../docs/GUIDE.md).
- Doc/code disagreement: README says Fleet starts Claude Code "on this Mac or a paired one", but the owner API removes the local host from the selectable host list and the Fleet empty state asks the user to sign in on another Mac — [README.md:65](../../README.md) vs [src/remote/fleet/api.ts:83-88](../../src/remote/fleet/api.ts), [src/web/assets/fleet/fleet.js:290](../../src/web/assets/fleet/fleet.js).

### Inferences
- On a single Mac, a user gets the weaker local paths (dispatch, managed, flagged PTY) and cannot use Fleet's timeline/checkpoint/merge machinery against the same machine without running a second LISA instance. Allowing the local host as a Fleet target is the smallest change that would give single-machine users the full review loop.
- The controller side of Fleet exists only in the web workspace (and thus the Mac app); Pocket is a viewer/approver, not a task launcher for Fleet.

### Gaps
- Windows: a few `win32` branches exist (plan binary lookup, URL opening) but no statement of support was found; not confirmed.
- Android: no client found. SSH-host execution: none found; the remote-Mac plan treats SSH and VS Code tunnels as out-of-band setup aids.
- Relay capacity figures (10 hosts, 80 sockets per account, 64 client channels per host) come from the plan doc citing `deploy/relay-worker`; not verified in code.

## 9. Programmatic control: MCP server, HTTP API, scripts driving Fleet

### Takeaway
The Portable MCP server exposes LISA's personal context (persona, memory, KB, task list, draft-only task creation) and nothing about agents. HTTP endpoints for managed, PTY and dispatch state are scriptable on loopback or with a device token, while Fleet's host API is reachable only by a cryptographically paired controller, with no CLI or documented automation path.

### Cited Findings
- `lisa mcp serve`: stdio by default, or loopback-only Streamable HTTP with a mandatory ≥16-char bearer token; tools `lisa_persona`, `lisa_memory_search`, `lisa_kb_search`, `lisa_kb_read`, `lisa_task_list`, `lisa_task_create` (needs `tasks:write`, always creates a disabled draft); every call audited — [src/mcp/server.ts:4-19,89-148](../../src/mcp/server.ts), [src/cli/mcp-serve.ts:13-17](../../src/cli/mcp-serve.ts), [docs/RELEASE_v0.34.0.md](../../docs/RELEASE_v0.34.0.md).
- Agent HTTP endpoints behind the standard loopback-or-token gate: `GET /api/agents/sessions`, `/api/agents/steps`, `/api/agents/recap`; `POST /api/agents/managed/start` and `/api/agents/managed/<id>/{send,cancel,approve}`; `/api/agents/pty/{status,start}` and `/api/agents/pty/<id>/{send,cancel,output,stream}`; `GET /api/dispatch/list`, `/api/dispatch/status` — [src/web/server.ts:4649-5124](../../src/web/server.ts).
- Fleet host API `/api/agent-host/v1/*` (capabilities, runs, events, changes, messages, decisions, cancel, handoff, restore, continue, merge) is served only to a request authenticated as a Fleet peer or viewer over the remote link; a plain loopback caller gets 403 — [src/web/server.ts:3028-3048,3086-3098](../../src/web/server.ts), [src/remote/fleet/types.ts:51-70](../../src/remote/fleet/types.ts).
- The controlling Mac's local-owner API includes `POST /api/fleet/request { hostId, scope, method, path, payload }`, which forwards an encrypted call to a paired host; it is used by the Fleet page and is not in the OpenAPI contract list read (the contract lists `/api/fleet/{checkpoints/clear, ledger/*, local, maintenance/release, shares, storage, worktrees}`) — [src/remote/fleet/api.ts:163-180](../../src/remote/fleet/api.ts), [contracts/lisa-api-v1.openapi.json](../../contracts/lisa-api-v1.openapi.json).
- No LISA chat tool references Fleet (grep of `src/tools`, `src/tasks`, `src/mcp`, `src/cli`), so Lisa herself cannot start or steer a Fleet task; her tools are `dispatch_agent`, `run_on_plan`, `compare_agents`, `scheduled_dispatch`, `signal_agent`, `dispatch_status`, `list_agents`, `inspect_agent`, `agent_recap`, `advise_now` — [src/tools/registry.ts:11-15,170-182](../../src/tools/registry.ts).
- LISA is also an MCP client (`~/.lisa/mcp.json`, `mcp` tool) and has an A2A consumer for remote TakoAPI agents — [docs/GUIDE.md:619](../../docs/GUIDE.md), [src/integrations/takoapi](../../src/integrations/takoapi).

### Inferences
- An external agent (for example Claude Code using LISA's MCP server) can read memory/KB and file a disabled draft task, but cannot create a coding-agent task, read a task timeline, or answer an approval. Adding `lisa_agents_list`, `lisa_fleet_run_*` style tools under new scopes would extend `TOOL_CATALOG` in `src/mcp/server.ts`.
- A local script could in principle drive a remote Fleet host through loopback `POST /api/fleet/request`, since that route only requires the loopback owner and a same-origin check; this is an undocumented internal route, not a supported API.

### Gaps
- Whether `/api/fleet/request` is intentionally omitted from the OpenAPI contract or filtered by my path listing was not checked further.
- No webhook/event-subscription API for task state was found; not exhaustively searched.

## 10. Team / multiplayer

### Takeaway
ABSENT. Every agent-control surface is single-owner: sharing means showing one of your own Fleet tasks to your own paired phone.

### Cited Findings
- Fleet pairing requires "the same LISA account" on both Macs; grants are per device and per exact workspace — [docs/FLEET.md](../../docs/FLEET.md).
- The remote-Mac design targets "a single owner's small number of machines" — [docs/PLAN_REMOTE_MAC_AGENTS_2026-11-08.md](../../docs/PLAN_REMOTE_MAC_AGENTS_2026-11-08.md).
- Task sharing API is `POST /api/fleet/shares { deviceId, runId, enabled, approve }` for a securely paired Pocket only — [src/remote/fleet/api.ts:107-114](../../src/remote/fleet/api.ts).
- A grep of `src` for multiplayer/teammate/collaborator/invite terms matched only connector catalogs, Slack/Google drivers and Warden classifiers, not any sharing feature.
- Fleet grant model has two flags only: workspace list and `control` boolean (observe-only vs control) — [src/remote/fleet/types.ts:7-14](../../src/remote/fleet/types.ts).

### Inferences
- The device-grant model (workspace scope + control flag + per-task viewer share with optional approval authority) is already a small role system; extending it from "my devices" to "another person's account" would touch `src/remote/host.ts` pairing and the relay's per-account namespace, which currently forbids cross-account routing.

### Gaps
- No comment/annotation feature on tasks was found; not exhaustively searched in the iOS sources.

## 11. Approvals and safety: Warden, Fleet approvals, sandboxing, signed approvals

### Takeaway
This is LISA's strongest area relative to the product class: Fleet tasks are sandboxed and every file operation needs a fresh, expiring, exact-request approval; Warden gates LISA's own tool calls with taint tracking, grants, audit and optional Ed25519-signed approvals. The weak spot is headless dispatch, which runs a vendor CLI unsandboxed under that CLI's own permission settings.

### Cited Findings
- Fleet Claude: tools restricted to Read/Edit/Write, all set to `ask`; approvals arrive over the CLI's stdio permission-prompt channel; each approval has an ID and a five-minute expiry; path checks refuse dot paths, traversal, symlinks, hardlinks — [src/remote/fleet/claude.ts:11,41-66,161-182,278-288](../../src/remote/fleet/claude.ts).
- Fleet Codex: runs in an empty scratch dir with `--sandbox read-only`, shell/image/web disabled, no user config; workspace mode reaches the project only via host-mediated `fleet_list/read/edit/write` tools, each consuming a fresh approval — [src/remote/fleet/codex.ts:11-55](../../src/remote/fleet/codex.ts), [src/remote/fleet/workspace-tools.ts:1-25](../../src/remote/fleet/workspace-tools.ts).
- Approval outcomes are recorded as `allowed | denied | expired | withdrawn | invalid`; stale or already-answered decisions return `409 stale_approval` — [src/remote/fleet/claude.ts:19-20](../../src/remote/fleet/claude.ts), [src/remote/fleet/host-service.ts:770-790](../../src/remote/fleet/host-service.ts).
- Remote control can be switched off per Mac (`remoteControl`); turning it off stops remote runs — [src/control/policy.ts](../../src/control/policy.ts), [src/web/server.ts:4570](../../src/web/server.ts).
- Managed agents: `ask-mutating` policy; an allow must name the approval ID the user saw — [src/agents/managed.ts:62-66](../../src/agents/managed.ts), [src/web/server.ts:4736-4768](../../src/web/server.ts).
- Warden: policy/classification/grants/audit/taint modules; approval inbox; HTTP `/api/approvals*`, `/api/warden/{rules,grants,audit,provenance}`; CLI `lisa approvals`, `lisa warden`; default smart approval in local web chat — [src/warden/index.ts](../../src/warden/index.ts), [docs/DESIGN_WARDEN.md:160-180](../../docs/DESIGN_WARDEN.md), [README.zh-CN.md:77-85](../../README.zh-CN.md).
- Signed approvals: server-side Ed25519 challenge-bound verification exists (`LISA_WARDEN_REQUIRE_SIGNED_APPROVALS=1`); hardware Keychain/Face ID enrolment in the native clients is not yet switched on by default — [src/warden/signed-approval.ts:1-17](../../src/warden/signed-approval.ts), [docs/DESIGN_WARDEN.md:169](../../docs/DESIGN_WARDEN.md).
- Warden's stated limits: "managed external coding agents remain separate surfaces"; the CLI REPL leaves the `task` subagent ungated; a paired device token cannot approve Warden items — [docs/DESIGN_WARDEN.md:167-180](../../docs/DESIGN_WARDEN.md).
- Sandbox modes for LISA's own shell/file tools: `read-only`, `workspace-write`, `danger-full-access` (default), enforced by Seatbelt on macOS and bubblewrap on Linux, refusing rather than running unconfined when unavailable — [docs/GUIDE.md:539-551](../../docs/GUIDE.md), [src/sandbox/sandbox.ts:100-137](../../src/sandbox/sandbox.ts).
- Headless dispatch passes only the task as one argv element with no sandbox wrapper and no permission flags (Aider gets `--yes`); launching is itself an approval-gated mutating tool and is blocked for autonomous runs, IM channels, managed agents and cloud — [src/tools/dispatch_agent.ts:107-137,306-313](../../src/tools/dispatch_agent.ts), [src/approval.ts:31](../../src/approval.ts), [src/tools/registry.ts:170-182,262-314](../../src/tools/registry.ts).

### Inferences
- Fleet's safety is bought with capability: no shell, no tests, no package installs, API key only. Competing workspaces typically let the agent run commands inside the worktree; closing that gap safely would mean adding an approved, sandboxed command tool to the Fleet runner (the Seatbelt profile builder in `src/sandbox/macos.ts` is already reused there).
- Dispatched CLIs inherit whatever auto-approve settings the user configured in the vendor CLI; LISA neither tightens nor reports them.

### Gaps
- `childEnv()` (what environment dispatched agents receive) was not read.
- Warden rule matrix details and task envelopes were not inventoried here.

## 12. Embedded browser / preview / screenshot context

### Takeaway
ABSENT as an agent-facing preview: no in-app browser, no dev-server preview pane, no element picker. What exists is a user-initiated screenshot (optionally with front-window accessibility text) attached to a chat message, and a locked-down artifact preview for Task Engine outputs.

### Cited Findings
- Screenshot capture shells out to macOS `screencapture` (interactive region/window or full screen) and returns a chat attachment; nothing is sent until the user sends the message — [src/vision/capture.ts:1-35](../../src/vision/capture.ts).
- Optional window context (`⌃⌥⇧S`): bounded front-window title, accessibility text and screen coordinates, shown in the attachment preview and excluded unless the user ticks it; local-owner only; secure fields skipped — [docs/GUIDE.md:835-839](../../docs/GUIDE.md), [docs/EXECUTION_FLEET_COMPLETE_RELEASE_2026-11-14.md](../../docs/EXECUTION_FLEET_COMPLETE_RELEASE_2026-11-14.md).
- `/api/vision/capture` is loopback-restricted — [src/web/server.ts:3886-3892](../../src/web/server.ts).
- Task artifact preview: files must resolve inside `<lisaHome>/task-workspaces/<taskId>/`, 2 MiB cap, `nosniff`, sandbox CSP, HTML/SVG forced to download — [src/tasks/artifacts.ts:1-22](../../src/tasks/artifacts.ts), [docs/RELEASE_v0.34.0.md](../../docs/RELEASE_v0.34.0.md).
- The only iframes in the web client are the Room view and the embedded Fleet page — [src/web/assets/client/main.js:1593,6760](../../src/web/assets/client/main.js).
- No browser-automation dependency or tool (grep for playwright/puppeteer/devtools in non-test `src` returned nothing).

### Inferences
- Screenshot context reaches Lisa's chat, not a coding agent: a Fleet turn accepts text only (16,000 chars), and dispatch takes a text task. Routing a captured image or window text into an appended Fleet turn or a dispatch prompt is a plumbing change in `host-service.ts` `messages` handling and the composer attachment flow.
- A preview pane for a worktree's dev server would be new surface area; the closest reusable piece is the sandboxed artifact route.

### Gaps
- Whether Fleet adapters could pass images to Claude was not examined; Codex packet mode explicitly disables image viewing.

## 13. Subscriptions and cost: coding plans, usage/quota, per-task cost

### Takeaway
Using a vendor subscription is IMPLEMENTED by conducting the vendor's own CLI (dispatch, `run_on_plan`, PTY), with honest consumption display for Claude only. Fleet cannot use a subscription at all, and there is no per-task cost figure or rate-limit/quota indicator for any coding agent.

### Cited Findings
- Coding plans: detection of Claude Code / Codex / Copilot CLIs and login state, `lisa model use plan://<id>`, `run_on_plan` tool, web PLANS picker (`/api/plans`, `/api/plans/select`); LISA deliberately does not extract subscription tokens — [docs/CODING_PLANS.md](../../docs/CODING_PLANS.md), [src/model/plans.ts](../../src/model/plans.ts), [src/tools/run_on_plan.ts:1-19](../../src/tools/run_on_plan.ts).
- Usage: rolling ~5-hour and since-midnight token totals computed from Claude Code's local transcripts; "we do NOT invent a headroom %"; usage is `null` for Codex and Copilot — [src/model/plan-usage.ts:1-27](../../src/model/plan-usage.ts).
- Fleet Claude requires `ANTHROPIC_API_KEY` (`claude_api_key_required`) and runs `--bare` with a scratch config dir; Fleet Codex requires `OPENAI_API_KEY` and forces API login — [src/remote/fleet/claude.ts:101,143-152](../../src/remote/fleet/claude.ts), [src/remote/fleet/codex.ts:27-28,93,128](../../src/remote/fleet/codex.ts).
- Token counts appear per observed/managed session in the roster and inspector (where the observer provides them); the advisor has a cost-spike detector — [src/integrations/types.ts:57](../../src/integrations/types.ts), [src/web/assets/client/main.js:6689](../../src/web/assets/client/main.js), [src/advisor/detectors.ts:148](../../src/advisor/detectors.ts).
- Fleet code contains no token/cost accounting (grep for tokens/cost/usage in the Fleet runner and host service matched only checkpoint storage usage).
- LISA's own runs have micro-USD estimates and per-run USD caps (`costCapMicroUSD`), and README states model selection and estimated budgets are "not a global spending cap" — [src/model/cost.ts:1-10](../../src/model/cost.ts), [src/subagent.ts:19-22](../../src/subagent.ts), [README.zh-CN.md:101](../../README.zh-CN.md).

### Inferences
- The subscription story and the review story are on different rails: plan-billed work runs through dispatch/PTY (no timeline, no checkpoints), while Fleet work is API-key-billed. A subscription-capable Fleet runner would need a non-`--bare` Claude adapter with the user's own config, which conflicts with the current sandbox design that denies `/Users`.
- Per-task cost for dispatched Claude runs could be derived from the same transcript `usage` fields `plan-usage.ts` already parses, keyed by session/cwd.

### Gaps
- No evidence of reading vendor rate-limit headers or reset times; not exhaustively searched.

## 14. Automation: routines, goals, watchers, heartbeat, Tasks UI, artifact preview

### Takeaway
LISA has a real Task Engine (one-off, routine, watcher, goal) with a Tasks UI and artifact preview in 0.34.0, but task runs are deliberately forbidden from launching coding agents. The only unattended coding-agent launcher is the older `scheduled_dispatch` store fired by the heartbeat.

### Cited Findings
- Task kinds `oneoff | routine | watcher | goal`; schedules `at:`, `every:`, `daily:`, `weekdays:`, `weekly:`, `cron:`; watcher triggers web/RSS/mail; goals carry milestones and evidence; tasks created by tools start disabled — [src/tasks/types.ts:20-90,283-296](../../src/tasks/types.ts), [src/tools/watch_create.ts:1-8](../../src/tools/watch_create.ts).
- Unattended runs: tool offering is surface profile ∩ confirmed envelope minus task-management tools and `task`; without an approval path only an allow-list of verified read-only calls passes; `dispatch_agent`, `run_on_plan`, `compare_agents`, `scheduled_dispatch`, `signal_agent`, `dispatch_status`, `list_agents`, `inspect_agent` are on the explicit denied list ("launches an agent", etc.) — [src/tasks/policy.ts:1-25,66-135,210-224](../../src/tasks/policy.ts).
- Self-driven autonomous runs (heartbeat desires, idle/Rêve) are blocked from `bash`, file writes, `task`, all dispatch tools, `github`, `mcp` unless `LISA_AUTONOMOUS_FULL_TOOLS=1` — [src/tools/registry.ts:155-200](../../src/tools/registry.ts).
- `scheduled_dispatch`: persisted entries "launch agent X in repo Y with task Z on schedule S" (`every:Nm|h|d`, `daily:HH:MM`), default cap 30 runs, fired by the heartbeat runner via `launchAgent`; agents limited to claude/codex/opencode/aider — [src/integrations/scheduled-dispatch.ts:1-34,112-165](../../src/integrations/scheduled-dispatch.ts), [src/heartbeat/runner.ts:118-120](../../src/heartbeat/runner.ts).
- Tasks UI (web `#viewTasks`, iOS `TasksView`) with goal milestones/evidence, live refresh, and `GET /api/tasks/{id}/runs/{runId}/artifacts/{artifactId}`; `/api/client-capabilities` tells clients what is available — [docs/RELEASE_v0.34.0.md](../../docs/RELEASE_v0.34.0.md), [src/web/client-capabilities.ts](../../src/web/client-capabilities.ts).
- Hosted (cloud) tasks are off by default and exclude watchers — [src/web/client-capabilities.ts:52-74](../../src/web/client-capabilities.ts).
- Built-in recipes: morning briefing, RSS release watch, weekly PR digest, KB reading distiller; recipes install as disabled drafts — [src/recipes/builtins.ts:11-98](../../src/recipes/builtins.ts), [docs/GUIDE.md:854-864](../../docs/GUIDE.md).
- Heartbeat prompts receive a structural recap of recent agent activity — [src/heartbeat/runner.ts:191-194](../../src/heartbeat/runner.ts).

### Inferences
- Two automation systems coexist: the governed Task Engine (cannot launch agents) and the legacy `scheduled_dispatch` (can, with only a run-count cap). A "routine that opens a Fleet task" or "watcher hit → coding task draft awaiting approval" would bridge them; the Task Engine's `awaiting_approval` state and Warden's task-approval factory are the natural gate.
- A PR-patrol automation is half-built (`evidence.ts` `buildPrPatrolSummary`, "weekly-pr-digest" recipe) but the patrol helper is not wired.

### Gaps
- Whether a Warden-confirmed task envelope can ever include dispatch tools was not traced beyond the denied list; the list comment says it "grants nothing" and both lists are consulted.

## 15. Editor conveniences: file viewer/editor, open-in-IDE, search

### Takeaway
ABSENT as workspace features. LISA shows bounded diffs for Fleet turns and structural steps for observed sessions, but has no file tree, file viewer/editor, open-in-IDE action, or code search UI for agent workspaces.

### Cited Findings
- A grep for `vscode://`, `cursor://`, open-in-editor helpers across `src` and the Mac client sources found nothing.
- `github_link` builds/opens GitHub URLs in the system browser — [src/tools/github_link.ts:173-174](../../src/tools/github_link.ts).
- Fleet displays per-file diffs (64 KiB cap) and, for restore, current vs turn-start contents; binary files show size and SHA-256 — [docs/FLEET.md](../../docs/FLEET.md).
- Search that exists is over LISA's own data: `lisa search` (TF-IDF across past LISA sessions), `memory_search`, `kb_search`; Lisa's `grep`/`read`/`ls` tools operate in chat — [docs/GUIDE.md:258,512-530](../../docs/GUIDE.md).
- The remote-Mac plan positions a VS Code tunnel as the optional editor entry for each machine, set up outside LISA — [docs/PLAN_REMOTE_MAC_AGENTS_2026-11-08.md](../../docs/PLAN_REMOTE_MAC_AGENTS_2026-11-08.md).
- Island "focus session" only broadcasts a `focus_session` event to the web UI; it does not open a terminal or editor — [src/web/server.ts:4095-4118](../../src/web/server.ts).

### Inferences
- "Open this worktree in VS Code/Cursor/Xcode" is a low-cost addition on the local owner surface (a loopback-only route next to `/api/vision/capture`, plus a button in the Fleet local panel and Control inspector).

### Gaps
- The Mac app's Swift sources were listed, not read in full; a native "reveal in Finder" style action was not searched for specifically.

## 16. LISA-specific strengths this product class lacks, and how they could be leveraged

### Takeaway
LISA's differentiators are everything around the agent rather than the agent workspace itself: persistent identity and memory, a governed approval/audit layer, a knowledge base, 22 read-only connectors, IM channels, voice, mobile and ambient surfaces, and unattended tasks. Almost none of these are currently connected to coding-agent runs.

### Cited Findings
- Persistent identity/memory: SOUL, desires, journal and memory stored as files and carried across sessions; Rêve lists each change with its source conversation and a restorable previous version — [README.zh-CN.md:63,73](../../README.zh-CN.md).
- Knowledge base: personal wiki with search/read/link graph/ingest tools, Git-backed history — [docs/GUIDE.md:371-391,525](../../docs/GUIDE.md).
- Connectors: 22 read-only sources (GitHub, Linear, Jira, Slack, Notion, Google, Feishu, Box, Obsidian, T3, …) with per-resource grants — [README.zh-CN.md:66](../../README.zh-CN.md), [src/connectors/catalog.ts](../../src/connectors/catalog.ts).
- Channels: Telegram, Discord, Slack, Feishu, iMessage, webhook adapters; dispatch and file/shell tools are blocked from channels unless a channel opts into `unsafeFullTools` — [docs/GUIDE.md:208,410-432](../../docs/GUIDE.md), [src/tools/registry.ts:249-282](../../src/tools/registry.ts).
- Cross-agent awareness already feeding Lisa: `agent_recap`, `advise_now`, advisor cards with dismiss-to-learn, heartbeat recap injection — [src/tools/agent_recap.ts:26-32](../../src/tools/agent_recap.ts), [src/tools/advise_now.ts:26-31](../../src/tools/advise_now.ts), [src/heartbeat/runner.ts:191-194](../../src/heartbeat/runner.ts).
- Ambient/mobile surfaces: Mac island and menu bar, Room (pixel room reflecting real activity), Pocket with push, Live Activity and widget — [docs/GUIDE.md:206-212](../../docs/GUIDE.md), [src/web/push.ts](../../src/web/push.ts).
- Voice: dictation, speech and transcription modules — [src/voice](../../src/voice).
- Governance: Warden audit/provenance, taint tracking, grants, signed approvals; Fleet's receipts and "outcome unknown" honesty — [docs/DESIGN_WARDEN.md](../../docs/DESIGN_WARDEN.md), [docs/FLEET.md](../../docs/FLEET.md).
- Portable MCP: other agents can query Lisa's persona, memory and KB — [src/mcp/server.ts:89-148](../../src/mcp/server.ts).
- Improve LISA: personal capability lifecycle with digest-bound apply, rollback, and community PR export — [src/web/improve-api.ts:1-10](../../src/web/improve-api.ts).
- Privacy posture of observation: structural metadata only (tool names, file paths, argv[0], counts), never prompts or replies; transcript text is loopback-only — [src/integrations/types.ts:37-43,123-130](../../src/integrations/types.ts).

### Inferences
- Memory and KB as task context: a coding agent launched by LISA receives only the task string. Injecting project conventions, past decisions and prior task outcomes from memory/KB into the prompt (or exposing them to the agent via the Portable MCP server, which Fleet currently disables with `--strict-mcp-config`) is the most distinctive lever.
- Learning loop: per-turn results and review decisions (approved, denied, restored, merged) are already in the Fleet ledger; feeding them into Rêve/memory would let Lisa accumulate "what works in this repo" across agents, something stateless workspaces cannot do.
- Connectors as task sources: read-only GitHub/Linear/Jira issue lists plus the Task Engine's draft-then-enable pattern fit an "issue → reviewed draft task → Fleet run" flow.
- Reach: approvals and status over IM channels and Pocket are a wider remote-control footprint than desktop-only workspaces, but Fleet approvals today reach only the web page and a specially granted Pocket.
- Orchestrating voice: because Lisa is a conversational layer above the agents, "what are my agents doing / hand this to Codex for review" already works in chat through tools; the missing piece is that her tools cannot touch Fleet.

### Gaps
- No measurement exists in the repo of how often these cross-links are used; the inferences above are design observations, not validated behaviours.
- Room and Sense modules were not read in depth for agent-related hooks beyond the guide's description.
