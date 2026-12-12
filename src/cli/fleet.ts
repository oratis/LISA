/**
 * lisa fleet — drive this Mac's Fleet from a script or another agent.
 *
 *   lisa fleet workspaces
 *   lisa fleet list [--json]
 *   lisa fleet start <workspace> "<task>" [--agent A] [--in-place] [--base REF]
 *                    [--commands] [--plan] [--wait [SECONDS]] [--json]
 *   lisa fleet draft <workspace> "<task>"
 *   lisa fleet read <run> [--json]
 *   lisa fleet wait <run> [SECONDS] [--json]
 *   lisa fleet message <run> "<instruction>"
 *   lisa fleet launch <run> | cancel <run>
 *
 * It talks to the running backend on this Mac (LISA_WEB_PORT, default 5757)
 * as its owner, through the same routes the Fleet page uses.
 *
 * Exit codes: 0 done or accepted; 1 failed; 2 usage; 3 the task is waiting on
 * a person (an approval, or its turn finished and it wants the next step).
 */
import crypto from "node:crypto";

const USAGE = `usage: lisa fleet <workspaces|list|start|draft|read|wait|message|launch|cancel> …
  start <workspace> "<task>" [--agent claude-code|codex-workspace] [--in-place] [--base REF]
        [--commands] [--plan] [--wait [SECONDS]] [--json]`;
export const EXIT_WAITING = 3;

interface Run {
  id: string;
  workspaceId: string;
  agent: string;
  state: string;
  result?: string;
  approval?: { tool: string } | null;
}
export interface FleetCliArgs {
  command: string;
  positional: string[];
  flags: Map<string, string | true>;
}
/** Pure: split argv into a command, positional words and --flags. */
export function parseFleetArgs(argv: string[]): FleetCliArgs | { error: string } {
  const [command, ...rest] = argv;
  if (!command) return { error: USAGE };
  const positional: string[] = [],
    flags = new Map<string, string | true>();
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (!a.startsWith("--")) {
      positional.push(a);
      continue;
    }
    const [key, inline] = a.slice(2).split("=", 2) as [string, string | undefined];
    const takesValue =
      ["agent", "base", "port"].includes(key) ||
      (key === "wait" && /^\d+$/.test(rest[i + 1] ?? ""));
    if (inline !== undefined) flags.set(key, inline);
    else if (takesValue && rest[i + 1] !== undefined) flags.set(key, rest[++i]!);
    else flags.set(key, true);
  }
  return { command, positional, flags };
}
/** Pure: the exit code a task's state means for a script. */
export function exitCodeFor(state: string): number {
  if (state === "approval" || state === "waiting" || state === "draft" || state === "unknown")
    return EXIT_WAITING;
  if (state === "failed" || state === "cancelled") return 1;
  return 0;
}

