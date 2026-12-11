import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { detectClaudeBinary } from "../../agents/pty.js";
import { buildMacosSeatbeltPolicy } from "../../sandbox/macos.js";
import { sandboxProtections } from "../../sandbox/protect.js";
import { FleetError } from "./types.js";

const FILE_TOOLS = ["Read", "Edit", "Write"];
/** The workbench tier adds commands: each one is approved, and still runs inside the sandbox. */
const COMMAND_TOOLS = ["Bash"];
/** No effect outside the agent: a plan it keeps, and (workbench) subagents whose own calls are still approved. */
/** Plan mode ends with this request: approving it lets the agent start on the plan. */
const PLAN_EXIT = "ExitPlanMode";
const PLAN_TOOLS = ["TodoWrite"],
  SUBAGENT_TOOLS = ["Task"];
const MAX_COMMAND = 4000;
const MAX_LINE = 512 * 1024;
export interface Approval {
  id: string;
  tool: string;
  input: Record<string, unknown>;
  expiresAt: number;
}
/** How a permission request ended. `invalid`: allowed too late or after its target changed. */
export type ApprovalOutcome = "allowed" | "denied" | "expired" | "withdrawn" | "invalid";
/** What a turn cost, as the CLI reports it, and whether it stopped at a usage limit. */
export interface TurnUsage {
  costUsd?: number;
  inputTokens?: number;
  outputTokens?: number;
  rateLimited?: boolean;
}
/** Progress the agent shows on its own: its plan, or a subagent it started. */
export type AgentProgress =
  | { kind: "plan"; items: { content: string; status: string }[] }
  | { kind: "subagent"; description: string };
export interface ClaudeEvents {
  /** A request opens with `request`. It closes with null and the way it ended. */
  approval(request: Approval | null, closed?: { id: string; outcome: ApprovalOutcome }): void;
  /** A tool call that the workspace policy refused without asking anyone. */
  blocked?(tool: string, target: string): void;
  result(text: string, error: boolean, usage?: TurnUsage): void;
  progress?(p: AgentProgress): void;
  exit(error: string): void;
}
export interface ClaudeSession {
  /** Process group of the launched agent, so a later backend can find it again. */
  readonly pid?: number;
  send(text: string): void;
  decide(id: string, allow: boolean): void;
  cancel(): void;
}
export interface ClaudeStartOptions {
  /** Let the agent run commands, each approved, confined to its workspace. */
  commands?: boolean;
  /** Extra variables for the agent and its commands (a task worktree's port, say). */
  env?: Record<string, string>;
  /** Start in plan mode: the agent reads and plans; its plan is approved before any edit. */
  plan?: boolean;
}
export interface ClaudeRunner {
  reason(): string | null;
  start(cwd: string, events: ClaudeEvents, options?: ClaudeStartOptions): ClaudeSession;
}
function planInput(input: unknown): boolean {
  const plan = (input as { plan?: unknown } | undefined)?.plan;
  return typeof plan === "string" && plan.length <= 12000;
}
/** A command request: plain text of bounded size. Where it may write is the sandbox's job. */
function commandInput(input: unknown): boolean {
  const command = (input as { command?: unknown } | undefined)?.command;
  return (
    typeof command === "string" &&
    !!command.trim() &&
    command.length <= MAX_COMMAND &&
    !command.includes("\0")
  );
}

// Resolve existing ancestors even for a Write creating a new file. Never approve a
// symlink, an administrative file, or a hard link into a different workspace.
function projectFile(cwd: string, value: unknown): boolean {
  if (
    typeof value !== "string" ||
    !value ||
    value.includes("\0") ||
    value.split(path.sep).includes("..")
  )
    return false;
  const file = path.resolve(cwd, value);
  const rel = path.relative(cwd, file);
  if (!rel || rel.startsWith(".." + path.sep) || rel === ".." || path.isAbsolute(rel)) return false;
  let part = cwd;
  for (const component of rel.split(path.sep)) {
    if (component.startsWith(".")) return false;
    part = path.join(part, component);
    try {
      const stat = fs.lstatSync(part);
      if (stat.isSymbolicLink() || (!stat.isDirectory() && (!stat.isFile() || stat.nlink !== 1)))
        return false;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") return false;
    }
  }
  return true;
}

function linuxSandbox(): boolean {
  try {
    return spawnSync("bwrap", ["--version"], { stdio: "ignore" }).status === 0;
  } catch {
    return false;
  }
}
/**
 * The Linux equivalent of the Seatbelt profile: the system read-only, the
 * home folder hidden, the workspace and a scratch folder writable, LISA's own
 * data and Warden's state replaced by empty folders, the workspace's .git
 * read-only. Network stays on so the agent can reach its model.
 */
