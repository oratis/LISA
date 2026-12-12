# Lisa 0.35.0 — Fleet becomes a coding-agent workbench

Lisa 0.35.0 brings the selling points of the parallel coding-agent workspaces (Orca, Mira, T3 Code, Conductor and their peers) to Fleet, following the [six-phase plan](PLAN_T4_AGENT_WORKSPACES_2026-12-11.md) drawn from the [research](RESEARCH_T4_AGENT_WORKSPACES_2026-12-11.md). Fleet now runs on this Mac as well as paired ones, several tasks at a time, each in its own worktree and branch; it carries a task from setup through review, pull request, CI and merge; and Lisa, scripts, other agents and the phone can drive it. Agents stay inside an OS sandbox with each file edit and command approved, which none of the compared products do by default.

## Run tasks on this Mac, several at once, each in its own worktree

- **This Mac** is first in the Fleet host list and runs tasks directly from its loopback page, without pairing or the relay.
- A host runs up to N tasks at once (default 2, 1–8), one writer per workspace; extra tasks queue and start in order, and can be withdrawn.
- **A worktree and branch per task** (`lisa/<slug>-<id>`, or `lisa/issue-<n>-<id>`) from a chosen base. A source workspace's grant covers the worktrees made from it. Old, clean task worktrees are pruned (newest 15 kept; branches stay).
- **Repository scripts**: `.lisa/workspace.json` (or Conductor's `conductor.json`) declares `setup`, `run`, `archive` and `test`. The owner trusts their exact content; a trusted setup runs confined before the agent, and a failed setup ends the run. `.worktreeinclude` copies ignored files such as `.env`. Each worktree gets a block of ports and `LISA_*`/`CONDUCTOR_*` variables, including per-worktree database and Compose names.
- **Workbench tier**: Claude Code may also run commands, each approved, inside the same Seatbelt profile. **Plan first** starts it in plan mode, and its plan arrives as an approval.
- **Agents**: Pi (`pi -p`, or `LISA_PI_CMD`) joins the dispatch backends. Any terminal agent can be described in `~/.lisa/agents.d/<id>.json`. `compare_agents` and `scheduled_dispatch` take every backend, and compare can run one agent several times.
- **Headless dispatch is sandboxed** (Seatbelt or bubblewrap): it writes only to the work folder, temp and the agent's own state folders, and cannot read LISA's data. `LISA_DISPATCH_SANDBOX=off` opts out. Each launch states whether it bills an API key from LISA's environment or the CLI's own sign-in.
- **Linux executors** run the Claude adapter under bubblewrap and refuse to run without it.

## Review, pull request, CI and merge in one place

- Click a diff line to comment. Comments go back to the agent as one turn anchored to file and line; unresolved ones are sent again. A whole turn can be undone file by file.
- **Commit, push and open a pull request** with the person's own Git identity and `gh` sign-in, after a signed preview; hooks stay off unless asked. The task card shows checks and review. The base branch can be another task's, for stacked pull requests.
- **Pull request automation, off by default**: when a check fails on a new commit, a patrol writes a fix draft (or starts a fix task, if chosen), at most three times. GitHub auto-merge can be turned on once checks pass. A merged task's clean worktree is removed.
- **Evidence gate**: "Mark verified done" requires passing tests (from the repository's `test` script, run confined) and, for a task on its own branch, its pull request.
- Browse, search and hand-edit a task's files while no agent works there; open a workspace in VS Code, Cursor or Finder.

## Terminal, preview, notifications and what needs you

- **Terminal** in this Mac's workspaces (xterm.js over node-pty). With tmux installed it survives closing the page and restarting the backend.
- **Dev-server preview** from the trusted `run` script, on the worktree's port, and **Design Mode**: through a proxy on its own origin, click an element and send it to the agent with a note.
- **Notifications**: approvals, finished turns, failures and completions reach the phone through the reach-out gate, carrying metadata only. This Mac's tasks also appear in the agent roster, the menu-bar island and Live Activity.
- **Needs me**: one queue (`GET /api/needs-me` and the top of the Fleet page) across Fleet, Warden approvals, Task Engine runs and waiting sessions.
- Cost and tokens per task; plans (`TodoWrite`) and subagents in the timeline; a usage-limit stop pauses the run and resumes it when the window resets (at most three times). Keep-awake while agents work; a ⌘K command palette.

## Drive Fleet from Lisa, scripts and other agents

- **`fleet` tool**: Lisa lists, reads, waits on, starts, messages and cancels tasks; starting, messaging and cancelling ask for approval, and under Warden a routine's start becomes an inbox approval. **`fleet_draft`** only writes a draft the person starts. Neither tool is offered to unattended runs or chat channels, because a draft already creates its worktree and branch.
- **Mailbox between tasks** with Mira-style circuit breakers (8 KB, 30-second duplicates, 24 hops, ping-pong, bursts).
- **`lisa fleet`** CLI (`--json`, `--wait`, exit 3 when a task waits on a person) and portable MCP scopes `fleet:read` and opt-in `fleet:write` (start defaults to a draft).
- Start a task **from a GitHub issue**; add **what Lisa remembers** about the project (memory, past conversations, earlier review comments) to the instructions for review before sending.
- **Goals**, spec first: a written spec and checklist; tasks start only after the spec is confirmed, and the goal is accepted when every task is verified on evidence. **Best of N** runs one request as 2–4 variants to compare and discard.

## Not in this release

Planned items still open: Fleet tasks billed through a Claude or ChatGPT subscription (Fleet still uses API keys; dispatch already uses subscriptions); a generic ACP adapter, and Pi or custom agents inside Fleet (they are dispatch-only); starting tasks and a needs-me view in Lisa Pocket, and native Windows or Android clients; sharing tasks with other accounts; writing drafts from chat channels and posting results back to their threads; SSH host bootstrap; multi-repository tasks; Linear, Jira and non-GitHub forges; a simulator or computer-use panel; agents messaging each other on their own initiative (people, Lisa, the CLI and MCP send for them). A Fleet task was started against a real Claude Code binary only up to launch, with a placeholder key; tasks with a real model, and Linux executors on real hardware, still need acceptance runs.

## Follow-up verification

New unit and integration tests cover queueing, task worktrees, lifecycle scripts run under real Seatbelt confinement, the dispatch sandbox, review comments, a full commit-push-PR flow against a bare remote with a stub `gh`, the CI patrol, issue intake, drafts, the mailbox breakers, the CLI, MCP scopes, goals, the design proxy, the terminal (including a real node-pty shell) and the roster. The Fleet page was exercised in an isolated instance (host list, worktree creation, files, terminal, palette, needs-me). Two existing Fleet recovery tests time out on the development Mac with and without these changes.
