# Orca (stablyai/orca, orca.dev) — feature and design inventory as of 2026-12-11

Reading notes for the report writer:
- Snapshot date is 2026-12-11. Latest desktop release that day: v1.4.305. `onorca.dev` now 307-redirects to `orca.dev`; docs live at `orca.dev/docs`.
- "VERIFIED" below means it comes from a primary source (repo README, docs site, repo files, GitHub releases/issues). "MARKETING" means it appears only on the marketing site/README and I could not find matching docs. "SECONDARY" means third-party; "VENDOR" means a competitor's comparison page.
- All pages were read through a summarizing fetch tool, so config keys, flags and numbers are faithful paraphrases of the source pages, not byte-verified copies. Re-check exact strings before building against them.

## 1. Headline selling points, one-line positioning, target user

### Takeaway
Orca has repositioned in late 2026 from "parallel agents in worktrees" to "bots inside an agent IDE": the README now leads with Orca Bots (Slack/Linear/GitHub-triggered agents running on your own subscription and machines), followed by chat-or-terminal, orchestration, run-anywhere, mobile, review, git, worktrees, design mode, GitHub/Linear, CLI, plugins and splits. It is a free MIT desktop app (Electron) for developers who already run CLI coding agents and review diffs.

### Cited Findings
- README headline is "Bots inside your agent IDE"; sub-pitch: open source, bring your own agents (Claude Code, Codex), machines and tools; ask from Slack or phone; when an agent needs you it is one tab away — [README](https://raw.githubusercontent.com/stablyai/orca/main/README.md)
- README feature order (VERIFIED as the README's own order): (1) Orca Bots, (2) Chat or Terminal, (3) Orchestrate Agents, (4) Run Anywhere, (5) Mobile App, (6) Review AI Output, (7) Git Integration, (8) Parallel Worktrees, (9) Design Mode, (10) GitHub & Linear native, (11) Orca CLI, (12) Plugins, (13) Split Anything — [README](https://raw.githubusercontent.com/stablyai/orca/main/README.md)
- README "also included" list: bot schedules/triggers, Markdown bot memory (`SOUL.md`, `MEMORY.md`), drag-and-drop files into prompts, quick-open across repos and hosts, rich previews (images, PDF, Markdown), mobile emulator (iOS Simulator, Android emulators), voice dictation, usage tracking with account switching, scheduled automations, computer use — [README](https://raw.githubusercontent.com/stablyai/orca/main/README.md)
- Website hero: "Ship 100x with the agent IDE"; subhead: run Claude Code, Codex and other agents in parallel, each in its own worktree, and hand them jobs from Slack, Linear or GitHub — [orca.dev](https://orca.dev/)
- Website section order: Bots/orchestrate agents; Workspaces; "Your dev loop, agentified" (workspaces, orchestration, chat or terminal, remote, browser, terminal, tasks, editor, notes, git); bring your own agent/subscription; phone; agent-first end to end; Orca CLI; Split Anything; Jump Anywhere; Drag Files to Agents; Design Mode; Rich Previews; Mobile Emulator; Dictation; Usage & Accounts; Automations; Computer Use; Plugins — [orca.dev](https://orca.dev/)
- Website comparison table pits Orca against "IDEs and wrappers" on: parallel worktree agents, Slack/Linear/GitHub bots, platform support, open-source license, embedded Chromium with design mode, remote/cloud hosts, coordinator agents, CLI control — [orca.dev](https://orca.dev/)
- GitHub repo description: lets you run a fleet of bots with your own subscription (Claude Code, Grok, Agy, Codex), on desktop, mobile and remote runtime; topics include agent-ide, orchestration, worktrees, swarm, yc-backed — [GitHub repo](https://github.com/stablyai/orca)
- Docs intro describes Orca as the open-source desktop IDE for running Claude Code, Codex, Gemini CLI and other agents; each task gets its own git worktree, agent terminal and browser tab — [Docs: What is Orca](https://orca.dev/docs)
- Stated use cases: race several agents on the same bug and pick the best; review AI diffs before shipping; orchestrate existing subscriptions; run agents remotely (SSH, self-hosted server, cloud VM); bots reachable from Slack/GitHub/Linear — [Docs: What is Orca](https://orca.dev/docs)
- Target user: developers who read diffs and manage commits; explicitly not a no-code tool. Orca is not a model (bring your own subscription), not a git replacement (real git worktrees), not a hosted VPS product — [Docs: What is Orca](https://orca.dev/docs)
- YC profile positioning: an "ADE" for engineers who run 10 to 100 coding agents at once; company is Stably AI (YC W22, San Francisco, team size 25; founders Jinjing Liang and Neil Parker) — [YC](https://www.ycombinator.com/companies/stably-ai-orca)
- `package.json` description: next-gen IDE for parallel agentic development — [package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json)
- Scale signals on 2026-12-11: about 175k stars, 11.3k forks, 30,861 commits, 5k+ open issues and 5k+ open PRs — [GitHub repo](https://github.com/stablyai/orca)
- Original launch was a Show HN on 2026-03-27 titled as an open-source "Conductor + Ghostty" (21 points, 10 comments); the initial feature list was worktrees, notifications with manual unread marking, per-terminal status indicators, GitHub PR status via `gh`, worktree comments, file viewer/search/diff — [HN](https://news.ycombinator.com/item?id=47549197)
- MARKETING: testimonials from seven named people on X; "Used by engineers at" logo row; "Backed by Y Combinator" — [orca.dev](https://orca.dev/)

### Inferences
- The lead message moved from worktrees (March 2026 Show HN) to bots (README, December 2026); parallel worktrees are now item 8 of 13 in the README, which suggests the team treats worktree isolation as table stakes and bots/remote/mobile as the differentiators.
- "Bring your own subscription, machines, and tools" plus "no hosting" is the consistent commercial stance across README, site and docs.

### Gaps
- Star-count history is inconsistent across sources: GitHub shows ~175k (Dec 11), Bitdoze reports 134,875 on Nov 24 ([Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/)), and a search-result summary of star-history claimed ~10.6k in July 2026 (not opened, unverified). Treat growth-rate claims with caution.
- Supported-agent counts disagree: site says 26 named / "27 supported agents" ([orca.dev](https://orca.dev/)), README lists about 40 ([README](https://raw.githubusercontent.com/stablyai/orca/main/README.md)), Bitdoze counted 34 in README and 43 in docs ([Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/)).
- Website FAQ answers and testimonial text were not retrievable; no download/user counts are published.

## 2. Worktree model: creation, naming, base, config, cleanup, uncommitted changes, conflicts, merge back

### Takeaway
Each workspace is a real `git worktree` on its own branch, created in the background from a per-repo base ref (default `origin/main`) or any branch/SHA/remote branch; repo-level `orca.yaml` supplies setup/archive scripts, default tabs, an issue-command template and shared directories, while `.worktreeinclude` copies gitignored files. Orca does not allocate ports per worktree, and merging back happens through hosted PRs rather than a local merge button.

### Cited Findings
**Model and creation**
- Each repo has a base ref (usually `origin/main`); each worktree has a start-from ref, its own branch, files and agent terminals; Orca uses `git worktree` underneath — [Worktrees](https://orca.dev/docs/model/worktrees)
- Create dialog fields: task name, "Branch from" picker, optional GitHub/Linear/Jira/GitLab link. Start-from options: base ref, another local branch, a commit SHA, or an existing remote branch (fetched and checked out) — [Worktrees](https://orca.dev/docs/model/worktrees)
- Submitting closes the dialog; `git fetch` and `git worktree add` run in the background with a sidebar progress row; setup can be cancelled; failures show Retry — [Worktrees](https://orca.dev/docs/model/worktrees)
- Choosing an agent launches it as the first tab; "Blank Terminal" opens a plain shell — [Worktrees](https://orca.dev/docs/model/worktrees)
- If the task name is blank, the worktree is named after a marine creature; a custom prefix is a setting — [First session](https://orca.dev/docs/first-session); [Settings](https://orca.dev/docs/settings)
- Worktrees live in "Orca's managed directory" (path not documented) — [First session](https://orca.dev/docs/first-session)
- Base-branch sync: if the local base has commits missing from its remote, creation may offer Sync, which saves local-only commits to a backup branch and moves the local base to the remote tip; Undo restores only if the tip has not moved. Unsupported for shallow repos and SSH workspaces — [Worktrees](https://orca.dev/docs/model/worktrees)

**Naming**
- Branch is derived from the workspace name or from a linked PR/issue/MR; Linear's suggested branch name is used when available; an explicit branch name is under Advanced; emoji in names become shortcodes in the branch — [Worktrees](https://orca.dev/docs/model/worktrees)
- "Auto-Rename Branch From Work" replaces only Orca-generated names — [Worktrees](https://orca.dev/docs/model/worktrees)
- Parent/child workspaces only nest the sidebar entry; they do not change git history — [Worktrees](https://orca.dev/docs/model/worktrees)

**`orca.yaml` schema (all keys optional)**
- `scripts.setup`, `scripts.archive` (strings), `setupAgentStartupPolicy` (`start-immediately` default, or `wait-for-setup`), `issueCommand` (template), `defaultTabs` (list of `title`/`command`/`color`), `worktree.sharedDirectories` (list), `environmentRecipes` (list, for Cloud VMs), plus `secrets:` declarations — [orca.yaml](https://orca.dev/docs/model/orca-yaml); [Secrets](https://orca.dev/docs/model/secrets-and-environment)
- Orca's own repo `orca.yaml` contains only a `scripts.setup` block (a node setup script plus `pnpm install`) — [repo orca.yaml](https://raw.githubusercontent.com/stablyai/orca/main/orca.yaml)
- Parsing is strict: invalid YAML or any duplicate mapping key rejects the whole file. Limits: file 256 KiB, each string 64 KiB, `defaultTabs` 256 entries, `environmentRecipes` 256, `sharedDirectories` first 100, alias expansion capped at 100 — [orca.yaml](https://orca.dev/docs/model/orca-yaml)
- Which checkout supplies config: setup script, startup policy and `defaultTabs` come from the new worktree's `orca.yaml`; shared-directory rules, `.worktreeinclude`, archive script and issue command come from the primary checkout — [orca.yaml](https://orca.dev/docs/model/orca-yaml)
- Setup runner env vars: `ORCA_ROOT_PATH`, `ORCA_WORKTREE_PATH`, `ORCA_WORKSPACE_NAME`, with `CONDUCTOR_ROOT_PATH` and `GHOSTX_ROOT_PATH` as compatibility aliases — [orca.yaml](https://orca.dev/docs/model/orca-yaml)
- Runner: Bash with `set -e` on macOS/Linux; a `.cmd` runner on Windows that prefixes commands with `call` and stops at the first failing line — [orca.yaml](https://orca.dev/docs/model/orca-yaml)
- Run policy (Settings → Repository): run automatically (default for new repos), ask each time, or skip; CLI `--setup run|skip|inherit`. Command source: `shared-only`, `local-only`, or `run-both` (YAML first, then local) — [orca.yaml](https://orca.dev/docs/model/orca-yaml)
- Trust: shared YAML commands go through an approval flow with saved trust; local overrides are treated as user-authored. Approval can be granted or revoked in Project Settings (v1.4.299) — [orca.yaml](https://orca.dev/docs/model/orca-yaml); [Releases](https://github.com/stablyai/orca/releases)
- `issueCommand` placeholders: `{{artifact_url}}` and legacy `{{issue}}`; a nonempty `.orca/issue-command` file overrides the YAML template — [orca.yaml](https://orca.dev/docs/model/orca-yaml)
- `defaultTabs` commands do not wait for setup; in the desktop composer the first template tab is reserved for the agent — [orca.yaml](https://orca.dev/docs/model/orca-yaml)

**Sharing vs copying ignored files**
- Three mechanisms applied in order: Settings "Worktree Shared Paths" (APFS clone on macOS, else link), `worktree.sharedDirectories` (always a link to the primary checkout; junction then symlink on Windows), `.worktreeinclude` (private copy) — [orca.yaml](https://orca.dev/docs/model/orca-yaml)
- `.worktreeinclude`: one literal repo-relative path per line; globs and negation are skipped; only existing gitignored entries are copied; file max 256 KiB and 1,000 candidates; copy budget per new worktree is 2 GiB and 50,000 filesystem entries — [orca.yaml](https://orca.dev/docs/model/orca-yaml)

**Env, secrets, ports**
- Project Settings → Secrets & environment holds plain `KEY=VALUE` vars (inline, pasted `.env`, or Import .env), injected into terminals, agents, hooks and bots at spawn; secrets are never written to `.env` on disk — [Secrets](https://orca.dev/docs/model/secrets-and-environment)
- Secret sources: local vault (OS keychain / Electron `safeStorage`), AWS Secrets Manager (`aws secretsmanager get-secret-value`), 1Password (`op read`); values are bound per host; lookups cached briefly; 3.5 s spawn timeout; a "Check" button verifies resolution per host — [Secrets](https://orca.dev/docs/model/secrets-and-environment)
- Orca does not assign ports per worktree; Conductor's `CONDUCTOR_PORT` has no equivalent — [Migrate from Conductor](https://orca.dev/docs/migrate-from-conductor)
- `orca ports` lists listening ports tied to a workspace; SSH workspaces get a Ports tab that detects and forwards remote ports — [CLI reference](https://orca.dev/docs/cli/reference); [SSH](https://orca.dev/docs/ssh)

**Deletion, cleanup, uncommitted work**
- Deleting removes the directory and the branch after confirmation; git removal is asynchronous; if removal fails the workspace stays listed with Force Delete offered where applicable — [Worktrees](https://orca.dev/docs/model/worktrees)
- If git refuses to drop a branch with possibly unmerged commits, Orca keeps the branch and shows a "Review N Branches" toast; the branch is deleted only if fully merged — [Worktrees](https://orca.dev/docs/model/worktrees); [Migrate from Conductor](https://orca.dev/docs/migrate-from-conductor)
- Archive hook runs before local removal; a failed archive hook blocks removal unless the caller accepts the failure (v1.4.205) — [orca.yaml](https://orca.dev/docs/model/orca-yaml); [Releases p12](https://github.com/stablyai/orca/releases?page=12)
- Workspace Cleanup (Settings): rule-based automatic removal with preview, off by default, per-project overrides, optional deletion of associated Orca/Claude Code/Codex chats; CLI `orca workspace cleanup preview|run|report` — [Worktrees](https://orca.dev/docs/model/worktrees)
- "Sleep" a workspace (alone or with descendants) stops its agents without deleting it — [Hibernation](https://orca.dev/docs/agents/hibernation)
- External worktrees (made with `git worktree add`, Claude Code, GSD, Conductor) are hidden until shown; Orca does not rerun setup on them — [Worktrees](https://orca.dev/docs/model/worktrees); [Migrate from Conductor](https://orca.dev/docs/migrate-from-conductor)

**Conflicts and merge back**
- Paused merge/rebase/cherry-pick/revert shows the operation with Resolve with AI, Review conflicts (three-way view), Continue, Retry, and Abort (double confirmation) — [Commit & push](https://orca.dev/docs/review/commit-push); [Diff viewer](https://orca.dev/docs/review/diff-viewer)
- Merge back is via hosted PR: auto-merge / "Merge when ready" (merge queue), repo-default merge method, and stack-aware merge for GitHub stacked PRs — [Hosted reviews](https://orca.dev/docs/review/github)

**Multi-repo projects (v1.4.294, Dec 7 2026)**
- A project can group several git repos and plain folders; creating a workspace materializes a Task Folder with one worktree per git member on the same branch, loose files symlinked; agents open at the shared task root — [Multi-repo](https://orca.dev/docs/model/multi-repo-projects); [Changelog](https://orca.dev/changelog)
- Source Control shows all member repos together; a PR rollup badge (for example `2/3 PRs`) aggregates CI across members — [Multi-repo](https://orca.dev/docs/model/multi-repo-projects)
- Folder workspaces (non-git) are first-class; contributors are told not to assume every workspace is a git worktree — [AGENTS.md](https://raw.githubusercontent.com/stablyai/orca/main/AGENTS.md)

### Inferences
- Isolation is file-level only: no port allocation, no database or service isolation, no OS sandbox. A parity build that wants stronger isolation must add port/env allocation itself.
- Reading setup from the new worktree but archive/includes from the primary checkout is a deliberate split so that branch-specific setup works while destructive hooks come from a trusted checkout.

### Gaps
- On-disk worktree root path is not documented.
- No documented local "merge into base" action or behaviour for uncommitted changes at delete time beyond the confirmation and force-delete flow.
- `environmentRecipes` field schema (Cloud VM lifecycle scripts) lives in a skill/doc I did not retrieve.
- The "Worktree checkpoints" docs page documents only status comments (`orca worktree set --comment`, `--workspace-status todo|in-progress|in-review|completed`), not file snapshots — [Worktree checkpoints](https://orca.dev/docs/cli/worktree-checkpoints). File rollback exists only as chat "Rewind to here" with optional workspace-file restore — [Chat UI](https://orca.dev/docs/agents/native-chat).

## 3. Agent support, custom agents, status detection, notifications and attention indicators

### Takeaway
Orca ships presets for roughly 40 CLI agents with a per-agent capability matrix (hooks, status, resume, structured chat, usage), launches them with permission-bypass flags by default, and derives working/waiting/done state from OSC terminal titles plus managed agent hooks that POST to a local endpoint. Custom agents are limited to overriding the command/args of a row or launching any binary in a terminal.

### Cited Findings
**Supported agents**
- Docs table lists: Claude Code, Claude Agent Teams (`orca claude-teams`, off by default), Codex, Muse Code, Grok, GitHub Copilot CLI, OpenCode, Pi, OMP, Prime Agent, Antigravity, Gemini, Ante, Aider, Goose, Amp, Kilocode, Kiro, Charm Crush, Auggie, Autohand, Cline, CodeBuddy, Codebuff, Freebuff, Command Code, DeepSeek Harness, Reasonix, ZCode, Continue, Cursor CLI, Devin, Droid, Kimi, Mistral Vibe, MiniMax, Qoder CLI, Qwen Code, Rovo Dev, Hermes, OpenClaw, Trae — [Supported agents](https://orca.dev/docs/agents/supported)
- "Deep integration" is called out for Claude Code, Codex, Muse Code and Cursor CLI; most others are "auto-setup" — [Supported agents](https://orca.dev/docs/agents/supported)
- An agent shows as installed when its executable exists on the host running the workspace; non-PATH agents get a full path in Settings → Agents → Command — [Supported agents](https://orca.dev/docs/agents/supported)
- Default launch flags are full-autonomy: Claude `--dangerously-skip-permissions`, Codex `--dangerously-bypass-approvals-and-sandbox`, `--yolo` for Gemini/Cursor/Crush/Kimi/Muse/Rovo Dev/Hermes/Copilot/Command Code, ZCode `--mode yolo`; rationale given is that the worktree acts as the sandbox; choose Manual under Agent Permissions to avoid them — [Supported agents](https://orca.dev/docs/agents/supported); [Agents & sessions](https://orca.dev/docs/model/agents-sessions)
- Per-agent launch defaults (binary path, command, arguments, environment) and a Reset button live in Settings → Agents — [Agents & sessions](https://orca.dev/docs/model/agents-sessions); [Settings](https://orca.dev/docs/settings)
- Custom agents: any CLI can be launched because the combobox just starts a process in a terminal; there is no documented config schema for adding a new preset — [Supported agents](https://orca.dev/docs/agents/supported)

**Status detection**
- A session is one CLI agent in one terminal in one worktree; state is read from the terminal's OSC title sequence and from agent hooks — [Agents & sessions](https://orca.dev/docs/model/agents-sessions)
- Claude Code uses a status-line hook that emits OSC title events — [Claude Code in Orca](https://orca.dev/docs/agents/claude-code)
- Managed status hooks report working/waiting/done; hook endpoints are written to `{userData}/agent-hooks/endpoint.env` (POSIX) or `endpoint.cmd` (Windows) and re-sourced on each invocation so sessions keep reaching the live server after restart; a WSL hook relay exists on Windows — [Hooks & memory](https://orca.dev/docs/agents/hooks-memory)
- Codex hooks are written into `~/.codex` only when content changes, to avoid Codex re-prompting for approval — [Hooks & memory](https://orca.dev/docs/agents/hooks-memory)
- Hooks toggle: Settings → Agents → Agent status hooks, or `orca agent hooks status|on|off` — [Hooks & memory](https://orca.dev/docs/agents/hooks-memory)
- `orca terminal wait --for tui-idle` exposes the idle-detection rules to scripts — [Agents & sessions](https://orca.dev/docs/model/agents-sessions)
- State glyphs: spinner (working), amber question mark (needs you: permission or input), emerald check/dot (done), red dot (blocked/interrupted/failed), gray dot (idle), none for plain shells — [Agents & sessions](https://orca.dev/docs/model/agents-sessions)
- Agent status is keyed by agent rather than by pane since v1.4.204 — [Releases p12](https://github.com/stablyai/orca/releases?page=12)
- Claude subagents and Agent Teams teammates, and Codex subagents, appear as expandable child rows; Pi/OMP background helpers show as rows — [Claude Code in Orca](https://orca.dev/docs/agents/claude-code); [Supported agents](https://orca.dev/docs/agents/supported)
- A Restart chip appears when an agent exits or crashes — [Agents & sessions](https://orca.dev/docs/model/agents-sessions)
- SECONDARY: on a fresh profile Orca wrote hook entries into agent config files such as `~/.claude/settings.json` — [Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/)

**Chat UI vs terminal**
- Each agent can open as Chat or CLI. Structured chat covers about 20 agents (Claude, Codex, Grok, OpenCode, Cursor, Hermes, Gemini CLI, Kiro and others); other agents plus WSL/SSH sessions use a terminal-backed chat that is a transcript view over the same terminal session — [Chat UI](https://orca.dev/docs/agents/native-chat)
- Toggle chat/terminal for a terminal-backed session: `Cmd+Shift+J` / `Ctrl+Shift+F11`; "Continue in chat/terminal" starts a new session from a copy of the conversation — [Chat UI](https://orca.dev/docs/agents/native-chat)
- Chat features: `@` file mentions, image pins/boxes annotation, quote selections from editor/terminal, `/` command and skill picker, queued follow-ups with Steer/reorder/Send all, permission modes (Manual/Auto/Yolo for Claude and Codex), `/plan`, model/effort/Fast pills, context ring, Rewind to here, fork from a response, hand off to another agent, `/compact`, `/clear`, auto-continue after usage-limit reset — [Chat UI](https://orca.dev/docs/agents/native-chat)
- Switching to another installed agent from the composer shipped in v1.4.302/304; pins and boxes on video frames shipped in v1.4.305 — [Releases](https://github.com/stablyai/orca/releases); [Changelog](https://orca.dev/changelog)
- Dependencies include `@anthropic-ai/claude-agent-sdk` and `@modelcontextprotocol/sdk`; `src/main` has an `acp` folder; DeepSeek Harness chat runs as `dsh --profile acp` — [package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json); [src/main tree](https://github.com/stablyai/orca/tree/main/src/main); [Supported agents](https://orca.dev/docs/agents/supported)

**Notifications and attention**
- Working-to-idle fires an agent-finished notification: system notification, sound and a chip on the worktree; structured-chat turns mark tab and workspace unread without a system notification — [Notifications](https://orca.dev/docs/notifications)
- Header bell shows unread across worktrees; macOS Dock badge mirrors it and clears on visiting the workspace; right-click marks a notification unread; per-workspace mute keeps the unread dot — [Notifications](https://orca.dev/docs/notifications)
- Settings: category toggles (system, sound, chip-only), custom sound files, volume, per-machine opt-out, per-server switches for completion / agent input / terminal bell, PR check failures — [Notifications](https://orca.dev/docs/notifications); [Settings](https://orca.dev/docs/settings)
- Terminal tabs show a completed-but-unread state; `orca worktree set --unread/--read` sets it from the CLI — [Terminal](https://orca.dev/docs/terminal); [CLI reference](https://orca.dev/docs/cli/reference)
- Agents feed: threaded chronological feed across worktrees (turn completions, worktree creation, blocking waits, response previews), grouped by status with running agents pinned; an experimental Activity inbox adds bot "Needs you" items with read state synced across devices — [Agents feed](https://orca.dev/docs/activity)
- Jump Palette empty state orders recent sessions needs-you, then done, then idle — [Quick Open](https://orca.dev/docs/model/quick-open)

**Hibernation and history**
- Experimental agent hibernation: a done, off-screen, resumable agent idle for the window (default 30 min, range 1 min–24 h) has its process stopped and is relaunched with resume flags (`claude --resume <id>`, `codex resume <id>`) when its tab is reopened — [Hibernation](https://orca.dev/docs/agents/hibernation)
- Session history reads each CLI's own transcript store in place (for example `~/.codex/sessions`, `~/.claude`, OpenCode's SQLite db) for 20+ agents; supports resume in terminal or new chat, cross-host search, and `orca search` — [Session history](https://orca.dev/docs/agents/session-history)

### Inferences
- The structured-chat layer is likely built on per-agent adapters (Claude Agent SDK, ACP for ACP-capable agents, and bespoke JSON-RPC for others), given the dependency list and the `acp`/`jsonl-rpc` folders; the docs do not state the protocol.
- Status detection is two-channel by design: hooks for agents that support them, OSC title / TUI-idle heuristics as fallback.

### Gaps
- Exact hook event names and the local endpoint's transport are not documented.
- No user-defined agent presets; this is an open request (#2284) — [Issues](https://github.com/stablyai/orca/issues?q=is%3Aissue+is%3Aopen+sort%3Areactions-%2B1-desc).

## 4. Terminal experience

### Takeaway
The terminal is xterm.js (WebGL addon) over node-pty, with PTYs owned by a background daemon so agents survive app quit, crash and auto-update; layout and scrollback are restored on every launch. It supports splits, inline images, kitty keyboard protocol, theme import from Ghostty/Warp, and (new on Dec 11) predictive typing for remote terminals.

### Cited Findings
- Terminal is xterm.js; desktop terminals render 24-bit colour, OSC 8 links and inline images (Kitty graphics, Sixel, iTerm2) — [Terminal](https://orca.dev/docs/terminal)
- Dependencies: `node-pty`, `@xterm/xterm` 6.1 beta with addons fit, image, ligatures, search, serialize, unicode11, web-links, webgl, plus `@xterm/headless`; Electron 45, React 19, Zustand, Tailwind 4 — [package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json)
- The website describes the terminal as GPU-rendered with splits — [orca.dev](https://orca.dev/)
- A background daemon owns PTYs; it survives Cmd-Q, auto-update relaunch and app crashes, and Orca warm-reattaches on launch. It dies on reboot, OS update, kernel panic or power-off; then worktrees, tabs, splits and last-persisted scrollback still restore but agents must be re-run — [Session restore](https://orca.dev/docs/model/session-restore)
- Restored: sidebar worktrees, per-worktree tabs and nested split layouts, focused tab, scrollback including output produced while the app was closed, last cwd per pane — [Session restore](https://orca.dev/docs/model/session-restore)
- "Quit Completely" kills all sessions; Settings → Terminal → Manage Sessions offers kill-all and Restart daemon — [Session restore](https://orca.dev/docs/model/session-restore); [Terminal](https://orca.dev/docs/terminal)
- Daemon internals reported in an issue thread: process `daemon-entry.js` with `--socket`; per-generation `daemon-vNN.pid/.sock/.token` under the user-data `daemon/` folder (named pipe on Windows); generations keyed by a protocol version constant; app adopts older daemons on launch; no idle self-termination yet — [Issue #9138](https://github.com/stablyai/orca/issues/9138)
- Splits: `Cmd-D` right, `Cmd-Shift-D` down (Windows/Linux `Ctrl-Shift-D`, `Alt-Shift-D`); `Cmd-T` new terminal tab; `Cmd-Alt-T` new agent tab; `Cmd-W` close — [Terminal](https://orca.dev/docs/terminal)
- Any tab type (terminal, editor, browser, diff, PR view) can be split against any other by dragging to a pane edge; layouts are saved per worktree and swap when you switch worktrees — [Tabs & panes](https://orca.dev/docs/model/tabs-panes-splits)
- Find in scrollback with regex and case options (`Cmd-F`) — [Terminal](https://orca.dev/docs/terminal)
- Shell: login shell on macOS/Linux; Windows default PowerShell, CMD or WSL; custom shell and args configurable — [Terminal](https://orca.dev/docs/terminal)
- Env set in terminals: `TERM_PROGRAM=Orca`, `COLORTERM=truecolor`, `FORCE_HYPERLINK=1`, `ORCA_IMAGE_PROTOCOL=kitty` — [Terminal](https://orca.dev/docs/terminal)
- Kitty keyboard protocol is advertised (Shift+Enter etc. reach TUIs); OSC 52 clipboard writes allowed by default — [Terminal](https://orca.dev/docs/terminal)
- Theming: built-in theme library; Ghostty import (theme, font, cursor) on first launch; Warp theme import; colour-contrast setting — [Terminal](https://orca.dev/docs/terminal)
- Link clicks open an action popover (Orca Browser vs system browser); file drops paste paths; dropped/pasted images show as chips (four most recent per pane) — [Terminal](https://orca.dev/docs/terminal)
- Floating terminal: a global shell surface toggled with `Cmd+Option+A`, starting in `~` — [Terminal](https://orca.dev/docs/terminal)
- Quick Commands: saved commands and agent-prompt presets, Global or Project scope, synced to mobile — [Terminal](https://orca.dev/docs/terminal); [Settings](https://orca.dev/docs/settings)
- Running-terminal limit defaults to half the system limit, capped at 4096 (256 if unreadable) — [Settings](https://orca.dev/docs/settings)
- Opt-in predictive typing for slow remote terminals with per-host settings (v1.4.305, Dec 11) — [Releases](https://github.com/stablyai/orca/releases)
- Pastes made while a terminal is still connecting are held, up to 64 KB (v1.4.257) — [Releases p6](https://github.com/stablyai/orca/releases?page=6)

### Inferences
- `@xterm/headless` plus the serialize addon in the dependency list suggests the daemon keeps a headless terminal model per PTY to snapshot screen state and replay scrollback on reattach; the docs do not confirm this.
- The founders considered ghostty-web but stayed on xterm.js pending an official libghostty for the web ([HN](https://news.ycombinator.com/item?id=47549197)); "ghostty" in the repo topics refers to config import, not the renderer.

### Gaps
- Scrollback size limit is not documented and is a user complaint (#11560) — [Bug issues](https://github.com/stablyai/orca/issues?q=is%3Aissue+is%3Aopen+label%3Abug+sort%3Acomments-desc).
- Scrollback persistence format and location are not documented.

## 5. Review and source control

### Takeaway
Review is a full loop inside the app: a per-worktree diff against the start-from ref (switchable to any commit/branch), line-anchored markdown comments batched into one prompt for an agent, AI-drafted commit messages and PR details via configurable "action recipes", "Fix with AI" for hook failures and "Fix broken checks" for CI, and PR merge controls including auto-merge and stacked PRs.

### Cited Findings
- Diff defaults to the worktree's start-from ref; toolbar switches to any commit, branch or the base ref; combined view covers staged, unstaged and untracked with a file tree — [Diff viewer](https://orca.dev/docs/review/diff-viewer)
- Options: line numbers, word wrap, show whitespace, collapse unchanged regions; image diffs in side-by-side, swipe and onion-skin modes; three-way conflict view; `F7`/`Shift+F7` next/previous change — [Diff viewer](https://orca.dev/docs/review/diff-viewer)
- Diff rendering libraries include `@pierre/diffs` and Monaco — [package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json)
- Graph and commit diffs are reachable from Changes (v1.4.279) — [Changelog](https://orca.dev/changelog)
- Annotate AI Diff: hover gutter `+` or press `c`; drag or Shift for multi-line ranges inside a hunk; markdown bodies; comments stay anchored as the diff shifts — [Annotate AI Diff](https://orca.dev/docs/review/annotate-ai-diff)
- "Send to agent" composes one prompt with all line-anchored comments; a "Send notes to" menu picks an existing agent in the worktree or starts a new one; unresolved comments are re-sent on the next Send; Resolve collapses a thread — [Annotate AI Diff](https://orca.dev/docs/review/annotate-ai-diff)
- Markdown files support review notes on rendered text (`Cmd+Shift+A`) — [Markdown editor](https://orca.dev/docs/editing/markdown)
- Attribution: when an agent writes through its tooling Orca records the ranges and marks AI-written lines in the diff gutter; human edits flip a line back; data is local and not committed — [Attribution](https://orca.dev/docs/review/attribution)
- Commit: stage in Source Control, `Cmd-Enter` to commit; repo hooks run normally; "Fix with AI" starts the default agent with hook output, attempted message and staged file list — [Commit & push](https://orca.dev/docs/review/commit-push)
- AI generation is driven by action recipes (agent, model, effort, arguments, prompt template) set globally or per repo under Settings → Git & Source Control; commit variables `{basePrompt}`, `{branch}`, `{stagedFiles}`, `{stagedPatch}`, `{linkedIssue}`; PR variables `{baseBranch}`, `{currentTitle}`, `{currentBody}`, `{commitSummary}`, `{changedFiles}`, `{patch}` — [Commit & push](https://orca.dev/docs/review/commit-push)
- Recipe-backed actions: Generate commit message, Generate PR details, Fix with AI, Resolve with AI, branch naming, chat naming — [Commit & push](https://orca.dev/docs/review/commit-push)
- Push sets upstream on first push; never silently force-pushes; "Force push with lease" appears as a separate action after a rewrite — [Commit & push](https://orca.dev/docs/review/commit-push)
- PR creation confirms base, title, description, draft state; GitHub stacking via "Stack this PR above #N" — [Commit & push](https://orca.dev/docs/review/commit-push)
- Failed GitHub Actions show as a red chip with inline job logs; "Fix broken checks" sends failed check names and links to an agent — [Hosted reviews](https://orca.dev/docs/review/github)
- PR view: status strip, Files toolbar, mark file Viewed, reply to review threads from the Checks panel, reactions, close/reopen, mark ready — [Hosted reviews](https://orca.dev/docs/review/github)
- Merge: Enable auto-merge or "Merge when ready" for merge queues; method follows repo default with disallowed methods hidden; stack-aware atomic merge for GitHub stacks — [Hosted reviews](https://orca.dev/docs/review/github)
- Branch cleanup for merged-PR worktrees shipped in v1.4.302 — [Releases](https://github.com/stablyai/orca/releases)
- Editor shows line history (who changed a line and when) with optional inline blame (v1.4.262) — [Changelog](https://orca.dev/changelog)

### Inferences
- "Per-commit review" exists as compare-against-commit and commit diffs from the Changes graph, not as a dedicated commit-by-commit review workflow.
- Because recipes name an agent CLI, commit/PR text generation consumes the user's own agent subscription rather than an Orca-hosted model.

### Gaps
- Exact prompt format for sent review notes, and where comments are stored, are undocumented.
- README says review comments can be sent back to an agent ([README](https://raw.githubusercontent.com/stablyai/orca/main/README.md)); the hosted-reviews doc only documents sending failing checks ([Hosted reviews](https://orca.dev/docs/review/github)).
- Submitting a GitHub review (approve / request changes) from Orca is an open request (#9512) — [Issues](https://github.com/stablyai/orca/issues?q=is%3Aissue+is%3Aopen+sort%3Areactions-%2B1-desc).

## 6. GitHub and Linear integration (plus GitLab, Jira, Bitbucket, Azure DevOps, Gitea)

### Takeaway
GitHub rides on the user's local `gh` CLI login; Linear uses a personal API token; both feed one task drawer from which a workspace can be started with name, branch and issue link pre-filled. Status write-back is limited (opt-in "In Progress" for Linear, GitHub Projects board drag), and agents get their own `orca linear` CLI.

### Cited Findings
- GitHub uses the `gh` CLI login and expects `repo`, `read:org` and `project` scopes — [Settings](https://orca.dev/docs/settings)
- Founder confirmed at launch that GitHub status comes from the `gh` CLI — [HN](https://news.ycombinator.com/item?id=47549197)
- Supported hosts: GitHub, GitLab (MRs and issues), Bitbucket Cloud (email + API token or access token; `ORCA_BITBUCKET_*` env overrides), Azure DevOps, Gitea — [Hosted reviews](https://orca.dev/docs/review/github)
- Creating a worktree from a GitHub issue or PR opens the workspace composer with the task name pre-filled and the item linked; CLI equivalent `orca worktree create --pr <n>` / `--reference <url>` — [Hosted reviews](https://orca.dev/docs/review/github); [CLI reference](https://orca.dev/docs/cli/reference)
- Sidebar shows each linked review's status (open/merged/closed); Jump Palette matches worktrees by cached PR title/number (`#123`) or MR (`!123`) — [Hosted reviews](https://orca.dev/docs/review/github); [Quick Open](https://orca.dev/docs/model/quick-open)
- GitHub issue drawer lists, filters and edits issues, with an activity timeline; Tasks view shows GitHub Projects cards across repos, creates worktrees from cards, and board drag-and-drop writes the status field back — [Hosted reviews](https://orca.dev/docs/review/github)
- A GitHub API Budget display is in Settings; `gh` rate limits and auth problems are the documented cause of PR/checks/Tasks errors — [Settings](https://orca.dev/docs/settings); [Troubleshooting](https://orca.dev/docs/troubleshooting)
- Linear: paste a personal API token in Settings → Integrations, choose teams — [Linear](https://orca.dev/docs/review/linear)
- Linear drawer: list or board view, group/order/filter persisted per Linear workspace; issue detail edits status, assignee, priority, labels, estimate; create issues and projects — [Linear](https://orca.dev/docs/review/linear)
- Starting from a Linear issue pre-fills the name, attaches the issue ID and uses Linear's branch name or a title slug; images from description, comments and sub-issues are included in the agent prompt — [Linear](https://orca.dev/docs/review/linear)
- Moving the issue to In Progress on worktree creation is opt-in per team — [Linear](https://orca.dev/docs/review/linear)
- Agents can read/write Linear with `orca linear` (issue, search, list-issues, save-issue, relation, status/assignee/priority/estimate/due-date set, label add, comment add/edit/delete, attach, create) and the `orca-linear` skill — [CLI reference](https://orca.dev/docs/cli/reference)
- Jira: Cloud (email + API token) or Server/Data Center (PAT or username/password), with its own items drawer and boards — [Settings](https://orca.dev/docs/settings); [Releases](https://github.com/stablyai/orca/releases)
- `issueCommand` in `orca.yaml` lets a repo define the command run for a linked item — [orca.yaml](https://orca.dev/docs/model/orca-yaml)
- Bots add a separate, cloud-routed integration path: GitHub App install, Linear app install and Slack app per bot, all requiring Orca sign-in (see section 11) — [Bot connectors](https://orca.dev/docs/bots/connectors)

### Inferences
- The desktop integration needs no Orca account (local `gh` and tokens); only the bot/event path needs Orca Cloud.

### Gaps
- GitHub Enterprise support is not mentioned on the hosted-reviews page.
- Where the Linear token is stored is not stated.
- Automatic status sync beyond the cases above (for example closing an issue on merge) is not documented.

## 7. Embedded browser and Design Mode

### Takeaway
Each worktree has its own Chromium browser tabs sharing a profile-partitioned session with the agent; agents drive it through CLI verbs (`orca goto`, `snapshot`, `click`, `fill`, `screenshot`) built on `agent-browser`, and humans use an annotation palette (Annotate / Grab / Draw) whose captures land in the active agent terminal or chat as an attachment.

### Cited Findings
- A real Chromium window (address bar, history, devtools) in a pane; tabs are filtered per worktree and restored with scroll position on switch — [Browser](https://orca.dev/docs/browser/overview)
- Agents drive the same tabs and session as the user via `orca snapshot`, `orca click`, `orca fill` and others; an agent cursor and activity badge appear on the page — [Browser](https://orca.dev/docs/browser/overview)
- Browser CLI: `goto --url`, `snapshot` (refs like `@e3`; `--interactive`, `--delta`, `--selector`, `--depth`), `click --element`, `fill --element --value`, `wait --text`, `screenshot`, `full-screenshot`, `pdf`, `tab list|create|switch`, `capture start`, `console`, `network`, `set device --name`, `exec --command` (raw agent-browser command) — [CLI reference](https://orca.dev/docs/cli/reference)
- `agent-browser` 0.43.0 is a dependency — [package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json)
- Profiles: each has its own storage partition (cookies, local storage, cache); chosen per pane from the toolbar, per project in settings, or per tab via `orca tab create --profile`; agent commands inherit the active profile — [Browser profiles](https://orca.dev/docs/browser/profiles)
- Cookie import from Chrome, Edge, Vivaldi or a cookie file; Google logins are excluded; one-step import of history, cookies, extensions and logins arrived in v1.4.300 — [Browser profiles](https://orca.dev/docs/browser/profiles); [Changelog](https://orca.dev/changelog)
- Per-profile password vault encrypted with OS secure storage — [Browser](https://orca.dev/docs/browser/overview)
- Browser identity setting: Native (Electron identity without the Orca token) or Cleaned (Chrome-shaped) — [Browser profiles](https://orca.dev/docs/browser/profiles)
- Memory Saver frees pages out of view for four hours by default — [Browser](https://orca.dev/docs/browser/overview)
- Chrome Web Store extensions are experimental; ad blockers install but do not block yet — [Browser](https://orca.dev/docs/browser/overview)
- Remote: for paired servers a page renders on "This device" or streams from the server; for SSH a setting routes traffic and DNS through the SSH host — [Browser](https://orca.dev/docs/browser/overview)
- Devtools dockable; viewport/device emulation; `Cmd-Option-B` opens a browser split — [Browser](https://orca.dev/docs/browser/overview)
- Design Mode activation: Annotate button in the browser toolbar with Grab page element and Draw on screenshot; keys `A`, `G`, `D`; exit with Done or `Esc` — [Design Mode](https://orca.dev/docs/browser/design-mode)
- Captured per click: element outer HTML plus a small neighbourhood, computed CSS, a cropped screenshot, and source file and line when a dev-mode source map is available — [Design Mode](https://orca.dev/docs/browser/design-mode)
- Delivery: goes into the active agent terminal as a single attachment; an annotation tray holds several notes (comment + intent, pasted images) before sending; "Include page details" toggles full detail; `orca tab annotations` lets an agent read unsent notes; unsent notes survive reload/restart — [Design Mode](https://orca.dev/docs/browser/design-mode)
- Works on local and remote (including streamed) pages since v1.4.268 — [Changelog](https://orca.dev/changelog)
- Local HTML files preview in a sandboxed tab with per-folder access grants — [Viewers](https://orca.dev/docs/editing/viewers)
- Mobile emulator: iOS Simulator (and Android via adb skill) beside the agent, driven by `orca emulator attach|tap|type|gesture|button|rotate` with normalized coordinates — [CLI reference](https://orca.dev/docs/cli/reference); [Skills](https://orca.dev/docs/cli/skills)

### Inferences
- There is no dev-server manager or automatic port-to-preview wiring; "preview" means the user or agent navigates the worktree's browser tab to a localhost URL.
- Design Mode is a context-capture tool, not a visual editor: the agent still edits source and relies on hot reload.

### Gaps
- README and site say Design Mode copies HTML, styles and a selector ([README](https://raw.githubusercontent.com/stablyai/orca/main/README.md)); the docs page lists HTML, computed CSS, screenshot and source location but not a selector ([Design Mode](https://orca.dev/docs/browser/design-mode)).
- React component-name capture and payload size limits are not documented.

## 8. Mobile companion app

### Takeaway
Orca Mobile (iOS and Android, beta, React Native/Expo) pairs to a desktop or `orca serve` host over a WebSocket RPC on port 6768 via LAN/Tailscale, or through Orca Relay (needs an Orca account); a paired phone has near-full control: chat, terminal input, approvals, files, source control, PR review, workspace creation and push notifications.

### Cited Findings
- Platforms: iOS (App Store) and Android (Google Play or APK); in beta; Android moved to a new package `dev.orca.app` in mid-November 2026 — [Mobile](https://orca.dev/docs/mobile); [Releases p6](https://github.com/stablyai/orca/releases?page=6)
- Stack: React Native with Expo and Expo Router; terminal is a WebView with an xterm bridge — [mobile README](https://raw.githubusercontent.com/stablyai/orca/main/mobile/README.md)
- Since mobile-android-v0.0.55 (Oct 13) the phone loads most screens from the paired desktop, so phone features ship with desktop releases — [Releases p10](https://github.com/stablyai/orca/releases?page=10)
- Pairing: desktop shows a pairing code (or deep link) pasted into the app; desktop offers expire after 10 minutes for mobile; pairing issues a device token that persists until revoked — [Mobile](https://orca.dev/docs/mobile)
- Repo README describes a QR code encoding endpoint, device token and TLS fingerprint, and E2EE with a pinned server public key; re-keying forces a re-pair — [mobile README](https://raw.githubusercontent.com/stablyai/orca/main/mobile/README.md)
- `orca serve --mobile-pairing` or `orca pair --mobile` prints a mobile-scoped QR code — [Remote servers](https://orca.dev/docs/remote-servers)
- Transport: direct WebSocket to the desktop's port (default 6768) over LAN or Tailscale; Orca Relay via outbound HTTPS/WSS to `relay.onorca.dev` and regional cells, no inbound ports — [Mobile](https://orca.dev/docs/mobile)
- Relay requires Orca sign-in; LAN pairing does not — [Mobile](https://orca.dev/docs/mobile)
- Relay runs on Cloudflare Workers and Durable Objects; relay stores pairing, host, session and device identifiers plus routing data — [Privacy policy](https://orca.dev/privacy)
- Capabilities: monitor agents and worktrees across hosts; read chat or raw terminal with scrollback; type (including Live keystroke mode); reply with photos/files/dictation; answer "Needs you" tool approvals and access requests; browse/edit/upload/delete files; stage, commit, diff, PR review comments, resolve conflicts, merge; create workspaces (Smart, GitHub, Linear, GitLab, Branch, Name modes); start agents; run Quick Commands; switch accounts; browser view — [Mobile](https://orca.dev/docs/mobile)
- Push fires when an agent finishes; delivered through APNs/FCM; `ORCA_MOBILE_PUSH_MODE=full|disabled` on each sending host; push may contain project and agent text — [Notifications](https://orca.dev/docs/notifications)
- A paired phone is not sandboxed: it can read files, send terminal input and control agents; revocation is per desktop — [Mobile](https://orca.dev/docs/mobile)
- Multiple hosts appear in one list; chat sends queue offline and send in order on reconnect — [Mobile](https://orca.dev/docs/mobile)
- On-device dictation requires iOS 26+ — [Mobile](https://orca.dev/docs/mobile)

### Inferences
- `tweetnacl` in the desktop dependencies ([package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json)) is the likely basis of the payload encryption the mobile README calls E2EE; no document specifies the cipher or handshake.
- Serving the phone UI from the desktop is an architectural shortcut worth copying: one release train, with manifest-hash checks on delivered assets.

### Gaps
- No public specification of the encryption scheme; the privacy policy does not state whether relay traffic is end-to-end encrypted ([Privacy policy](https://orca.dev/privacy)); the telemetry page notes only that payload encryption does not hide service metadata ([Telemetry](https://orca.dev/docs/telemetry)).
- Minimum OS versions are not stated.
- Docs (pairing code) and repo README (QR code) describe pairing differently.

## 9. SSH remote worktrees and other remote modes

### Takeaway
Over SSH, agents, git worktrees and PTYs run on the host under a managed Orca server that Orca installs and updates itself (no Node needed on the host), while editor, diff and browser UI stay on the laptop; a Remote Orca Server (`orca serve` or a desktop app sharing itself) moves the whole runtime to another machine for multi-client access; Cloud VMs per workspace and WSL hosts are further variants.

### Cited Findings
- Four run modes: local desktop, SSH target, Remote Orca Server, Cloud VM; Orca does not sell hosting — [Ways to run](https://orca.dev/docs/ways-to-run)
- SSH: agents, worktrees and terminals run on the host; editor, diff viewer and browser stay local with file events synced; the host stores Orca's project list, tabs and terminals — [SSH](https://orca.dev/docs/ssh)
- Since v1.4.224 (Oct 10) every SSH connection uses a managed Orca server (pinned runtime shipped with its own Node) installed over the existing SSH connection; the older relay runtime was removed — [SSH](https://orca.dev/docs/ssh); [Releases p10](https://github.com/stablyai/orca/releases?page=10)
- Setup: add targets in Settings → SSH or import concrete `Host` aliases from `~/.ssh/config`; host keys checked against `known_hosts`; git must be installed on the host — [SSH](https://orca.dev/docs/ssh); [Ways to run](https://orca.dev/docs/ways-to-run)
- Remote OS: Linux, macOS, Windows (10 1809+/Server 2019+ with OpenSSH Server); `noexec` home or refused port forwarding fails the connection; Linux hosts without a prebuilt `node-pty` need make, a C++ compiler and python3 — [SSH](https://orca.dev/docs/ssh)
- Auth: passwords, keys, keyboard-interactive/MFA; GSSAPI/Kerberos and FIDO2 keys via system OpenSSH; built-in client (`ssh2`) falls back to system `ssh`; connection multiplexing on by default — [SSH](https://orca.dev/docs/ssh); [package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json)
- Ports tab (`Cmd+Shift+I`) lists detected listening ports and forwards them with one click; privileged ports are remapped (80 → 10080); forwards persist across reconnects — [SSH](https://orca.dev/docs/ssh)
- Disconnects do not stop agents; remote PTYs survive closing the desktop app; on reconnect Orca reattaches, replays scrollback and delivers buffered keystrokes once and in order — [SSH](https://orca.dev/docs/ssh)
- The host's `orca` CLI can control Orca (create worktrees, dispatch work) only if "Allow this host's orca CLI to control Orca" is enabled — [SSH](https://orca.dev/docs/ssh)
- "Open in" can launch VS Code, Cursor or Zed against the remote path — [SSH](https://orca.dev/docs/ssh)
- Managed-server lifecycle: `orca environment status|update|rollback|recover|stop|forget` — [SSH](https://orca.dev/docs/ssh)
- Remote Orca Server (beta): server owns projects, worktrees, terminals, provider accounts and agent sessions; clients are UIs; agent CLIs and logins must exist on the server — [Remote servers](https://orca.dev/docs/remote-servers)
- Headless: `orca serve` (`orca-ide serve` on Linux) with `--bind`, `--port`, `--pairing-address`, `--mobile-pairing`, `--supervise`, `--allow-public`/`--refuse-public`; a ~60 MB server-only Linux tarball contains `orcad` and its Node runtime (glibc 2.28+) — [Remote servers](https://orca.dev/docs/remote-servers)
- Each client gets a revocable token; public addresses are refused by default; docs recommend Tailscale/WireGuard/LAN — [Remote servers](https://orca.dev/docs/remote-servers)
- Service install: `orca serve service install` writes a LaunchAgent or systemd user unit; not on Windows yet — [Remote servers](https://orca.dev/docs/remote-servers)
- Per-terminal memory caps on Linux via `ORCA_TERMINAL_MEMORY_MAX` (systemd scopes, cgroup v2) — [Remote servers](https://orca.dev/docs/remote-servers)
- Cloud VM (experimental): an `orca.yaml` recipe with create/suspend/resume/destroy scripts provisions a VM or sandbox per workspace on Vercel Sandbox, Fly, Modal, plain SSH hosts or local Docker; the recipe returns either an `orca serve` pairing URL or SSH details; you pay the provider directly — [Ways to run](https://orca.dev/docs/ways-to-run)
- WSL hosts (GA in v1.4.294): a small Orca server runs inside a WSL 2 distro so git, files and terminals run natively in Linux — [WSL hosts](https://orca.dev/docs/wsl-hosts); [Changelog](https://orca.dev/changelog)
- A web client exists for paired servers (`build:web` script; referenced in docs) — [package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json); [Remote servers](https://orca.dev/docs/remote-servers)

### Inferences
- The architecture converged on one server runtime (`orcad`) deployed four ways (local daemon, SSH-managed, paired server, WSL guest), which is why features are expected to work "locally and on remote hosts" in contributor rules ([AGENTS.md](https://raw.githubusercontent.com/stablyai/orca/main/AGENTS.md)).

### Gaps
- TLS configuration and token cryptography for paired servers are not documented.
- Structured chat is not available over SSH/WSL (terminal-backed chat only) — [Chat UI](https://orca.dev/docs/agents/native-chat).

## 10. Orca CLI, agent self-driving, orchestration, skills, MCP surface

### Takeaway
A bundled `orca` CLI (named `orca-ide` on Linux) talks to the running runtime and exposes nearly every app action; agents learn it through installable skills, so an agent can create worktrees, launch and message other agents, drive the browser, desktop apps and simulators, and schedule automations. Orchestration is an experimental mailbox-and-task-DAG layer. Orca manages external MCP servers for agents but does not document an MCP server of its own.

### Cited Findings
- The CLI ships with the app (register under Settings → General → Orca CLI); Orca puts its own `orca` first on `PATH` in its terminals; `orca status --json` checks runtime reachability; most commands accept `--json` — [CLI overview](https://orca.dev/docs/cli/overview)
- Selectors: `--worktree active`, `id:<id>`, `path:<path>` — [CLI overview](https://orca.dev/docs/cli/overview)
- Command groups: `open`, `status`, `serve`, `host`, `repo`, `search`, `worktree` (list/ps/current/show/create/set/rm), `workspace cleanup`, `ports`, `reference`, `terminal` (list/show/read/send/wait/create/split/rename/switch/close), `agent` (installed/launch/list/show/read/send/wait/hooks), `chat`, `file`, browser verbs, `computer`, `emulator`, `linear`, `skills`, `account`, `artifacts`, `automations`, `environment`, `orchestration`, `mcp list`, `pair`, `auth login` — [CLI reference](https://orca.dev/docs/cli/reference); [MCP servers](https://orca.dev/docs/agents/mcp-servers); [Remote servers](https://orca.dev/docs/remote-servers)
- `orca worktree create` flags include `--repo`, `--name`, `--branch`, `--base-branch`, `--agent`, `--prompt`, `--setup`, `--parent-worktree`, `--pr`, `--reference` — [CLI reference](https://orca.dev/docs/cli/reference)
- `orca agent launch --agent <id> --model --effort --prompt --worktree`; `orca agent send <id> <message> --now` steers a running chat turn; `orca agent wait` max 600 s — [CLI reference](https://orca.dev/docs/cli/reference)
- Skills: `orca-cli`, `orchestration`, `orca-computer-use`, `orca-linear`, `orca-emulator`, `orca-emulator-android`, `orca-per-workspace-env`, `orca-plugin-authoring`; each public package is a short stub `SKILL.md` that points to the full guide served by `orca skills get <topic>` so guidance matches the installed version — [Skills](https://orca.dev/docs/cli/skills)
- Install: `npx skills add https://github.com/stablyai/orca --skill <name> --global` or `orca skills install --skill <name> --agent claude,codex`; targets `~/.agents/skills/<name>` plus agent folders such as `~/.claude/skills/<name>`; updates only unmodified copies — [Skills](https://orca.dev/docs/cli/skills)
- Skill sharing: publish a skill or bundle behind an unlisted, revocable link (needs an Orca account) — [Skills](https://orca.dev/docs/cli/skills)
- Orchestration (experimental, enabled in Settings → Experimental). Data model: Run (namespace with coordinator inbox), Task (spec, deps, status pending/ready/dispatched/completed/failed/blocked), Dispatch (one attempt on a terminal), Message (status, dispatch, worker_done, escalation, question, heartbeat), Decision gate — [Orchestration](https://orca.dev/docs/cli/orchestration)
- Flow: coordinator creates a Run and Tasks, starts workers with `worker-start` (new child worktree, new top-level worktree, or current worktree; per-launch `--agent/--model/--effort`), then ends its turn; Orca wakes it when a worker reports, asks or stops — [Orchestration](https://orca.dev/docs/cli/orchestration)
- Workers must send `worker_done` exactly once with `--outcome succeeded|failed` carrying `taskId` and `dispatchId`; they use `ask` for questions; nested worker depth default 4 — [Orchestration](https://orca.dev/docs/cli/orchestration)
- Messaging: `send` stores mail and wakes the recipient without typing into its terminal; `check` returns the oldest unread mail FIFO; group addresses `@all`, `@idle`, `@codex`, `@worktree:<id>`; 15 s JSON heartbeats on stderr during waits — [Orchestration](https://orca.dev/docs/cli/orchestration)
- Permissions: worker permission prompts escalate; coordinators can deny, and approve only if the user enables it — [Orchestration](https://orca.dev/docs/cli/orchestration)
- Failure handling: a worker exiting without reporting fails the Dispatch and returns the Task to ready (or fails via circuit breaker); retries with `worker-start --retry-of`; remote placement with `--on <machine>` — [Orchestration](https://orca.dev/docs/cli/orchestration)
- Legacy `orchestration run` / `coordinator-start` commands are retired — [Orchestration](https://orca.dev/docs/cli/orchestration)
- MCP: servers are added once per host in Settings → MCP servers and injected into new agent sessions; per-agent and per-workspace switches; "Move to Orca" migrates entries out of `~/.claude.json` or Codex `config.toml`; Orca handles sign-in once for all agents; optional single shared process across agents; shipped Dec 1 (v1.4.286) — [MCP servers](https://orca.dev/docs/agents/mcp-servers); [Changelog](https://orca.dev/changelog)
- Docs do not describe Orca exposing its own MCP server; the only MCP-related CLI is `orca mcp list` — [MCP servers](https://orca.dev/docs/agents/mcp-servers); [Skills](https://orca.dev/docs/cli/skills)
- SECONDARY: Bitdoze notes T3 Code has an MCP server for outside agents, listed as a T3 advantage over Orca — [Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/)
- Artifacts: `orca artifacts share|update|list|delete` publishes HTML or Markdown as public links via the signed-in account, 10 MiB cap — [CLI overview](https://orca.dev/docs/cli/overview); [Markdown editor](https://orca.dev/docs/editing/markdown)

### Inferences
- Orca's agent-facing API is CLI-plus-skills rather than MCP: cheaper in context (stub skill, guide fetched on demand) and agent-agnostic. A parity build should weigh this against an MCP server, which competitors (T3 Code, Paradev, Conductor per vendor pages) expose.
- Orchestration deliberately avoids typing into worker terminals (mail + wake) after bugs where injected prompts collided with user typing (#14832, #14505) — [Bug issues](https://github.com/stablyai/orca/issues?q=is%3Aissue+is%3Aopen+label%3Abug+sort%3Acomments-desc).

### Gaps
- CLI-to-runtime transport is not documented; an issue mentions a runtime named pipe on Windows — [Issues search](https://github.com/stablyai/orca/issues?q=is%3Aissue+security+daemon+%22all+interfaces%22+OR+%22undisclosed%22+OR+%22bypass%22+sort%3Acomments-desc).
- Orchestration storage backend is not documented.

## 11. Other features: bots, editor, search, markdown, usage, accounts, automations, computer use, voice, plugins, shortcuts

### Takeaway
Beyond the core loop Orca has grown a wide surface: Bots (persistent agents with memory, connectors and automations), a Monaco editor without LSP, rich Markdown/CSV/notebook/PDF viewers, usage meters for 14 providers with multi-account hot-swap and automatic switching, cron/RRULE automations, accessibility-tree computer use, on-device dictation, a 954-entry plugin catalog, and fully remappable shortcuts.

### Cited Findings
**Bots (launched Nov 19 2026, v1.4.265)**
- A bot has a name, purpose, memory and automations, lives in a folder on one computer, and runs on the user's own Claude Code, Codex or other supported agent; 24 templates — [Bots](https://orca.dev/docs/bots)
- Triggers: Orca chat or `@` mention, Slack mention/DM (each bot is its own Slack app), GitHub mention on issue/PR, Linear `@Orca <handle>` or `bot:<handle>` label, schedules (hourly/daily/weekdays/weekly/cron/RRULE), event rules, webhooks — [Bots](https://orca.dev/docs/bots); [Bot connectors](https://orca.dev/docs/bots/connectors)
- Code work is handed to a worker (Claude Code or Codex session in a new worktree); PRs come back to the bot; the user can open the worker's worktree to take over — [Bots](https://orca.dev/docs/bots)
- Memory: `MEMORY.md` with nightly tidy-up (after 3 AM, no tools); soul and memory are plain Markdown; "Look around" is a read-only background pass every 4 hours on weekdays that produces suggestions — [Bots](https://orca.dev/docs/bots); [Bot security](https://orca.dev/docs/bots/security)
- Routing: Slack, GitHub, Linear and webhooks go through Orca Cloud (computer polls outward; requests wait up to a day; webhook bodies kept up to 7 days) and need Orca sign-in; Google (Gmail, Calendar, Drive, Docs, Sheets) is called directly from the computer using the user's own Google Cloud app — [Bot connectors](https://orca.dev/docs/bots/connectors); [Bot security](https://orca.dev/docs/bots/security)
- Other apps via bot-scoped MCP servers or Composio with the user's key; ClickUp, Airtable, Todoist, Zapier, Granola, Intercom connect without a Composio account (v1.4.279) — [Bot connectors](https://orca.dev/docs/bots/connectors); [Changelog](https://orca.dev/changelog)
- Access: default owner-only; "Who can ask" list enforced by Orca Cloud; authorized users act with the owner's access; default permission mode is Full access; several safety rules are instructions that Orca does not enforce — [Bot security](https://orca.dev/docs/bots/security)
- Groups can include bots from different computers; per-bot model and effort (v1.4.304); import from OpenClaw or Hermes — [Bots](https://orca.dev/docs/bots); [Changelog](https://orca.dev/changelog); [Bot import](https://orca.dev/docs/bots/import)
- MARKETING: site lists Sentry, Vercel, Notion, Datadog, PostHog, Supabase, Stripe, Atlassian, HubSpot among connectors/actions — [orca.dev/bots](https://orca.dev/bots); the connectors doc covers these only through MCP/Composio — [Bot connectors](https://orca.dev/docs/bots/connectors)

**Editor, search, viewers**
- Monaco editor with autosave on blur/idle and a changed-on-disk banner (compare, reload, keep, overwrite); format on save via a stdin/stdout formatter command (off by default; not over SSH); no LSP — described as editor-first, not IDE-first — [Monaco](https://orca.dev/docs/editing/monaco)
- Quick Open `Cmd-P` (files in current worktree, gitignored in a second pass); Jump Palette `Cmd-J` (worktrees, projects, open tabs, PR numbers, across hosts; `Cmd-1..6` recent sessions); worktree find `Cmd-Shift-F`; new-tab omnibox searches tabs, files, URLs, agents and history — [Quick Open](https://orca.dev/docs/model/quick-open); [Monaco](https://orca.dev/docs/editing/monaco)
- File explorer: live updates, git status colours, name and content search, find in folder, external drag-drop (paths pasted into agent terminals; uploads first on SSH) — [File explorer](https://orca.dev/docs/editing/file-explorer)
- Rich Markdown (Tiptap) is the default for `.md`: slash menu, callouts, Mermaid, tables, `[[` file links, review notes, share as artifact; files over 600 KB open raw — [Markdown editor](https://orca.dev/docs/editing/markdown); [package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json)
- Viewers: sandboxed HTML preview, Mermaid, PDF, images, audio/video, editable CSV/TSV (read-only paged at 1 MiB+), Jupyter notebooks with local Python kernel execution — [Viewers](https://orca.dev/docs/editing/viewers)

**Usage, accounts**
- Usage meters for Claude Code, Codex, Muse Code, Gemini, Antigravity, OpenCode/OpenCode Go, Kimi, MiniMax, Grok, Cursor, DeepSeek, Copilot CLI, ZCode, GLM plans; 5-hour/daily/weekly windows with reset times; warning chip at 80% — [Usage tracking](https://orca.dev/docs/agents/usage-tracking)
- Claude usage polls `api.anthropic.com/api/oauth/usage` with the existing Claude Code login about every 15 minutes while focused; fallback reads Claude Code's status-line feed — [Usage tracking](https://orca.dev/docs/agents/usage-tracking)
- Cost stats are local estimates from a price table, not provider billing — [Usage tracking](https://orca.dev/docs/agents/usage-tracking)
- Multi-account: each added Codex/Claude account gets an isolated home; switching needs no re-auth; open Codex chats move before their next message; concurrent Codex terminals can use different accounts — [Codex hot-swap](https://orca.dev/docs/agents/codex-hot-swap)
- Automatic account switching on usage limits (opt-in, off by default) covers chats and Claude/Codex/Antigravity terminals as of v1.4.297–304 — [Settings](https://orca.dev/docs/settings); [Changelog](https://orca.dev/changelog)

**Automations**
- `orca automations create|list|show|edit|remove|run|runs`; triggers: presets, cron, or RRULE subset; IANA timezone; targets `--repo` (new work) or `--workspace` (existing); `--precheck <command>` gates a run (60 s default timeout); `--reuse-session` or fresh session; per-run model/effort; missed-run grace minutes — [Automations](https://orca.dev/docs/cli/automations)
- Automations on a host that is not reconnected at launch are skipped — [SSH](https://orca.dev/docs/ssh)

**Computer use**
- `orca computer` (beta) uses accessibility trees first, screenshots second; native helper per platform needing Accessibility (and Screen Recording on macOS); background actions on macOS without moving the pointer; UI Automation on Windows; limited on Wayland — [Computer use](https://orca.dev/docs/cli/computer-use)
- Commands: `list-apps`, `list-windows`, `get-app-state`, `click`, `set-value`, `type-text`, `press-key`, `hotkey`, `paste-text`, `scroll`, `drag`, `perform-secondary-action`, `wait`, `launch-app`; dangerous system shortcuts blocked unless overridden — [Computer use](https://orca.dev/docs/cli/computer-use)

**Voice**
- Dictation with Toggle/Hold/Auto modes, on-device speech models (Parakeet TDT v3 recommended) or cloud options, vocabulary, optional AI cleanup, Stop After Silence — [Settings](https://orca.dev/docs/settings)
- `transcribe-cpp` native packages are optional dependencies — [package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json)

**Plugins (since v1.4.245, Oct 30)**
- Catalog shows 954 plugins (43 official, 911 community): themes, icon themes, languages, translations, editors, commands and panels, remote/VM recipes, games — [Plugins](https://orca.dev/plugins)
- Manifest `orca-plugin.json` (format 2) with execution profiles `data`, `declarative`, `sandboxed-ui`, `trusted-worker`; contribution points include panels, commands, events, hooks (before/after terminal send, workspace create, agent launch, tool use, editor save), keybindings, status bar items, settings, mcpServers, themes, syntaxes, customEditors, vmRecipes; capability grants with user consent; UI in isolated frames, workers out of process — [Plugin manifest](https://raw.githubusercontent.com/stablyai/orca/main/docs/reference/plugin-manifest.md)

**Shortcuts and settings**
- Every binding is remappable in Settings → Shortcuts; legacy overrides in `~/.orca/keybindings.json` — [Settings](https://orca.dev/docs/settings); [Tabs & panes](https://orca.dev/docs/model/tabs-panes-splits)
- Interface available in English plus 11 other languages; three app icons; UI zoom — [Settings](https://orca.dev/docs/settings)
- Keep-computer-awake setting (On / Agent / Off) — [Settings](https://orca.dev/docs/settings)

### Inferences
- Bots are architecturally a persistent chat agent plus the existing orchestration/worktree machinery, with Orca Cloud acting only as an inbound event queue; this is the first feature that makes an Orca account materially useful.
- The absence of LSP is a product choice (lean on agents and terminals), but it is also the most upvoted cluster of feature requests.

### Gaps
- README names `SOUL.md`; the bots quickstart names only `MEMORY.md`. Bot folder layout on disk is not documented.
- Missed-run behaviour for automations when the app is closed is not described beyond the grace-minutes flag.

## 12. Platforms, license, pricing, telemetry/privacy, install channels

### Takeaway
Desktop runs on macOS 13.4+, Windows (x64 and native ARM64) and Linux (x64/arm64); it is MIT-licensed and free with no published paid tier, though an Orca Cloud account unlocks Relay, bot connectors, artifact/skill sharing and enterprise MDM policy. Product telemetry goes to PostHog and is opt-out; third parties report it is on by default.

### Cited Findings
- License MIT — [GitHub repo](https://github.com/stablyai/orca); [README](https://raw.githubusercontent.com/stablyai/orca/main/README.md)
- macOS 13.4+ (Apple Silicon and Intel), Windows x64 and ARM64 (native since v1.4.283), Linux x64 and arm64 — [Install](https://orca.dev/docs/install); [Changelog](https://orca.dev/changelog)
- Channels: DMG, Windows setup `.exe`, AppImage, `.deb`, `.rpm` (package name `orca-ide`), Homebrew cask `stablyai/orca/orca` — [Install](https://orca.dev/docs/install)
- README also lists AUR packages `stably-orca-bin` / `stably-orca-git` and an RC cask `orca@rc` — [README](https://raw.githubusercontent.com/stablyai/orca/main/README.md); the install doc treats AUR and Nix as repackaged installs Orca does not update — [Install](https://orca.dev/docs/install)
- Updates: modes Off / Check / Install with optional delay (1–30 days); auto-install is deferred while a live terminal is running; RC and perf prereleases via modifier-click on Check for Updates — [Install](https://orca.dev/docs/install); [Settings](https://orca.dev/docs/settings)
- macOS builds signed and notarized; Windows code signing via SignPath Foundation — [Install](https://orca.dev/docs/install); [README](https://raw.githubusercontent.com/stablyai/orca/main/README.md)
- Mobile: App Store and Google Play, plus Android APK — [README](https://raw.githubusercontent.com/stablyai/orca/main/README.md)
- Pricing: site and footer call Orca free and open source with no paid tiers listed; bots carry no model markup; Enterprise page has contact buttons only — [orca.dev](https://orca.dev/); [Enterprise](https://orca.dev/enterprise); [orca.dev/bots](https://orca.dev/bots)
- SECONDARY: the pricing page returned 404 and docs do not say what Orca Cloud costs (Nov 24) — [Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/)
- Enterprise: MDM policy (macOS managed plist, Windows registry, Linux `/etc/orca/managed-policy.json`) with keys `requireSignIn`, `allowedOrgIds`, `ssoDomainHint`, `offlineGraceHours` (default 72), `disableTelemetry`; fail-closed — [Managed configuration](https://orca.dev/docs/managed-configuration)
- Enterprise page shows a SOC 2 "readiness" badge, not a certification — [Enterprise](https://orca.dev/enterprise)
- Telemetry: PostHog Cloud (US); base fields are version, OS family, arch, channel, random install and session IDs; events cover launches, onboarding, feature use, workspace-creation timing, agent kind and token-usage summaries with a pseudonymous conversation ID — [Telemetry](https://orca.dev/docs/telemetry)
- Stated never collected: file contents, prompts, responses, terminal output, commit messages, repo/branch names, paths, hostnames, raw error text — [Telemetry](https://orca.dev/docs/telemetry)
- Opt-out: Settings → Privacy, `DO_NOT_TRACK=1`, `ORCA_TELEMETRY_DISABLED=1`, CI env markers, or MDM `disableTelemetry` — [Telemetry](https://orca.dev/docs/telemetry)
- SECONDARY: telemetry is on by default for new installs — [Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/)
- Not covered by the telemetry switch: account/sign-in records, Relay pairing and routing metadata, push delivery (APNs/FCM may receive titles and bodies), shared artifacts, cloud sandboxes — [Telemetry](https://orca.dev/docs/telemetry)
- Operator: Lovecast Inc. d/b/a Stably AI; subprocessors include Google Cloud, Cloudflare, PropelAuth, Vercel, PostHog, Plausible — [Privacy policy](https://orca.dev/privacy)
- Enterprise page states prompts and code go directly to configured providers and Orca does not inspect or store them — [Enterprise](https://orca.dev/enterprise)
- Logs: `~/Library/Application Support/Orca/logs`, `%APPDATA%\Orca\logs`, `~/.config/Orca/logs` — [Troubleshooting](https://orca.dev/docs/troubleshooting)

### Inferences
- The business model is not yet visible: free MIT app, free cloud relay/connectors, enterprise by contact. Orca Cloud (accounts, org IDs, device management console) is the obvious monetization surface.

### Gaps
- Default telemetry state is not stated in primary docs.
- No pricing for Orca Cloud, Relay or enterprise; retention periods are unspecified.

## 13. What shipped in the last ~3 months, and roadmap direction

### Takeaway
Between early September and December 11, 2026 Orca went from v1.4.198 to v1.4.305 (roughly one stable release per day) and added structured Chat UI, a managed SSH server, plugins, background computer use, Bots, in-app MCP management, multi-repo projects, WSL hosts, Windows on Arm, automatic account switching and a much more capable phone app. No public roadmap exists; direction is inferred from experimental flags and reserved extension points.

### Cited Findings
- Cadence: v1.4.198 on Sep 8 to v1.4.305 on Dec 11 — [Releases p12](https://github.com/stablyai/orca/releases?page=12); [Releases](https://github.com/stablyai/orca/releases). SECONDARY: 30 stable releases in the 30 days before Nov 24 — [Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/)
- Sep 8–17 (v1.4.198–205): Structured Chat (experimental) for Codex and Claude with inline diffs, grouped tool calls, subagent/background-task views, `/clear`, `/compact`, Fast mode, file drag-drop, message rail; GitHub Projects roadmap timelines; single Create button; relay region selection; failed archive hook blocks removal — [Releases p12](https://github.com/stablyai/orca/releases?page=12)
- Oct 2–10 (v1.4.219–224): chat Stop kills the agent process; security fix for a Copilot config file readable by other users; Grok structured chat; chat rewind and `@` mentions; SSH workspaces keep files/tabs across reconnects; per-run model/effort for automations; managed Orca server for SSH hosts; structured chat becomes default for supported agents — [Releases p10](https://github.com/stablyai/orca/releases?page=10)
- Oct 13: mobile over-the-air updates (phone loads screens from the paired desktop) — [Releases p10](https://github.com/stablyai/orca/releases?page=10)
- Oct 26–30 (v1.4.241–245): Chrome-style browser tools and live view of agents using the browser; lower memory and idle CPU; convert a terminal agent session into Chat UI; experimental Chrome extensions; plugins; background computer use on Mac; per-computer running-terminal limit — [Releases p8](https://github.com/stablyai/orca/releases?page=8)
- Nov 10–14 (v1.4.256–259): dictation overhaul; cloud VM suspend/resume; folder workspaces run setup/archive scripts; Copilot and Kimi in Chat; opt-in Workspace Cleanup — [Releases p6](https://github.com/stablyai/orca/releases?page=6)
- Nov 17–30 (v1.4.262–284): line history/blame; simplified agent picker (agent, model, effort, chat or terminal); Orca Bots (Nov 19) with more agents, cross-computer groups, resume after limits; browser extension side panels; annotation palette with Grab and Draw; phone diff-line comments and one-tap pairing; Windows on Arm; experimental Activity inbox — [Changelog](https://orca.dev/changelog)
- Dec 1–11 (v1.4.286–305): MCP servers managed in Orca; update modes; minimal workspace card; reply-to-message and redesigned agent picker; multi-repo projects; WSL hosts GA; chat image annotation; browser import of history/cookies/extensions/logins; automatic account switching for chats and terminals; switch agents mid-chat; per-bot model/effort; default host for new worktrees; predictive typing for remote terminals; notes on video frames; GitLab MRs on phone — [Changelog](https://orca.dev/changelog); [Releases](https://github.com/stablyai/orca/releases)
- VENDOR: Chat UI left experimental on Nov 2, 2026 — [Paradev](https://paradev.com/compare/orca-vs-conductor)
- Earlier context: `.worktreeinclude` (Jul 25, v1.4.156), stacked PRs and artifact sharing (Aug 11, v1.4.180) — [Releases p20](https://github.com/stablyai/orca/releases?page=20); [Releases p15](https://github.com/stablyai/orca/releases?page=15)
- Direction signals: experimental flags for Activity Center, Agent hibernation, Browser extensions, Cloud VM, and Orchestration — [Settings](https://orca.dev/docs/settings); [Orchestration](https://orca.dev/docs/cli/orchestration)
- Plugin manifest reserves empty contribution points `agentHarnesses`, `skills`, `taskSources`, `connections`, `sidebarCards` — [Plugin manifest](https://raw.githubusercontent.com/stablyai/orca/main/docs/reference/plugin-manifest.md)
- Stated "not yet" items: signed apt/yum repo (#18086), `orca serve service` on Windows, format-on-save over SSH, working ad blockers in extensions, in-app skill updates for WSL/SSH/paired hosts — [Install](https://orca.dev/docs/install); [Remote servers](https://orca.dev/docs/remote-servers); [Monaco](https://orca.dev/docs/editing/monaco); [Browser](https://orca.dev/docs/browser/overview); [Skills](https://orca.dev/docs/cli/skills)
- Daemon retirement design (audit-first, 30-minute idle self-shutdown in a future protocol) was posted by a maintainer — [Issue #9138](https://github.com/stablyai/orca/issues/9138)
- Orca positions itself as the landing place for Conductor users, with a migration guide noting Conductor Cloud's shutdown on Nov 20, 2026 — [Migrate from Conductor](https://orca.dev/docs/migrate-from-conductor)

### Inferences
- Trajectory: from terminal multiplexer for agents toward a full agent runtime with its own chat front end, always-on bots, cloud event routing and a plugin platform. Reserved plugin points suggest third-party agent harnesses and task sources are next.
- Remote-first investment (managed server, paired servers, cloud VMs, predictive typing, phone parity) indicates "agents keep running when the laptop sleeps" is the main strategic bet after bots.

### Gaps
- No published roadmap or milestones were found (search returned none).
- Releases between Sep 18–Oct 1, Oct 14–25 and Nov 1–9 were not read; the timeline above is sampled, not complete.
- `package.json` on main reports version 1.4.214 while the latest release is v1.4.305 ([package.json](https://raw.githubusercontent.com/stablyai/orca/main/package.json)); the mismatch is unexplained.

## 14. Known limitations and recurring user complaints

### Takeaway
The loudest gaps are single-window UI, no LSP/code intelligence, no OS-level sandbox combined with permission-bypass defaults, daemon/update lifecycle bugs, per-worktree account pinning, and resource use at scale; reviewers also flag the breakneck release pace and that worktrees do not isolate ports, databases or services.

### Cited Findings
**Most-upvoted open feature requests (sorted by 👍 on Dec 11)**
- Multiple windows (#6074, 55 comments); Jujutsu workspaces (#1082); LSP and codebase search (#3035, #961, #14872, #5247); embedded VS Code editor (#7754); custom agent presets (#2284); Vim/Emacs keybindings for Monaco (#9699); Docker sandboxes for agents (#13665); multiple Claude subscriptions and per-project / per-worktree account pinning (#11557, #23227, #9496, #47020); archiving workspaces (#19673); workspaces decoupled from worktrees (#2654) and option to disable automatic worktree creation for disk space (#13846); submit GitHub PR reviews from Orca (#9512); Gitea and generic task sources (#4703, #8376); voice chat with bots (#47597) — [Issues by reactions](https://github.com/stablyai/orca/issues?q=is%3Aissue+is%3Aopen+sort%3Areactions-%2B1-desc)

**Most-discussed open bugs**
- Monorepo worktree cannot see files and git changes (#6357); app updates leave old daemon generations running with invisible sessions consuming memory (#9138); auto-update install quits the app and kills PTY sessions (#8261); update swaps `app.asar` under the running renderer (#13171); macOS daemon loses TCC access after two updates (#20007); Windows terminal daemon silently exits when backgrounded (#16797); cleanly exited Claude session auto-resumed after restart (#14228); skill command re-sent on resume (#10939); orchestration mail pointer auto-submits into a prompt being typed (#14832); iOS disconnects when backgrounded over Tailscale (#13354); Intune/EDR flags Orca (#17625, #23999); scrollback size (#11560); Slack connection failure (#46710); Windows legacy WSL terminal create failure (#53572) — [Bug issues](https://github.com/stablyai/orca/issues?q=is%3Aissue+is%3Aopen+label%3Abug+sort%3Acomments-desc); [Issues search](https://github.com/stablyai/orca/issues?q=is%3Aissue+security+daemon+%22all+interfaces%22+OR+%22undisclosed%22+OR+%22bypass%22+sort%3Acomments-desc)
- Tracker scale: 5k+ open issues, 40 pages of open bug-labelled issues — [GitHub repo](https://github.com/stablyai/orca); [Bug issues](https://github.com/stablyai/orca/issues?q=is%3Aissue+is%3Aopen+label%3Abug+sort%3Acomments-desc)

**Documented limitations (primary)**
- Each open worktree keeps file watchers running; split layouts with many browser tabs use the most RAM — [Troubleshooting](https://orca.dev/docs/troubleshooting)
- Windows memory appearing to vanish is attributed to an AMD iGPU driver leak made visible by Orca's many short-lived processes — [Troubleshooting](https://orca.dev/docs/troubleshooting)
- No per-worktree port assignment — [Migrate from Conductor](https://orca.dev/docs/migrate-from-conductor)
- No LSP; type-checkers and linters are meant to run in a terminal — [Monaco](https://orca.dev/docs/editing/monaco)
- No sandbox for bots; they act as the user bounded only by the permission mode; several rules are unenforced instructions — [Bot security](https://orca.dev/docs/bots/security)
- Bots work only while their computer is awake and online; Windows and remote-host chats end with the app — [Bots](https://orca.dev/docs/bots)
- Structured chat is unavailable over SSH/WSL; session-history Resume runs only on local workspaces; SSH notebooks cannot execute — [Chat UI](https://orca.dev/docs/agents/native-chat); [Session history](https://orca.dev/docs/agents/session-history); [Viewers](https://orca.dev/docs/editing/viewers)
- Mobile, Remote Orca Server and computer use are beta; orchestration, Cloud VM, hibernation and extensions are experimental — [Mobile](https://orca.dev/docs/mobile); [Remote servers](https://orca.dev/docs/remote-servers); [Computer use](https://orca.dev/docs/cli/computer-use); [Settings](https://orca.dev/docs/settings)
- Known issue noted in release notes: a bot may stop partway through work after a restart or error (v1.4.271) — [Changelog](https://orca.dev/changelog)
- macOS/Linux embedded browser cannot use OS passkeys; Google logins are not imported — [Browser profiles](https://orca.dev/docs/browser/profiles)

**Third-party criticism**
- SECONDARY: permissions default to Full access with bypass flags; in a test an agent ran a filesystem-wide `find` with no prompt; worktrees do not confine an agent; no documented OS sandbox; no language server; bots are beta and need an Orca account for Slack/GitHub/Linear; pricing page 404 — [Bitdoze](https://www.bitdoze.com/orca-vs-t3-code/)
- SECONDARY: worktrees isolate files but not ports, databases or services; parallel runs raise usage cost and review load; mobile is mainly for status checks; a plain terminal and editor may suffice for single-agent use — [Better Stack](https://betterstack.com/community/guides/ai/orca-ai/)
- SECONDARY: adds another operator layer; frequent releases can change behaviour so teams should pin and test versions; cites an unreproduced GitHub issue against v1.4.148 alleging undisclosed cross-agent config changes, duplicated OAuth credentials, a daemon bound to all interfaces and bypass launch flags — [VibecodingHub](https://vibecodinghub.org/blog/orca-review)
- VENDOR: several Orca features remain beta or experimental and there is no hosted cloud; Conductor by contrast offers managed sandboxes, an API and an MCP server — [Paradev](https://paradev.com/compare/orca-vs-conductor)
- HN launch thread (March 2026): missing LICENSE file (fixed), questions about differences from cmux, suggestion to use a Ghostty-based renderer — [HN](https://news.ycombinator.com/item?id=47549197)

### Inferences
- The recurring technical pain is the cost of the "agents survive everything" promise: a detached PTY daemon plus daily auto-updates yields orphaned generations, TCC loss and killed sessions. A parity build should design daemon versioning, adoption and retirement up front.
- Account demand (#11557, #23227, #9496, #47020) shows users run many subscriptions; Orca answered with hot-swap and auto-switching but not per-worktree pinning.
- Security posture (bypass by default, no sandbox, phone and bot have owner-level access) is the clearest opening for a competitor targeting cautious teams.

### Gaps
- No Reddit threads or substantive HN discussion after the March 2026 Show HN were found via search; user sentiment here rests on GitHub issues and review blogs.
- I could not locate the v1.4.148 security issue VibecodingHub cites, so its claims remain unverified.
- Reaction counts on issues were not visible; ordering by reactions is as GitHub sorted it.
- No independent resource-usage benchmarks were found.