export async function runFleetCommand(argv: string[]): Promise<number> {
  const parsed = parseFleetArgs(argv);
  if ("error" in parsed) {
    console.error(parsed.error);
    return 2;
  }
  const { command, positional, flags } = parsed;
  const json = flags.has("json");
  const port = Number(flags.get("port") ?? process.env.LISA_WEB_PORT ?? 5757);
  const base = `http://127.0.0.1:${port}`;
  const call = async (url: string, body?: unknown) => {
    const res = await fetch(base + url, {
      method: body ? "POST" : "GET",
      headers: body ? { "content-type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) throw new Error(String(data.error ?? res.status));
    return data;
  };
  let hostId: string,
    features: string[],
    workspaces: { id: string; name: string; branch?: string }[];
  try {
    const hosts = (await call("/api/fleet/hosts")) as { hosts: { id: string; local?: boolean }[] };
    hostId = hosts.hosts.find((h) => h.local)?.id ?? "";
    const caps = (await call("/api/fleet/request", {
      hostId,
      path: "/capabilities",
      method: "GET",
    })) as {
      workspaces: { id: string; name: string; branch?: string }[];
      features?: string[];
    };
    workspaces = caps.workspaces;
    features = caps.features ?? [];
  } catch (err) {
    console.error(
      `LISA is not reachable on ${base} (${(err as Error).message}). Start it with \`lisa serve --web\`.`,
    );
    return 1;
  }
  const request = (path: string, method = "GET", payload?: Record<string, unknown>) =>
    call("/api/fleet/request", { hostId, path, method, ...(payload ? { payload } : {}) });
  const runs = async () => ((await request("/runs")) as { runs: Run[] }).runs;
  const find = async (prefix?: string) => {
    const r = prefix ? (await runs()).find((x) => x.id.startsWith(prefix)) : undefined;
    if (!r) throw new Error(`no task "${prefix ?? ""}"`);
    return r;
  };
  const name = (id: string) => workspaces.find((w) => w.id === id)?.name ?? id.slice(0, 8);
  const show = (r: Run) => {
    if (json) console.log(JSON.stringify(r));
    else
      console.log(
        `${r.id.slice(0, 8)}  ${r.agent}  ${name(r.workspaceId)}  ${r.state}${r.approval ? ` (approval: ${r.approval.tool})` : ""}`,
      );
  };
  const wait = async (id: string, seconds: number) => {
    const until = Date.now() + seconds * 1000;
    let r = await find(id);
    while (["queued", "preparing", "running"].includes(r.state) && Date.now() < until) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      r = await find(id);
    }
    return r;
  };
  const workspace = (label?: string) => {
    const all = workspaces.filter((w) => !w.branch);
    const w = label
      ? all.find((x) => x.id === label || x.name.toLowerCase() === label.toLowerCase())
      : all.length === 1
        ? all[0]
        : undefined;
    if (!w)
      throw new Error(`which workspace? one of: ${all.map((x) => x.name).join(", ") || "(none)"}`);
    return w;
  };
  try {
    switch (command) {
      case "workspaces":
        for (const w of workspaces.filter((x) => !x.branch))
          console.log(json ? JSON.stringify(w) : w.name);
        return 0;
      case "list":
        for (const r of await runs()) show(r);
        return 0;
      case "read": {
        const r = await find(positional[0]);
        const page = (await request(`/runs/${r.id}/events?after=0&limit=100`)) as {
          events: Record<string, unknown>[];
        };
        if (json) console.log(JSON.stringify(page));
        else {
          show(r);
          for (const e of page.events)
            console.log(
              `  ${String(e.type)} ${String(e.prompt ?? e.result ?? e.tool ?? e.branch ?? "").slice(0, 200)}`,
            );
        }
        return exitCodeFor(r.state);
      }
      case "wait": {
        const r = await wait(positional[0] ?? "", Number(positional[1] ?? 600));
        show(r);
        if (!json && r.result) console.log("\n" + r.result);
        return exitCodeFor(r.state);
      }
      case "start":
      case "draft": {
        const [label, ...words] = positional.length > 1 ? positional : [undefined, ...positional];
        const text = words.join(" ").trim();
        if (!text) throw new Error(USAGE);
        // An older LISA ignores options it does not know: a draft would start, and a
        // worktree would not be made. Refuse rather than do something else.
        if (command === "draft" && !features.includes("drafts"))
          throw new Error("this LISA cannot hold drafts yet; update it, or use start");
        if (!flags.get("in-place") && !features.includes("task-worktrees"))
          throw new Error(
            "this LISA cannot make task worktrees yet; update it, or pass --in-place",
          );
        const w = workspace(label);
        const reply = (await request("/runs", "POST", {
          operationId: crypto.randomUUID(),
          hostId,
          workspaceId: w.id,
          text,
          queue: true,
          ...(flags.get("in-place") ? {} : { isolation: "worktree" }),
          ...(typeof flags.get("base") === "string" && !flags.get("in-place")
            ? { base: flags.get("base") }
            : {}),
          ...(typeof flags.get("agent") === "string" ? { agent: flags.get("agent") } : {}),
          ...(flags.get("commands") ? { tools: "workbench" } : {}),
          ...(flags.get("plan") ? { plan: true } : {}),
          ...(command === "draft" ? { draft: true, source: "cli" } : {}),
        })) as { run: Run };
        if (!flags.has("wait")) {
          show(reply.run);
          return 0;
        }
        const seconds = flags.get("wait") === true ? 600 : Number(flags.get("wait"));
        const r = await wait(reply.run.id, seconds);
        show(r);
        if (!json && r.result) console.log("\n" + r.result);
        return exitCodeFor(r.state);
      }
      case "message":
      case "launch":
      case "cancel": {
        const r = await find(positional[0]);
        const text = positional.slice(1).join(" ").trim();
        if (command === "message" && !text) throw new Error("message needs an instruction");
        const path = command === "message" ? "messages" : command;
        const reply = (await request(`/runs/${r.id}/${path}`, "POST", {
          operationId: crypto.randomUUID(),
          hostId,
          workspaceId: r.workspaceId,
          ...(text ? { text } : {}),
        })) as { run: Run };
        show(reply.run);
        return 0;
      }
      default:
        console.error(USAGE);
        return 2;
    }
  } catch (err) {
    console.error((err as Error).message);
    return 1;
  }
}
