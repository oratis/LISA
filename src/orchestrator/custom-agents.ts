/**
 * Custom agents: any terminal agent LISA does not ship an adapter for can be
 * described in a small file and then dispatched like a built-in one.
 *
 *   ~/.lisa/agents.d/<id>.json
 *   {
 *     "id": "my-agent",
 *     "label": "My Agent",
 *     "command": "my-agent",              // on PATH, or an absolute path
 *     "args": ["run", "--yes", "{task}"], // "{task}" is replaced by the task
 *     "strengths": ["tests", "shell"]     // optional, for capability routing
 *   }
 *
 * The task is passed as one argument in place of the element "{task}"; it is
 * never interpolated into a string or a shell, so a descriptor cannot turn a
 * task into a command line. Descriptors live in LISA's own home, which agents
 * cannot write.
 */
import fs from "node:fs";
import path from "node:path";
import { lisaHome } from "../paths.js";
import { DISPATCH_BACKENDS } from "./capabilities.js";

export interface CustomAgent {
  id: string;
  label: string;
  command: string;
  args: string[];
  strengths: string[];
  file: string;
}
export const TASK_PLACEHOLDER = "{task}";
const ID = /^[a-z][a-z0-9-]{1,31}$/;
const MAX_FILES = 32,
  MAX_SIZE = 16 * 1024;

export function customAgentsDir(home: string = lisaHome()) {
  return path.join(home, "agents.d");
}

/** Validate one descriptor; returns the reason it is unusable, or the agent. */
export function parseCustomAgent(data: unknown, file = ""): CustomAgent | string {
  if (!data || typeof data !== "object" || Array.isArray(data)) return "not an object";
  const d = data as Record<string, unknown>;
  if (typeof d.id !== "string" || !ID.test(d.id)) return "id must match " + ID.source;
  if (
    (DISPATCH_BACKENDS as readonly string[]).includes(d.id) ||
    d.id === "auto" ||
    d.id === "custom"
  )
    return `id "${d.id}" is reserved for a built-in agent`;
  if (
    typeof d.command !== "string" ||
    !d.command.trim() ||
    d.command.length > 512 ||
    d.command.includes("\0")
  )
    return "command must be a program name or absolute path";
  if (d.command.includes("/") && !path.isAbsolute(d.command))
    return "a command with a slash must be an absolute path";
  if (
    !Array.isArray(d.args) ||
    d.args.length > 32 ||
    !d.args.every((a) => typeof a === "string" && a.length <= 512 && !a.includes("\0"))
  )
    return "args must be up to 32 strings";
  const args = d.args as string[];
  if (args.filter((a) => a === TASK_PLACEHOLDER).length !== 1)
    return `args must contain "${TASK_PLACEHOLDER}" exactly once, as its own element`;
  if (args.some((a) => a !== TASK_PLACEHOLDER && a.includes(TASK_PLACEHOLDER)))
    return `"${TASK_PLACEHOLDER}" may not be part of a longer argument`;
  const strengths = Array.isArray(d.strengths)
    ? d.strengths.filter((s): s is string => typeof s === "string" && s.length <= 40).slice(0, 12)
    : [];
  const label = typeof d.label === "string" && d.label.trim() ? d.label.trim().slice(0, 64) : d.id;
  return { id: d.id, label, command: d.command, args, strengths, file };
}

/** Every usable descriptor, and the problems with the rest. */
export function loadCustomAgents(home: string = lisaHome()): {
  agents: CustomAgent[];
  problems: { file: string; reason: string }[];
} {
  const dir = customAgentsDir(home);
  let names: string[];
  try {
    names = fs
      .readdirSync(dir)
      .filter((n) => n.endsWith(".json"))
      .sort()
      .slice(0, MAX_FILES);
  } catch {
    return { agents: [], problems: [] };
  }
  const agents: CustomAgent[] = [],
    problems: { file: string; reason: string }[] = [];
  for (const name of names) {
    const file = path.join(dir, name);
    try {
      const stat = fs.lstatSync(file);
      if (!stat.isFile() || stat.size > MAX_SIZE) {
        problems.push({ file, reason: "not a regular file under 16 KiB" });
        continue;
      }
      const parsed = parseCustomAgent(JSON.parse(fs.readFileSync(file, "utf8")), file);
      if (typeof parsed === "string") problems.push({ file, reason: parsed });
      else if (agents.some((a) => a.id === parsed.id))
        problems.push({ file, reason: `duplicate id "${parsed.id}"` });
      else agents.push(parsed);
    } catch (err) {
      problems.push({ file, reason: "unreadable: " + (err as Error).message.slice(0, 80) });
    }
  }
  return { agents, problems };
}

export function customAgentArgv(agent: CustomAgent, task: string) {
  return { cmd: agent.command, args: agent.args.map((a) => (a === TASK_PLACEHOLDER ? task : a)) };
}
