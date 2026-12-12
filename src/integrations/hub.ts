/**
 * OrchestratorHub — the one thing the web server talks to for cross-agent
 * session state. Owns every registered AgentObserver, merges their sessions
 * into one normalized list, and re-emits a single "update" event.
 *
 * Replaces the bare single-purpose ClaudeCodeWatcher wiring in server.ts:
 * instead of one watcher, the hub fans out over all enabled integrations.
 */

import { EventEmitter } from "node:events";
import { makeIntegration, registerBuiltinIntegrations } from "./registry.js";
import type {
  AgentIntegrationConfig,
  AgentObserver,
  AgentSession,
  VisibilityTier,
} from "./types.js";

export interface OrchestratorConfig {
  /** Per-integration config, keyed by integration name. */
  integrations: Record<string, AgentIntegrationConfig>;
  /** Global visibility tier; integrations may override per-entry. */
  visibility: VisibilityTier;
}

/** Default config when ~/.lisa/agents.json is absent: just Claude Code, at
 *  the "activity" tier (Tier 2 — structural, no conversation content). */
export const DEFAULT_ORCHESTRATOR_CONFIG: OrchestratorConfig = {
  integrations: {
    "claude-code": { enabled: true },
    // Available but off by default — enable in ~/.lisa/agents.json once you
    // use Codex. Graceful no-op if ~/.codex/sessions is absent anyway.
    codex: { enabled: false },
    // Cursor CLI: reads ~/.cursor/projects/*/agent-transcripts and ~/.cursor/chats
    // meta.json. Off by default; graceful no-op if ~/.cursor is absent.
    cursor: { enabled: false },
    // Gemini CLI: reads ~/.gemini/tmp/*/chats/session-*.{jsonl,json}. Off by
    // default; graceful no-op if ~/.gemini/tmp is absent.
    "gemini-cli": { enabled: false },
    // Cloud agent: watches your open GitHub PRs (checks / review / merge) via
    // the `gh` CLI. Off by default; opt in, optionally with
    // `{ "enabled": true, "repos": ["owner/repo"] }`. No-op if `gh` is absent.
    "github-pr": { enabled: false },
    // OpenCode: reads its SQLite session DB via the `sqlite3` CLI. Off by
    // default; no-op if sqlite3 or the DB is absent.
    opencode: { enabled: false },
    // Aider has no central store — point it at the dirs you run it in:
    // `{ "enabled": true, "watchRoots": ["~/code/foo"] }`. Off by default.
    aider: { enabled: false },
    // Git: surfaces the user's OWN repo work (branch / uncommitted / unpushed)
    // under `watchRoots`, not just AI agents. Off by default; opt in with
    // `{ "enabled": true, "watchRoots": ["~/code"] }`.
    git: { enabled: false },
    // Shell: surfaces WHICH programs you run at the terminal (argv[0] only —
    // never command content). Off by default (history is sensitive); opt in
    // with `{ "enabled": true }` (auto-detects ~/.zsh_history & ~/.bash_history).
    shell: { enabled: false },
    // TakoAPI: surfaces REMOTE agents LISA has CALLED via the `takoapi` tool
    // (D2b), with their A2A TaskState — never the registry. Off by default; opt
    // in with `{ "enabled": true, "pin": ["slug-a"] }`. Needs a TAKO_KEY to make
    // any calls, so it's empty until you delegate to a remote agent.
    takoapi: { enabled: false },
    // Managed: LISA's OWN controllable agents (start/send/cancel/approve). On by
    // default — it just reflects the in-process registry (empty until you start
    // one), so it adds nothing at rest.
    managed: { enabled: true },
    // Fleet: this Mac's own Fleet tasks (metadata only). Empty until one runs.
    fleet: { enabled: true },
    // PTY (Stage C spike): real `claude`/`codex` CLIs LISA spawns under a
    // pseudo-terminal (send/cancel). On by default but inert unless the spike
    // flag LISA_PTY_AGENTS=1 is set — the registry stays empty otherwise.
    pty: { enabled: true },
  },
  visibility: "activity",
};

type Log = (msg: string) => void;

/**
 * Drop observe-only sessions that a controllable session already represents.
 * When LISA resume-adopts an idle claude session under a PTY, that same real
 * session is ALSO seen by the claude-code observer (a JSONL transcript). The PTY
 * entry carries the adopted sessionId, so we drop the observe-only twin and keep
 * the controllable one. Pure — operates on the merged list. See PTY_AGENTS.md.
 */
