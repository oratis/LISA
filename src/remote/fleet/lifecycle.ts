import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildMacosSeatbeltPolicy } from "../../sandbox/macos.js";
import { sandboxProtections } from "../../sandbox/protect.js";
import { fleetGit } from "./checkpoints.js";
import { digest } from "./types.js";

/**
 * A repository describes how a new worktree becomes usable: commands to set it
 * up, to run it, and to tidy up before it is removed. LISA reads its own file
 * first and Conductor's as a fallback, so a team need not keep two copies.
 *
 *   .lisa/workspace.json   { "setup": "...", "run": "...", "archive": "..." }
 *   conductor.json         { "scripts": { "setup": "...", "run": "...", "archive": "..." } }
 *
 * Ignored files a worktree needs (an .env, say) are listed in .worktreeinclude,
 * the file Codex, Claude Code Desktop and Orca already read.
 */
export interface WorkspaceScripts {
  file: string;
  setup?: string;
  run?: string;
  archive?: string;
  /** How to check a task's work; its result is the evidence a task is done. */
  test?: string;
  /** Content hash. Trust is granted to this exact content and lapses when it changes. */
  hash: string;
}
const MAX_CONFIG = 64 * 1024,
  MAX_SCRIPT = 4000,
  MAX_INCLUDE_FILES = 5000,
  MAX_INCLUDE_BYTES = 512 * 1024 * 1024,
  OUTPUT_TAIL = 4000;
export const PORT_BASE = 41000,
  PORT_BLOCK = 10,
  PORT_BLOCKS = 700;

