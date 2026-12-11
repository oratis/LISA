/**
 * fleet — Lisa drives this Mac's Fleet: list and read tasks, wait for one,
 * start a task (in its own worktree by default), send a follow-up or a
 * message from one task to another, start a draft, cancel.
 *
 * Starting, messaging and cancelling are changes the approval mode asks
 * about; under Warden an unattended routine's start becomes an approval in
 * the inbox, so nothing launches unseen. fleet_draft only writes a draft
 * that waits for the person to start it. Neither is offered to unattended
 * runs or chat channels: a draft already makes its worktree and branch.
 */
import crypto from "node:crypto";
import type { ToolDefinition } from "../types.js";
import { getCurrentFleet } from "../remote/fleet/current.js";
import { HOST_API } from "../remote/fleet/types.js";

type Action =
  "workspaces" | "list" | "read" | "wait" | "start" | "message" | "send" | "launch" | "cancel";
interface FleetInput {
  action: Action;
  workspace?: string;
  run?: string;
  text?: string;
  agent?: "claude-code" | "codex-workspace" | "codex";
  worktree?: boolean;
  base?: string;
  commands?: boolean;
  plan?: boolean;
  from?: string;
  seconds?: number;
}
interface RunView {
  id: string;
  workspaceId: string;
  agent: string;
  state: string;
  result?: string;
  updatedAt: number;
  approval?: { tool: string } | null;
  usage?: { costUsd: number; tokens: number };
}
export const FLEET_READ_ACTIONS: ReadonlySet<string> = new Set([
  "workspaces",
  "list",
  "read",
  "wait",
]);

async function fleetOrNote() {
  const fleet = await getCurrentFleet();
  return fleet ?? "(Fleet is not available here: it runs in LISA's web backend on this Mac.)";
}
function workspaceOf(
  fleet: Awaited<ReturnType<typeof getCurrentFleet>> & object,
  name: string | undefined,
) {
  const all = fleet.host.workspaces().filter((w) => !w.archived && !w.taskBranch);
  if (!name) return all.length === 1 ? all[0] : undefined;
  return (
    all.find((w) => w.id === name) ??
    all.find((w) => w.name.toLowerCase() === name.toLowerCase()) ??
    all.find((w) => w.root === name)
  );
}
function line(r: RunView, names: Map<string, string>) {
  return (
    `${r.id.slice(0, 8)} · ${r.agent} · ${names.get(r.workspaceId) ?? r.workspaceId.slice(0, 8)} · ${r.state}` +
    (r.approval ? ` (approval: ${r.approval.tool})` : "") +
    (r.usage?.costUsd ? ` · $${r.usage.costUsd.toFixed(2)}` : "")
  );
}

