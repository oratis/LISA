import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import os from "node:os";
import { digest } from "./types.js";

/**
 * Interactive terminals in this Mac's own workspaces, for the person at the
 * Fleet page. A full terminal: full-screen programs, raw keys, resizing.
 *
 * With tmux installed the shell lives in a tmux session named after the
 * workspace, so closing the page or restarting LISA's backend leaves it
 * running and reopening attaches to the same screen. Without tmux it is a
 * login shell that ends with its page.
 *
 * Only the owner at this Mac's loopback page reaches these: it is their own
 * shell, as unconfined as Terminal.app. Remote controllers never get one.
 */
interface PtyLike {
  onData(cb: (data: string) => void): void;
  onExit(cb: (e: { exitCode: number }) => void): void;
  write(data: string): void;
  resize?(cols: number, rows: number): void;
  kill(signal?: string): void;
}
interface PtyModule {
  spawn(
    file: string,
    args: string[],
    opts: {
      name?: string;
      cols?: number;
      rows?: number;
      cwd?: string;
      env?: Record<string, string>;
    },
  ): PtyLike;
}
async function loadPty(): Promise<PtyModule | null> {
  try {
    const spec: string = "node-pty";
    const mod: { spawn?: unknown; default?: unknown } = await import(spec);
    return (typeof mod.spawn === "function" ? mod : (mod.default ?? mod)) as PtyModule;
  } catch {
    return null;
  }
}

const SCROLLBACK = 256 * 1024;
const MAX_TERMINALS = 12;

export function tmuxAvailable(): boolean {
  try {
    return spawnSync("tmux", ["-V"], { stdio: "ignore" }).status === 0;
  } catch {
    return false;
  }
}
/** The tmux session for a workspace: stable, so a new backend finds it again. */
export function tmuxName(workspaceId: string) {
  return "lisa-" + digest(workspaceId).slice(0, 12);
}

interface Terminal {
  id: string;
  workspaceId: string;
  pty: PtyLike;
  buffer: string;
  listeners: Set<(data: string) => void>;
  exited: boolean;
  persistent: boolean;
}

export class WorkspaceTerminals {
  private readonly terminals = new Map<string, Terminal>();
  constructor(
    private readonly load: () => Promise<PtyModule | null> = loadPty,
    private readonly tmux: () => boolean = tmuxAvailable,
  ) {}

  /** Open a terminal in a workspace, or return the live one already open there. */
  async open(opts: {
    workspaceId: string;
    cwd: string;
    cols?: number;
    rows?: number;
    env?: Record<string, string>;
  }) {
    const live = [...this.terminals.values()].find(
      (t) => t.workspaceId === opts.workspaceId && !t.exited,
    );
    if (live) return { id: live.id, persistent: live.persistent };
    if (this.terminals.size >= MAX_TERMINALS) {
      const oldest = [...this.terminals.values()].find((t) => t.exited);
      if (oldest) this.terminals.delete(oldest.id);
      else throw new Error("too_many_terminals");
    }
    const pty = await this.load();
    if (!pty) throw new Error("pty_unavailable");
    const persistent = this.tmux();
    const shell =
      process.env.SHELL && /^\/[\w/.-]+$/.test(process.env.SHELL) ? process.env.SHELL : "/bin/zsh";
    const [file, args] = persistent
      ? ["tmux", ["new-session", "-A", "-s", tmuxName(opts.workspaceId), "-c", opts.cwd]]
      : [shell, ["-l"]];
    const env: Record<string, string> = {};
    for (const [k, v] of Object.entries(process.env)) if (v !== undefined) env[k] = v;
    Object.assign(env, opts.env ?? {}, { TERM: "xterm-256color", COLORTERM: "truecolor" });
    const child = pty.spawn(file, args, {
      name: "xterm-256color",
      cols: clamp(opts.cols, 20, 400, 100),
      rows: clamp(opts.rows, 5, 200, 30),
      cwd: opts.cwd,
      env,
    });
    const term: Terminal = {
      id: crypto.randomUUID(),
      workspaceId: opts.workspaceId,
      pty: child,
      buffer: "",
      listeners: new Set(),
      exited: false,
      persistent,
    };
    child.onData((data) => {
      term.buffer = (term.buffer + data).slice(-SCROLLBACK);
      for (const l of term.listeners) l(data);
    });
    child.onExit(() => {
      term.exited = true;
      for (const l of term.listeners) l("\r\n[terminal closed]\r\n");
    });
    this.terminals.set(term.id, term);
    return { id: term.id, persistent };
  }
  private get(id: string) {
    const t = this.terminals.get(id);
    if (!t) throw new Error("terminal_not_found");
    return t;
  }
  /** Everything shown so far, then each new chunk, until the returned function is called. */
  subscribe(id: string, listener: (data: string) => void) {
    const t = this.get(id);
    listener(t.buffer);
    t.listeners.add(listener);
    return () => t.listeners.delete(listener);
  }
  input(id: string, data: unknown) {
    if (typeof data !== "string" || data.length > 64 * 1024) throw new Error("invalid_input");
    const t = this.get(id);
    if (!t.exited) t.pty.write(data);
  }
  resize(id: string, cols: unknown, rows: unknown) {
    const t = this.get(id);
    if (!t.exited) t.pty.resize?.(clamp(cols, 20, 400, 100), clamp(rows, 5, 200, 30));
  }
  /** Close the page's view. With tmux, `end` also ends the session; otherwise the shell ends. */
  close(id: string, end = false) {
    const t = this.terminals.get(id);
    if (!t) return;
    if (t.persistent && end)
      spawnSync("tmux", ["kill-session", "-t", tmuxName(t.workspaceId)], { stdio: "ignore" });
    t.pty.kill();
    this.terminals.delete(id);
  }
  closeAll() {
    for (const id of [...this.terminals.keys()]) this.close(id);
  }
  list() {
    return [...this.terminals.values()].map((t) => ({
      id: t.id,
      workspaceId: t.workspaceId,
      exited: t.exited,
      persistent: t.persistent,
      host: os.hostname(),
    }));
  }
}

function clamp(value: unknown, min: number, max: number, fallback: number) {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(Math.max(n, min), max) : fallback;
}