function script(value: unknown): string | undefined {
  return typeof value === "string" &&
    value.trim() &&
    value.length <= MAX_SCRIPT &&
    !value.includes("\0")
    ? value
    : undefined;
}
function readJson(file: string): unknown {
  const stat = fs.lstatSync(file);
  // A link could point anywhere on the machine; only a plain file in the checkout counts.
  if (!stat.isFile() || stat.size > MAX_CONFIG) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/** The scripts a checkout declares, or undefined when it declares none. */
export function readWorkspaceScripts(root: string): WorkspaceScripts | undefined {
  const candidates: [string, (data: Record<string, unknown>) => unknown][] = [
    [".lisa/workspace.json", (d) => d],
    ["conductor.json", (d) => d.scripts],
  ];
  for (const [file, pick] of candidates) {
    let data: unknown;
    try {
      data = readJson(path.join(root, file));
    } catch {
      continue;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) continue;
    const scripts = pick(data as Record<string, unknown>);
    if (!scripts || typeof scripts !== "object") continue;
    const s = scripts as Record<string, unknown>;
    const found = {
      setup: script(s.setup),
      run: script(s.run),
      archive: script(s.archive),
      test: script(s.test),
    };
    if (!found.setup && !found.run && !found.archive && !found.test) continue;
    return {
      file,
      ...found,
      // A file without "test" hashes as before, so existing trust still holds.
      hash: digest(
        JSON.stringify([
          found.setup ?? "",
          found.run ?? "",
          found.archive ?? "",
          ...(found.test ? [found.test] : []),
        ]),
      ),
    };
  }
  return undefined;
}

/**
 * Copy the ignored files .worktreeinclude names from the source checkout into
 * a new worktree. Only regular files that Git ignores are copied; tracked files
 * already arrived with the checkout. Bounded, and never follows a link.
 */
export function copyIncludedFiles(source: string, target: string) {
  const list = path.join(source, ".worktreeinclude");
  try {
    if (!fs.lstatSync(list).isFile()) return { copied: 0, skipped: 0 };
  } catch {
    return { copied: 0, skipped: 0 };
  }
  const matched = fleetGit(source, [
    "ls-files",
    "-z",
    "--others",
    "--ignored",
    "--exclude-from=" + list,
  ])
    .toString()
    .split("\0")
    .filter(Boolean);
  if (!matched.length) return { copied: 0, skipped: 0 };
  // Ignored by the repository's own rules: tracked or visible files arrive with the checkout.
  const ignored = new Set(
    fleetGit(
      source,
      ["ls-files", "-z", "--others", "--ignored", "--exclude-standard"],
      undefined,
      {},
      64 * 1024 * 1024,
    )
      .toString()
      .split("\0")
      .filter(Boolean),
  );
  let copied = 0,
    skipped = 0,
    bytes = 0;
  for (const rel of matched) {
    if (!ignored.has(rel) || copied >= MAX_INCLUDE_FILES) {
      skipped++;
      continue;
    }
    const parts = rel.split("/");
    if (parts.includes("..") || parts.includes(".git") || path.isAbsolute(rel)) {
      skipped++;
      continue;
    }
    const from = path.join(source, rel),
      to = path.join(target, rel);
    let stat: fs.Stats;
    try {
      stat = fs.lstatSync(from);
    } catch {
      skipped++;
      continue;
    }
    if (!stat.isFile() || bytes + stat.size > MAX_INCLUDE_BYTES) {
      skipped++;
      continue;
    }
    // Every directory on the way must be a real directory inside the worktree.
    let parent = target,
      safe = true;
    for (const part of parts.slice(0, -1)) {
      parent = path.join(parent, part);
      try {
        const st = fs.lstatSync(parent);
        if (!st.isDirectory()) safe = false;
      } catch {
        fs.mkdirSync(parent);
      }
      if (!safe) break;
    }
    if (!safe) {
      skipped++;
      continue;
    }
    try {
      fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
      fs.chmodSync(to, stat.mode & 0o777);
      copied++;
      bytes += stat.size;
    } catch {
      skipped++;
    }
  }
  return { copied, skipped };
}

/** Variables every script sees, under LISA's names and Conductor's. */
export function workspaceEnv(opts: { root: string; source: string; name: string; port: number }) {
  const id = digest(opts.root).slice(0, 8);
  const vars: Record<string, string> = {
    LISA_WORKSPACE_PATH: opts.root,
    LISA_ROOT_PATH: opts.source,
    LISA_WORKSPACE_NAME: opts.name,
    LISA_PORT: String(opts.port),
    LISA_PORT_COUNT: String(PORT_BLOCK),
    // Names for per-worktree services, so two worktrees never share a database or stack.
    LISA_DB_NAME: "lisa_" + id,
    COMPOSE_PROJECT_NAME: "lisa_" + id,
  };
  return {
    ...vars,
    CONDUCTOR_WORKSPACE_PATH: opts.root,
    CONDUCTOR_ROOT_PATH: opts.source,
    CONDUCTOR_WORKSPACE_NAME: opts.name,
    CONDUCTOR_PORT: String(opts.port),
  };
}

function bubblewrap() {
  try {
    return spawnSync("bwrap", ["--version"], { stdio: "ignore" }).status === 0;
  } catch {
    return false;
  }
}

/**
 * The confined command for a script: it may write only to its worktree and a
 * scratch directory, may not read LISA's home or Warden's state, and may not
 * reach LISA's own port. Undefined when this machine cannot confine it; a
 * script is then not run at all.
 */
export function confinedScript(opts: {
  cwd: string;
  scratch: string;
  script: string;
  home: string;
  serverPort?: number;
}): { command: string; args: string[] } | undefined {
  const protections = sandboxProtections();
  const program = ["/bin/bash", "-c", opts.script];
  if (process.platform === "darwin" && fs.existsSync("/usr/bin/sandbox-exec")) {
    let policy = buildMacosSeatbeltPolicy({
      cwd: opts.cwd,
      mode: "workspace-write",
      allowNetwork: true,
      denyPaths: [...protections.paths, opts.home],
      denyTcpPorts: [...protections.tcpPorts, ...(opts.serverPort ? [opts.serverPort] : [])],
    });
    policy += "\n(allow file-write* (subpath " + JSON.stringify(opts.scratch) + "))";
    policy +=
      "\n(deny file-read-data file-write* (subpath " +
      JSON.stringify(fs.realpathSync(opts.home)) +
      "))";
    // The worktree's .git pointer leads into the source repository: never rewrite it.
    policy += "\n(deny file-write* (subpath " + JSON.stringify(path.join(opts.cwd, ".git")) + "))";
    return { command: "/usr/bin/sandbox-exec", args: ["-p", policy, ...program] };
  }
  if (process.platform === "linux" && bubblewrap()) {
    const args = ["--ro-bind", "/", "/", "--dev", "/dev", "--proc", "/proc", "--die-with-parent"];
    args.push("--bind", opts.cwd, opts.cwd, "--bind", opts.scratch, opts.scratch);
    for (const dir of [...protections.paths, opts.home])
      if (fs.existsSync(dir)) args.push("--tmpfs", dir);
    args.push("--chdir", opts.cwd, ...program);
    return { command: "bwrap", args };
  }
  return undefined;
}

export interface ScriptRun {
  readonly pid?: number;
  cancel(): void;
}

/**
 * Run one script in the background, confined. `done` gets the exit code (null
 * when it was stopped or timed out) and the end of its output.
 */
export function runWorkspaceScript(
  opts: {
    cwd: string;
    script: string;
    home: string;
    env: Record<string, string>;
    serverPort?: number;
    timeoutMs?: number;
    /** Live output, for a long-running script such as a dev server. */
    onOutput?: (chunk: string) => void;
  },
  done: (code: number | null, output: string) => void,
): ScriptRun | undefined {
  const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "lisa-setup-")));
  const confined = confinedScript({ ...opts, scratch });
  if (!confined) {
    fs.rmSync(scratch, { recursive: true, force: true });
    return undefined;
  }
  // Package managers keep caches in the home folder, which the script may not write.
  const cache = path.join(scratch, "cache");
  fs.mkdirSync(cache);
  const child: ChildProcess = spawn(confined.command, confined.args, {
    cwd: opts.cwd,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      PATH: [process.env.PATH, "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"]
        .filter(Boolean)
        .join(":"),
      HOME: os.homedir(),
      LANG: process.env.LANG ?? "en_US.UTF-8",
      TMPDIR: scratch,
      XDG_CACHE_HOME: cache,
      npm_config_cache: path.join(cache, "npm"),
      PIP_CACHE_DIR: path.join(cache, "pip"),
      ...opts.env,
    },
  });
  let output = "",
    finished = false;
  const keep = (chunk: Buffer) => {
    const text = chunk.toString("utf8");
    output = (output + text).slice(-OUTPUT_TAIL);
    opts.onOutput?.(text);
  };
  child.stdout?.on("data", keep);
  child.stderr?.on("data", keep);
  const stop = () => {
    if (child.pid && child.exitCode === null && child.signalCode === null)
      try {
        process.kill(-child.pid, "SIGTERM");
        setTimeout(() => {
          try {
            process.kill(-child.pid!, "SIGKILL");
          } catch {
            /* gone */
          }
        }, 1500).unref();
      } catch {
        /* gone */
      }
  };
  const timer = setTimeout(stop, opts.timeoutMs ?? 15 * 60_000);
  timer.unref();
  const finish = (code: number | null) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    fs.rmSync(scratch, { recursive: true, force: true });
    done(code, output);
  };
  child.once("error", () => finish(null));
  child.once("close", (code) => finish(code));
  return { pid: child.pid, cancel: stop };
}

/** The archive script before a worktree is removed: bounded, and its failure never blocks removal. */
export function runArchiveScriptSync(opts: {
  cwd: string;
  script: string;
  home: string;
  env: Record<string, string>;
  serverPort?: number;
}) {
  const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "lisa-archive-")));
  try {
    const confined = confinedScript({ ...opts, scratch });
    if (!confined) return { code: null as number | null, output: "sandbox_unavailable" };
    const result = spawnSync(confined.command, confined.args, {
      cwd: opts.cwd,
      timeout: 120_000,
      maxBuffer: 1024 * 1024,
      env: {
        PATH: [process.env.PATH, "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"]
          .filter(Boolean)
          .join(":"),
        HOME: os.homedir(),
        TMPDIR: scratch,
        ...opts.env,
      },
    });
    return {
      code: result.status,
      output: (String(result.stdout ?? "") + String(result.stderr ?? "")).slice(-OUTPUT_TAIL),
    };
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}