export const fleetTool: ToolDefinition<FleetInput, string> = {
  name: "fleet",
  description:
    "Drive coding agents on this Mac through Fleet: 'workspaces' lists registered projects; 'list' shows recent tasks; " +
    "'read' shows a task's timeline; 'wait' waits up to 120 s for a running task to stop; 'start' launches Claude Code " +
    "(or Codex) on a task, by default in its own git worktree and branch (worktree:false to work in place), queued if " +
    "slots are busy; commands:true lets Claude run approved commands; plan:true makes it plan first; 'message' sends " +
    "the next instruction to a task that finished its turn; 'send' delivers a message from one task (from) to another; " +
    "'launch' starts a draft; 'cancel' stops a task. Starting, messaging and cancelling ask for approval.",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [
          "workspaces",
          "list",
          "read",
          "wait",
          "start",
          "message",
          "send",
          "launch",
          "cancel",
        ],
      },
      workspace: {
        type: "string",
        description: "Workspace name or id (start). Optional when there is one.",
      },
      run: {
        type: "string",
        description:
          "Task id or its first 8 characters (read, wait, message, send, launch, cancel).",
      },
      text: {
        type: "string",
        description: "The task (start), the instruction (message) or the message (send).",
      },
      agent: { type: "string", enum: ["claude-code", "codex-workspace", "codex"] },
      worktree: {
        type: "boolean",
        description: "Give the task its own worktree and branch (default true).",
      },
      base: { type: "string", description: "Branch or commit the worktree starts from." },
      commands: { type: "boolean", description: "Claude Code may run commands, each approved." },
      plan: {
        type: "boolean",
        description: "Claude Code plans first; the plan is approved before edits.",
      },
      from: { type: "string", description: "send: the task the message comes from." },
      seconds: { type: "number", description: "wait: how long, up to 120." },
    },
    required: ["action"],
    additionalProperties: false,
  },
  async execute(input) {
    const fleet = await fleetOrNote();
    if (typeof fleet === "string") return fleet;
    const hostId = fleet.host.localHostId();
    const local = (path: string, method = "GET", body?: Record<string, unknown>) =>
      fleet.local(HOST_API + path, method, body ?? {}) as Record<string, unknown>;
    const names = new Map(fleet.host.workspaces().map((w) => [w.id, w.name]));
    const runs = () => (local("/runs").runs as RunView[]) ?? [];
    const find = (id?: string) => {
      const r = id ? runs().find((x) => x.id === id || x.id.startsWith(id)) : undefined;
      if (!r) throw new Error(`no task "${id ?? ""}" on this Mac (fleet action:'list' shows them)`);
      return r;
    };
    const op = () => crypto.randomUUID();
    try {
      switch (input.action) {
        case "workspaces": {
          const all = fleet.host.workspaces().filter((w) => !w.archived && !w.taskBranch);
          return all.length
            ? all.map((w) => `${w.name} · ${w.root}`).join("\n")
            : "(no workspaces: add one on the Fleet page, under Set up this Mac)";
        }
        case "list": {
          const all = runs();
          return all.length ? all.map((r) => line(r, names)).join("\n") : "(no tasks yet)";
        }
        case "read": {
          const r = find(input.run);
          const page = local(`/runs/${r.id}/events?after=0&limit=100`) as {
            events: Record<string, unknown>[];
          };
          const events = page.events.slice(-15).map((e) => {
            const detail = e.prompt ?? e.result ?? e.tool ?? e.target ?? e.branch ?? e.state ?? "";
            return `${new Date(Number(e.at)).toISOString().slice(11, 19)} ${String(e.type)} ${String(detail).slice(0, 300)}`;
          });
          return [line(r, names), ...events].join("\n");
        }
        case "wait": {
          const until = Date.now() + Math.min(Math.max(Number(input.seconds) || 60, 1), 120) * 1000;
          let r = find(input.run);
          while (["queued", "preparing", "running"].includes(r.state) && Date.now() < until) {
            await new Promise((resolve) => setTimeout(resolve, 2000));
            r = find(r.id);
          }
          return line(r, names) + (r.result ? "\n\n" + String(r.result).slice(-2000) : "");
        }
        case "start": {
          const text = input.text?.trim();
          if (!text) return "(start needs text: the task)";
          const w = workspaceOf(fleet, input.workspace);
          if (!w) return `(which workspace? fleet action:'workspaces' lists them)`;
          const reply = local("/runs", "POST", {
            operationId: op(),
            hostId,
            workspaceId: w.id,
            text,
            ...(input.agent ? { agent: input.agent } : {}),
            ...(input.worktree !== false ? { isolation: "worktree" } : {}),
            ...(input.base && input.worktree !== false ? { base: input.base } : {}),
            ...(input.commands ? { tools: "workbench" } : {}),
            ...(input.plan ? { plan: true } : {}),
            queue: true,
          }) as { run: RunView };
          return `Started ${line(reply.run, new Map([...names, ...fleet.host.workspaces().map((x) => [x.id, x.name] as [string, string])]))}. Follow it on the Fleet page or with fleet action:'wait'.`;
        }
        case "message":
        case "cancel":
        case "launch": {
          const r = find(input.run);
          if (input.action === "message" && !input.text?.trim()) return "(message needs text)";
          const path =
            input.action === "message"
              ? "messages"
              : input.action === "cancel"
                ? "cancel"
                : "launch";
          const reply = local(`/runs/${r.id}/${path}`, "POST", {
            operationId: op(),
            hostId,
            workspaceId: r.workspaceId,
            ...(input.action === "message" ? { text: input.text } : {}),
          }) as { run: RunView };
          return line(reply.run, names);
        }
        case "send": {
          const to = find(input.run);
          if (!input.text?.trim()) return "(send needs text)";
          const from = input.from ? find(input.from).id : undefined;
          const reply = local(`/runs/${to.id}/send`, "POST", {
            hostId,
            workspaceId: to.workspaceId,
            text: input.text,
            ...(from ? { from } : {}),
          }) as { id: string; duplicate?: boolean };
          return reply.duplicate
            ? "(the same message was sent moments ago; not sent again)"
            : `Message queued for ${to.id.slice(0, 8)}; it arrives when that task finishes its turn.`;
        }
      }
    } catch (err) {
      return `(fleet ${input.action} failed: ${(err as Error).message})`;
    }
    return "(unknown action)";
  },
};

interface DraftInput {
  workspace?: string;
  text: string;
  agent?: "claude-code" | "codex-workspace";
}
export const fleetDraftTool: ToolDefinition<DraftInput, string> = {
  name: "fleet_draft",
  description:
    "Write a coding task for this Mac's Fleet as a draft. Nothing runs: the person reads it on the Fleet page or in " +
    "their needs-me list and starts it themselves. Use this when the person wants to review a task before it starts.",
  inputSchema: {
    type: "object",
    properties: {
      workspace: {
        type: "string",
        description: "Workspace name or id. Optional when there is one.",
      },
      text: { type: "string", description: "The task.", minLength: 1 },
      agent: { type: "string", enum: ["claude-code", "codex-workspace"] },
    },
    required: ["text"],
    additionalProperties: false,
  },
  async execute(input) {
    const fleet = await fleetOrNote();
    if (typeof fleet === "string") return fleet;
    const w = workspaceOf(fleet, input.workspace);
    if (!w) return "(which workspace? name one of the Fleet workspaces)";
    try {
      const reply = fleet.local(HOST_API + "/runs", "POST", {
        operationId: crypto.randomUUID(),
        hostId: fleet.host.localHostId(),
        workspaceId: w.id,
        text: input.text.slice(0, 16000),
        ...(input.agent ? { agent: input.agent } : {}),
        isolation: "worktree",
        draft: true,
        source: "lisa",
      }) as { run: RunView };
      return `Drafted task ${reply.run.id.slice(0, 8)} in ${w.name}. It waits for you to start it on the Fleet page.`;
    } catch (err) {
      return `(draft failed: ${(err as Error).message})`;
    }
  },
};