export function bubblewrapArgs(opts: {
  cwd: string;
  scratch: string;
  binary: string;
  deny: string[];
}) {
  const args = [
    "--ro-bind",
    "/",
    "/",
    "--dev",
    "/dev",
    "--proc",
    "/proc",
    "--die-with-parent",
    "--new-session",
  ];
  const home = os.homedir();
  if (home && home !== "/") args.push("--tmpfs", home);
  for (const dir of opts.deny) if (fs.existsSync(dir)) args.push("--tmpfs", dir);
  // The binary may live under the hidden home folder; bring back just its directory, read-only.
  const binDir = path.dirname(opts.binary);
  args.push("--ro-bind", binDir, binDir);
  args.push("--bind", opts.scratch, opts.scratch, "--bind", opts.cwd, opts.cwd);
  const git = path.join(opts.cwd, ".git");
  if (fs.existsSync(git)) args.push("--ro-bind", git, git);
  args.push("--chdir", opts.cwd);
  return args;
}

export class LocalClaude implements ClaudeRunner {
  constructor(
    private readonly home: string,
    private readonly port: number,
  ) {}
  reason(): string | null {
    // macOS confines the agent with Seatbelt, Linux with bubblewrap. Without
    // either, the agent does not run at all: never unconfined.
    if (
      !(process.platform === "darwin" && fs.existsSync("/usr/bin/sandbox-exec")) &&
      !(process.platform === "linux" && linuxSandbox())
    )
      return process.platform === "linux" ? "linux_bubblewrap_required" : "mac_sandbox_required";
    const binary = detectClaudeBinary();
    if (!binary) return "claude_not_installed";
    // An interpreter opens its script again under Seatbelt. This adapter
    // supports the standalone Mac executable shipped with current Claude Code.
    try {
      const fd = fs.openSync(binary, "r");
      try {
        const magic = Buffer.alloc(4);
        fs.readSync(fd, magic, 0, magic.length, 0);
        const nativeHeaders = [
          // ELF, the standalone Linux executable.
          "7f454c46",
          "feedfacf",
          "cffaedfe",
          "cafebabe",
          "bebafeca",
          "cafebabf",
          "bfbafeca",
        ];
        if (!nativeHeaders.includes(magic.toString("hex"))) return "claude_native_binary_required";
      } finally {
        fs.closeSync(fd);
      }
    } catch {
      return "claude_not_installed";
    }
    if (!process.env.ANTHROPIC_API_KEY) return "claude_api_key_required";
    return null;
  }
  start(cwd: string, events: ClaudeEvents, options: ClaudeStartOptions = {}): ClaudeSession {
    const TOOLS = [
      ...FILE_TOOLS,
      ...(options.commands ? COMMAND_TOOLS : []),
      ...(options.plan ? [PLAN_EXIT] : []),
    ];
    const PASSIVE = options.commands ? [...PLAN_TOOLS, ...SUBAGENT_TOOLS] : PLAN_TOOLS;
    const reason = this.reason();
    if (reason) throw new FleetError(503, reason);
    const binary = fs.realpathSync(detectClaudeBinary()!);
    if (binary.toLowerCase().startsWith(cwd.toLowerCase() + path.sep))
      throw new FleetError(400, "claude_binary_inside_project");
    const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "lisa-agent-")));
    let policy = buildMacosSeatbeltPolicy({
      cwd,
      mode: "workspace-write",
      allowNetwork: true,
      denyPaths: [...sandboxProtections().paths, this.home],
      denyTcpPorts: [...sandboxProtections().tcpPorts, this.port],
    });
    // The general shell profile allows shared temporary writes and reads from the
    // rest of the user's home. Bare Claude needs its executable, runtime files,
    // its own scratch space and the selected checkout only.
    const q = JSON.stringify;
    policy +=
      '\n(deny file-read-data file-write* (subpath "/Users") (subpath "/Volumes") (subpath "/private/tmp") (subpath "/private/var/folders"))';
    // Seatbelt lets a rule naming one operation outrank a later wildcard. The deny above
    // names file-read-data, so the grant must name it too or the agent can write to its
    // workspace and scratch space without being able to read either.
    policy +=
      "\n(allow file-read-data file-read* file-write* (subpath " +
      q(cwd) +
      ") (subpath " +
      q(scratch) +
      "))";
    // Bun opens the temporary directory ancestors at startup. Grant directory
    // nodes individually, without granting access to files beneath them.
    for (const directory of [scratch, cwd, path.dirname(binary)])
      for (let parent = path.dirname(directory); parent !== "/"; parent = path.dirname(parent))
        policy += "\n(allow file-read-data (literal " + q(parent) + "))";
    policy += "\n(allow file-read-data file-read* (literal " + q(binary) + "))";
    for (const dir of [
      fs.realpathSync(this.home),
      ...sandboxProtections().paths,
      path.join(cwd, ".git"),
      path.join(cwd, ".claude"),
    ])
      policy += "\n(deny file-read-data file-write* (subpath " + q(dir) + "))";
    const env: NodeJS.ProcessEnv = {
      // Commands find toolchains installed outside the home folder, which stays unreadable.
      PATH: options.commands ? "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin" : "/usr/bin:/bin",
      ...(options.commands ? (options.env ?? {}) : {}),
      TMPDIR: scratch,
      CLAUDE_CONFIG_DIR: scratch,
      // Current Claude Code keeps internal files under /tmp unless told otherwise.
      CLAUDE_CODE_TMPDIR: scratch,
      ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      DISABLE_AUTOUPDATER: "1",
    };
    if (process.env.ANTHROPIC_BASE_URL) env.ANTHROPIC_BASE_URL = process.env.ANTHROPIC_BASE_URL;
    const args = [
      "-p",
      "--bare",
      "--verbose",
      "--input-format",
      "stream-json",
      "--output-format",
      "stream-json",
      "--permission-prompt-tool",
      "stdio",
      "--permission-mode",
      options.plan ? "plan" : "default",
      "--no-session-persistence",
      "--setting-sources",
      "",
      "--strict-mcp-config",
      "--disable-slash-commands",
      "--tools",
      [...TOOLS, ...PASSIVE].join(","),
      "--settings",
      JSON.stringify({ disableAllHooks: true, permissions: { ask: TOOLS, allow: PASSIVE } }),
    ];
    const [command, argv] =
      process.platform === "linux"
        ? [
            "bwrap",
            bubblewrapArgs({
              cwd,
              scratch,
              binary,
              deny: [this.home, ...sandboxProtections().paths],
            }).concat(binary, args),
          ]
        : ["/usr/bin/sandbox-exec", ["-p", policy, binary, ...args]];
    const proc = spawn(command, argv as string[], {
      env,
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
      detached: true,
    });
    let pending: { request: Approval; cliId: string } | undefined;
    let buffer = "",
      stopped = false,
      failure = "";
    let approvalTimer: NodeJS.Timeout | undefined;
    let killTimer: NodeJS.Timeout | undefined;
    const signal = (sig: NodeJS.Signals) => {
      if (proc.pid && proc.exitCode === null && proc.signalCode === null) {
        try {
          process.kill(-proc.pid, sig);
        } catch {
          /* group already exited */
        }
      }
    };
    const cancel = () => {
      if (stopped) return;
      stopped = true;
      signal("SIGTERM");
      killTimer = setTimeout(() => signal("SIGKILL"), 1500);
      killTimer.unref();
    };
    const write = (value: unknown) => {
      if (stopped || !proc.stdin.writable || proc.stdin.writableLength > MAX_LINE)
        throw new FleetError(409, "process_unavailable");
      proc.stdin.write(JSON.stringify(value) + "\n");
    };
    const response = (id: string, allow: boolean, input: unknown) =>
      write({
        type: "control_response",
        response: {
          subtype: "success",
          request_id: id,
          response: allow
            ? { behavior: "allow", updatedInput: input }
            : { behavior: "deny", message: "Denied by workspace policy or owner" },
        },
      });
    const settle = (id: string, allow: boolean, expired = false) => {
      if (!pending || pending.request.id !== id) throw new FleetError(409, "stale_approval");
      const { request, cliId } = pending;
      const valid =
        Date.now() < request.expiresAt &&
        (request.tool === PLAN_EXIT
          ? planInput(request.input)
          : COMMAND_TOOLS.includes(request.tool)
            ? commandInput(request.input)
            : projectFile(cwd, request.input.file_path));
      response(cliId, allow && valid, request.input);
      pending = undefined;
      clearTimeout(approvalTimer);
      events.approval(null, {
        id,
        outcome: expired ? "expired" : !allow ? "denied" : valid ? "allowed" : "invalid",
      });
      if (allow && !valid) throw new FleetError(409, "approval_expired_or_path_changed");
    };
    const decide = (id: string, allow: boolean) => settle(id, allow);
    const protocolError = () => {
      failure = "claude_protocol_error";
      cancel();
    };
    proc.stdout.setEncoding("utf8");
    proc.stdout.on("data", (chunk: string) => {
      buffer += chunk;
      for (;;) {
        const end = buffer.indexOf("\n");
        if (end > MAX_LINE || (end < 0 && buffer.length > MAX_LINE)) {
          protocolError();
          return;
        }
        if (end < 0) break;
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        if (!line.trim() || stopped) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.type === "control_request") {
            const r = msg.request;
            if (!r || typeof msg.request_id !== "string") throw Error();
            if (
              r.subtype !== "can_use_tool" ||
              !TOOLS.includes(r.tool_name) ||
              pending ||
              !(r.tool_name === PLAN_EXIT
                ? planInput(r.input)
                : COMMAND_TOOLS.includes(r.tool_name)
                  ? commandInput(r.input)
                  : projectFile(cwd, r.input?.file_path)) ||
              JSON.stringify(r.input).length > 16384
            ) {
              response(msg.request_id, false, {});
              if (r.subtype === "can_use_tool")
                events.blocked?.(
                  String(r.tool_name).slice(0, 64),
                  typeof r.input?.file_path === "string"
                    ? r.input.file_path.slice(0, 512)
                    : typeof r.input?.command === "string"
                      ? r.input.command.slice(0, 200)
                      : "",
                );
              continue;
            }
            const request: Approval = {
              id: crypto.randomUUID(),
              tool: r.tool_name,
              input: r.input,
              expiresAt: Date.now() + 300_000,
            };
            pending = { request, cliId: msg.request_id };
            events.approval(request);
            approvalTimer = setTimeout(() => {
              try {
                settle(request.id, false, true);
              } catch {
                protocolError();
              }
            }, 300_000);
            approvalTimer.unref();
          } else if (
            msg.type === "control_cancel_request" &&
            pending &&
            pending.cliId === msg.request_id
          ) {
            const id = pending.request.id;
            pending = undefined;
            clearTimeout(approvalTimer);
            events.approval(null, { id, outcome: "withdrawn" });
          } else if (msg.type === "assistant" && Array.isArray(msg.message?.content)) {
            for (const block of msg.message.content as Record<string, unknown>[]) {
              if (block?.type !== "tool_use") continue;
              const input = (block.input ?? {}) as Record<string, unknown>;
              if (block.name === "TodoWrite" && Array.isArray(input.todos))
                events.progress?.({
                  kind: "plan",
                  items: (input.todos as Record<string, unknown>[]).slice(0, 20).map((t) => ({
                    content: String(t?.content ?? "").slice(0, 200),
                    status: String(t?.status ?? "").slice(0, 20),
                  })),
                });
              else if (block.name === "Task")
                events.progress?.({
                  kind: "subagent",
                  description: String(input.description ?? input.subagent_type ?? "").slice(0, 200),
                });
            }
          } else if (msg.type === "result") {
            const text =
              typeof msg.result === "string"
                ? msg.result.slice(-16000)
                : String(msg.subtype || "No result");
            const usage = msg.usage ?? {};
            const count = (n: unknown) => (typeof n === "number" && n >= 0 ? n : 0);
            const failed = msg.is_error === true || msg.subtype !== "success";
            events.result(text, failed, {
              ...(typeof msg.total_cost_usd === "number" ? { costUsd: msg.total_cost_usd } : {}),
              inputTokens:
                count(usage.input_tokens) +
                count(usage.cache_read_input_tokens) +
                count(usage.cache_creation_input_tokens),
              outputTokens: count(usage.output_tokens),
              rateLimited:
                failed && /usage limit|rate.?limit|limit reached|overloaded|\b429\b/i.test(text),
            });
          }
        } catch {
          protocolError();
          return;
        }
      }
    });
    // Do not put provider diagnostics or raw credentials in the control-plane log.
    proc.stderr.resume();
    proc.stdin.on("error", () => {
      failure = "claude_input_closed";
      cancel();
    });
    proc.on("error", () => {
      failure = "claude_launch_failed";
    });
    proc.once("close", (code) => {
      stopped = true;
      clearTimeout(approvalTimer);
      clearTimeout(killTimer);
      try {
        fs.rmSync(scratch, { recursive: true, force: true });
      } catch {
        /* OS-managed temporary directory */
      }
      events.exit(failure || (code === 0 ? "" : "claude_exited"));
    });
    return {
      // Detached, so the child leads its own process group: pid and group id match.
      pid: proc.pid,
      send(text) {
        write({
          type: "user",
          message: { role: "user", content: text },
          parent_tool_use_id: null,
          session_id: "",
        });
      },
      decide,
      cancel,
    };
  }
}