export function dedupeAdoptedSessions(sessions: AgentSession[]): AgentSession[] {
  const adopted = new Set<string>();
  for (const s of sessions) {
    if (s.controllable && s.adoptedSessionId) adopted.add(s.adoptedSessionId);
  }
  if (adopted.size === 0) return sessions;
  return sessions.filter((s) => !(s.controllable == null && adopted.has(s.sessionId)));
}

export class OrchestratorHub extends EventEmitter {
  private observers: AgentObserver[] = [];
  private readonly cfg: OrchestratorConfig;
  private readonly log: Log;
  private started = false;

  private readonly registerBuiltins: boolean;

  constructor(cfg: OrchestratorConfig, opts: { log?: Log; registerBuiltins?: boolean } = {}) {
    super();
    this.cfg = cfg;
    this.log = opts.log ?? (() => {});
    // Tests pre-register fake observers and set this false so start() doesn't
    // pull in (and clobber with) the real builtin adapters.
    this.registerBuiltins = opts.registerBuiltins ?? true;
    this.setMaxListeners(64);
  }

  /** Instantiate + start every enabled integration. Idempotent. */
  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    if (this.registerBuiltins) await registerBuiltinIntegrations();

    for (const [name, entry] of Object.entries(this.cfg.integrations)) {
      if (entry.enabled === false) continue;
      try {
        await this.setObserverEnabled(name, entry);
      } catch (err) {
        // A bad/unknown integration must not take down the others.
        this.log(`[orchestrator] integration "${name}" failed: ${(err as Error).message}`);
      }
    }
  }

  hasObserver(name: string): boolean {
    return this.observers.some((obs) => obs.agent === name);
  }

  /** Reconfigure one source without interrupting any other running agent. */
  async setObserverEnabled(name: string, entry: AgentIntegrationConfig): Promise<void> {
    const existing = this.observers.find((obs) => obs.agent === name);
    if (entry.enabled === false) {
      if (existing) {
        await existing.stop();
        this.observers = this.observers.filter((obs) => obs !== existing);
      }
      return;
    }
    if (existing) return;
    const visibility = entry.visibility ?? this.cfg.visibility;
    const observer = await makeIntegration(name, { ...entry, visibility });
    try {
      await observer.start((session) => this.emit("update", session));
    } catch (err) {
      await observer.stop().catch(() => {});
      throw err;
    }
    this.observers.push(observer);
    this.log(`[orchestrator] integration "${name}" started (visibility=${visibility})`);
  }

  async stop(): Promise<void> {
    this.started = false;
    await Promise.all(this.observers.map((o) => o.stop().catch(() => {})));
    this.observers = [];
  }

  /**
   * Merged snapshot across all observers. Sorted by recency (newest first)
   * so the UI + advisor see a single ranked stream.
   */
  list(): AgentSession[] {
    const all: AgentSession[] = [];
    for (const o of this.observers) {
      try {
        all.push(...o.list());
      } catch {
        // one flaky observer shouldn't break the merge
      }
    }
    return dedupeAdoptedSessions(all).sort((a, b) => b.lastMtime - a.lastMtime);
  }

  /** Sessions for one agent kind. */
  listByAgent(agent: string): AgentSession[] {
    return this.list().filter((s) => s.agent === agent);
  }
}

/** Load ~/.lisa/agents.json, falling back to the default config. */
export async function loadOrchestratorConfig(path: string): Promise<OrchestratorConfig> {
  const fs = await import("node:fs/promises");
  let raw: string;
  try {
    raw = await fs.readFile(path, "utf8");
  } catch {
    return DEFAULT_ORCHESTRATOR_CONFIG;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<OrchestratorConfig>;
    return {
      // Merge per key, never whole-map replace. agents.json is hand-edited —
      // the READMEs tell you to open it to turn on one of the seven opt-in
      // observers — and the obvious edit is to write just the integration you
      // want. A whole-map replace made that edit silently drop the three
      // defaults (claude-code, managed, pty), so enabling codex turned
      // Claude Code observation off.
      integrations: { ...DEFAULT_ORCHESTRATOR_CONFIG.integrations, ...(parsed.integrations ?? {}) },
      visibility: parsed.visibility ?? DEFAULT_ORCHESTRATOR_CONFIG.visibility,
    };
  } catch {
    return DEFAULT_ORCHESTRATOR_CONFIG;
  }
}
