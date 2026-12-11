/**
 * Confinement for agents LISA dispatches headlessly (dispatch_agent,
 * compare_agents, scheduled_dispatch). A vendor CLI keeps its own permission
 * settings; this adds an OS boundary underneath them:
 *
 *   - writes only to the working directory, temporary directories, and the
 *     agent's own state folders (its sessions, settings and caches);
 *   - no reading or writing of LISA's home (its keys and ledgers) or of
 *     Warden's protected state, and no connecting to LISA's own port;
 *   - network allowed, so the agent can reach its model.
 *
 * On by default where the machine can enforce it (macOS Seatbelt, Linux
 * bubblewrap). `LISA_DISPATCH_SANDBOX=off` turns it off on purpose; without a
 * mechanism the agent runs as before and the result says so.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { buildMacosSeatbeltPolicy } from "./macos.js";
import { sandboxProtections } from "./protect.js";

/** Folders where agent CLIs keep sessions, settings, credentials caches and logs. */
const STATE_DIRS = [
  ".claude",
  ".codex",
  ".gemini",
  ".cursor",
  ".copilot",
  ".pi",
  ".omp",
  ".aider",
  ".config/opencode",
  ".config/github-copilot",
  ".config/cursor",
  ".config/claude",
  ".local/share/opencode",
  ".local/state",
  ".cache",
  ".npm",
  ".bun",
  "Library/Caches",
  "Library/Logs",
  "Library/Application Support/Claude",
  "Library/Application Support/Cursor",
];
/** Files written next to the home folder's root, by prefix (with their backups and temp copies). */
const STATE_FILE_PREFIXES = [".claude.json", ".aider"];

export type DispatchSandboxMode = "on" | "off";
export function dispatchSandboxMode(env: NodeJS.ProcessEnv = process.env): DispatchSandboxMode {
  return env.LISA_DISPATCH_SANDBOX?.trim().toLowerCase() === "off" ? "off" : "on";
}

function hasBubblewrap() {
  try {
    return spawnSync("bwrap", ["--version"], { stdio: "ignore" }).status === 0;
  } catch {
    return false;
  }
}
function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface DispatchConfinement {
  command: string;
  args: string[];
  /** How the agent is confined, for the launch result and the ledger. */
  mode: "seatbelt" | "bubblewrap";
}

/**
 * The confined invocation for an agent, or undefined when confinement is off
 * or this machine has no mechanism for it.
 */
export function confineDispatch(opts: {
  command: string;
  args: string[];
  cwd: string;
  lisaHome: string;
  serverPort?: number;
  env?: NodeJS.ProcessEnv;
}): DispatchConfinement | undefined {
  if (dispatchSandboxMode(opts.env) === "off") return undefined;
  const home = os.homedir();
  const protections = sandboxProtections();
  const denied = [...protections.paths, opts.lisaHome].filter(Boolean);
  if (process.platform === "darwin" && fs.existsSync("/usr/bin/sandbox-exec")) {
    let policy = buildMacosSeatbeltPolicy({
      cwd: opts.cwd,
      mode: "workspace-write",
      allowNetwork: true,
      denyPaths: denied,
      denyTcpPorts: [...protections.tcpPorts, ...(opts.serverPort ? [opts.serverPort] : [])],
    });
    // The agent's own state is writable; the denials for LISA's data are
    // repeated after it, because the last matching Seatbelt rule wins.
    for (const dir of STATE_DIRS)
      policy += "\n(allow file-write* (subpath " + JSON.stringify(path.join(home, dir)) + "))";
    for (const prefix of STATE_FILE_PREFIXES)
      policy +=
        '\n(allow file-write* (regex #"^' + escapeRegex(path.join(home, prefix)) + '[^/]*$"))';
    for (const dir of denied)
      policy += "\n(deny file-read* file-write* (subpath " + JSON.stringify(dir) + "))";
    return {
      command: "/usr/bin/sandbox-exec",
      args: ["-p", policy, opts.command, ...opts.args],
      mode: "seatbelt",
    };
  }
  if (process.platform === "linux" && hasBubblewrap()) {
    const args = ["--ro-bind", "/", "/", "--dev", "/dev", "--proc", "/proc", "--die-with-parent"];
    args.push("--bind", opts.cwd, opts.cwd, "--bind", os.tmpdir(), os.tmpdir());
    for (const dir of STATE_DIRS) {
      const full = path.join(home, dir);
      if (fs.existsSync(full)) args.push("--bind", full, full);
    }
    for (const prefix of STATE_FILE_PREFIXES) {
      const full = path.join(home, prefix);
      if (fs.existsSync(full)) args.push("--bind", full, full);
    }
    for (const dir of denied) if (fs.existsSync(dir)) args.push("--tmpfs", dir);
    args.push("--chdir", opts.cwd, opts.command, ...opts.args);
    return { command: "bwrap", args, mode: "bubblewrap" };
  }
  return undefined;
}
