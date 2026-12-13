/**
 * Durable task + run storage.
 *
 *   <lisaHome>/tasks/<id>.json                    one task
 *   <lisaHome>/tasks/runs/<taskId>/<runId>.jsonl  one run: append-only checkpoints
 *   <lisaHome>/tasks/.locks/<id>.lock             per-task write lock (short-held)
 *
 * Every path goes through lisaHome(), so inside a cloud request scope the same
 * code reads and writes that tenant's subtree and nothing else.
 *
 * Failure rules:
 *   - writes are atomic (temp file + rename), read-modify-write holds a
 *     cross-process link() lock, so the web server and the launchd heartbeat
 *     CLI can both touch a task without losing an update;
 *   - a task file that does not parse or validate is renamed to `.corrupt` and
 *     skipped — one bad file never stops the scheduler;
 *   - a task written by a NEWER build is left alone and skipped (not
 *     quarantined): downgrading must not destroy data;
 *   - a run log's torn last line (crash mid-append) is ignored.
 */
import { randomBytes } from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { randomBytes as randomSuffix } from "node:crypto";
import { pathExists } from "../fs-utils.js";
import { lisaHome } from "../paths.js";
import { withFileLock } from "../soul/lock.js";
import { parseConfirmation } from "./confirmation.js";
import { envelopeProblem, withKnownCategories } from "./envelope.js";
import { validateSchedule } from "./schedule.js";
import type { StoredMessage } from "../types.js";
import {
  DEFAULT_TASK_BUDGET,
  isSafeId,
  MAX_RUNS_PER_TASK,
  TASK_HOSTS,
  TASK_KINDS,
  TASK_NOTIFY,
  TASK_SCHEMA_VERSION,
  type Task,
  type TaskRun,
  type TaskState,
} from "./types.js";

export function tasksDir(): string {
  return path.join(lisaHome(), "tasks");
}

function taskFile(id: string): string {
  return path.join(tasksDir(), `${id}.json`);
}

function runsDir(taskId: string): string {
  return path.join(tasksDir(), "runs", taskId);
}

function runFile(taskId: string, runId: string): string {
  return path.join(runsDir(taskId), `${runId}.jsonl`);
}

function taskLockPath(id: string): string {
  return path.join(tasksDir(), ".locks", `${id}.lock`);
}

export function newTaskId(): string {
  return `t_${randomBytes(6).toString("hex")}`;
}

export function newRunId(): string {
  return `r_${randomBytes(8).toString("hex")}`;
}

const TASK_STATES: readonly TaskState[] = [
  "draft",
  "scheduled",
  "queued",
  "running",
  "awaiting_approval",
  "awaiting_input",
  "succeeded",
  "failed",
  "cancelled",
  "expired",
  "paused",
];

// ── schema migration ──

/**
 * Migrations from version N to N+1, indexed by N. Empty today (v1 is the first
 * schema); add an entry here — never edit a shipped one — when the shape changes.
 */
const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {};

type Parsed = { ok: true; task: Task } | { ok: false; reason: "corrupt" | "newer" };

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Validate + migrate a parsed task file. Exported for tests. */
export function parseTask(raw: unknown, expectedId?: string): Parsed {
  if (!isObject(raw)) return { ok: false, reason: "corrupt" };
  let obj = raw;
  let version = typeof obj.version === "number" ? obj.version : NaN;
  if (!Number.isInteger(version) || version < 1) return { ok: false, reason: "corrupt" };
  if (version > TASK_SCHEMA_VERSION) return { ok: false, reason: "newer" };
  while (version < TASK_SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return { ok: false, reason: "corrupt" };
    obj = step(obj);
    version++;
    obj.version = version;
  }

  const budget = isObject(obj.budget) ? obj.budget : null;
  const origin = isObject(obj.origin) ? obj.origin : null;
  const valid =
    isSafeId(obj.id) &&
    (expectedId === undefined || obj.id === expectedId) &&
    (obj.owner === null || typeof obj.owner === "string") &&
    TASK_KINDS.includes(obj.kind as Task["kind"]) &&
    typeof obj.title === "string" &&
    typeof obj.instruction === "string" &&
    origin !== null &&
    typeof origin.kind === "string" &&
    TASK_HOSTS.includes(obj.host as Task["host"]) &&
    budget !== null &&
    typeof budget.tokens === "number" &&
    typeof budget.wallclockMs === "number" &&
    typeof budget.maxToolCalls === "number" &&
    TASK_NOTIFY.includes(obj.notify as Task["notify"]) &&
    TASK_STATES.includes(obj.state as TaskState) &&
    typeof obj.enabled === "boolean" &&
    typeof obj.createdAt === "number" &&
    typeof obj.updatedAt === "number" &&
    (obj.schedule === undefined ||
      (isObject(obj.schedule) && typeof obj.schedule.expr === "string")) &&
    (obj.trigger === undefined || (isObject(obj.trigger) && typeof obj.trigger.kind === "string"));
  if (!valid) return { ok: false, reason: "corrupt" };

  const task = obj as unknown as Task;
  // Tolerate hand-edited files that dropped a defaulted field.
  if (typeof task.createdDisabled !== "boolean") task.createdDisabled = false;
  if (typeof task.authFailureCount !== "number") task.authFailureCount = 0;
  if (!Array.isArray(task.runs)) task.runs = [];
  task.runs = task.runs.filter(isSafeId);
  // A confirmation of the wrong shape is dropped: it could only ever grant.
  if (task.envelopeConfirmation !== undefined) {
    const confirmation = parseConfirmation(task.envelopeConfirmation);
    if (confirmation) task.envelopeConfirmation = confirmation;
    else delete task.envelopeConfirmation;
  }
  // A category Warden does not know — the free-form labels ("web", "mail")
  // task files from before #422 carry — pre-approves nothing: it is dropped,
  // and the task loads as it was (#422 review P2-b).
  if (task.envelope !== undefined) task.envelope = withKnownCategories(task.envelope);
  // A tool name or target that is not printable (a hand-edited file, one
  // written before they were checked) is not something the user can be shown
  // faithfully: it confirms nothing and the task loads switched off, saying
  // why (#422 review NEW-1).
  const envelopeIssue = envelopeProblem(task.envelope);
  if (envelopeIssue) {
    delete task.envelopeConfirmation;
    if (!task.activeRunId) {
      task.enabled = false;
      task.state = "paused";
      task.pausedReason = `envelope cannot be used: ${envelopeIssue}`.slice(0, 300);
      delete task.nextRunAt;
    }
  }
  // A schedule that cannot be computed (a hand-edited zone, an expression from
  // a newer build) must never reach the scheduler as a live task: it loads
  // switched off, saying why. Nothing is written until the user fixes it.
  if (task.schedule) {
    const problem = validateSchedule(task.schedule, { kind: task.kind });
    if (problem && !task.activeRunId) {
      task.enabled = false;
      task.state = "paused";
      task.pausedReason = `schedule cannot be used: ${problem}`.slice(0, 300);
      delete task.nextRunAt;
    }
  }
  return { ok: true, task };
}

async function quarantine(file: string): Promise<void> {
  // Keep the bytes for the user (and a timestamp so a second corruption of the
  // same id does not overwrite the first), get it out of the scheduler's way.
  const dest = `${file}.${Date.now()}.corrupt`;
  await fsp.rename(file, dest).catch(() => {});
}

async function readTaskFile(id: string): Promise<Task | null> {
  const file = taskFile(id);
  let text: string;
  try {
    text = await fsp.readFile(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    await quarantine(file);
    return null;
  }
  const parsed = parseTask(raw, id);
  if (parsed.ok) return parsed.task;
  if (parsed.reason === "corrupt") await quarantine(file);
  return null;
}

/**
 * The task (or the whole home it lived in) is gone. Thrown by every write that
 * would otherwise have to re-create a directory: a run in flight when its task
 * or its account is deleted must stop, not put the data back.
 */
export class TaskGoneError extends Error {
  constructor(what: string) {
    super(`${what} no longer exists`);
    this.name = "TaskGoneError";
  }
}

function gone(e: unknown, what: string): never {
  if ((e as NodeJS.ErrnoException)?.code === "ENOENT") throw new TaskGoneError(what);
  throw e;
}

/** mkdir, one level, tolerating "already there". Never recursive. */
async function mkdirOne(dir: string, what: string): Promise<void> {
  try {
    await fsp.mkdir(dir);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return;
    gone(e, what);
  }
}

/**
 * Atomic write that never creates a directory. Used for everything except
 * creating a task: only an explicit create may bring `tasks/` into being.
 */
export async function writeInPlace(file: string, content: string, what: string): Promise<void> {
  const tmp = `${file}.${randomSuffix(6).toString("hex")}.tmp`;
  try {
    await fsp.writeFile(tmp, content, "utf8");
    await fsp.rename(tmp, file);
  } catch (e) {
    await fsp.rm(tmp, { force: true }).catch(() => {});
    gone(e, what);
  }
}

async function writeTaskFile(task: Task): Promise<void> {
  await writeInPlace(taskFile(task.id), JSON.stringify(task, null, 2), `task ${task.id}`);
}

/** Take a task's write lock without the lock helper re-creating a deleted home. */
async function withTaskLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
  await mkdirOne(path.dirname(taskLockPath(id)), "the tasks directory");
  return await withFileLock(taskLockPath(id), fn, { createDir: false });
}

// ── tasks ──

export async function getTask(id: string): Promise<Task | null> {
  if (!isSafeId(id)) return null;
  return await readTaskFile(id);
}

/** Every readable task, oldest first. Corrupt files are quarantined on the way. */
export async function listTasks(): Promise<Task[]> {
  return (await listTasksWithStatus()).tasks;
}

/** Surfaces partial reads to the owner queue and API without changing listTasks callers. */
export async function listTasksWithStatus(): Promise<{ tasks: Task[]; incomplete: boolean }> {
  let incomplete = false;
  let names: string[];
  try {
    names = await fsp.readdir(tasksDir());
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { tasks: [], incomplete: false };
    throw e;
  }
  const out: Task[] = [];
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    const id = name.slice(0, -".json".length);
    if (!isSafeId(id)) continue;
    try {
      const task = await readTaskFile(id);
      if (task) out.push(task);
      else incomplete = true;
    } catch {
      incomplete = true;
    }
  }
  out.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  return { tasks: out, incomplete };
}

export type NewTask = Pick<Task, "kind" | "title" | "instruction" | "origin"> &
  Partial<
    Pick<
      Task,
      | "owner"
      | "host"
      | "schedule"
      | "trigger"
      | "envelope"
      | "budget"
      | "notify"
      | "enabled"
      | "createdDisabled"
      | "state"
      | "nextRunAt"
      | "goalMilestones"
      | "goalNextReviewAt"
    >
  > & { id?: string };

export async function createTask(input: NewTask, now = Date.now()): Promise<Task> {
  const id = input.id ?? newTaskId();
  if (!isSafeId(id)) throw new Error(`invalid task id: ${id}`);
  // Every way a task comes into being (the API, the tools, the migration) gets
  // the same envelope check; unknown categories are dropped, not refused.
  const envelope = input.envelope === undefined ? undefined : withKnownCategories(input.envelope);
  const envelopeIssue = envelopeProblem(envelope);
  if (envelopeIssue) throw new Error(envelopeIssue);
  if (input.schedule) {
    const issue = validateSchedule(input.schedule, { kind: input.kind });
    if (issue) throw new Error(issue);
  }
  const enabled = input.enabled ?? false;
  const task: Task = {
    id,
    version: TASK_SCHEMA_VERSION,
    owner: input.owner ?? null,
    kind: input.kind,
    title: input.title,
    instruction: input.instruction,
    origin: input.origin,
    host: input.host ?? "any",
    ...(input.schedule ? { schedule: input.schedule } : {}),
    ...(input.trigger ? { trigger: input.trigger } : {}),
    ...(envelope ? { envelope } : {}),
    budget: input.budget ?? { ...DEFAULT_TASK_BUDGET },
    notify: input.notify ?? (input.kind === "watcher" ? "on_hit" : "always"),
    state: input.state ?? (enabled ? "scheduled" : "draft"),
    enabled,
    createdDisabled: input.createdDisabled ?? !enabled,
    createdAt: now,
    updatedAt: now,
    ...(enabled ? { enabledAt: now } : {}),
    ...(input.nextRunAt !== undefined ? { nextRunAt: input.nextRunAt } : {}),
    ...(input.goalMilestones ? { goalMilestones: input.goalMilestones } : {}),
    ...(input.goalNextReviewAt !== undefined ? { goalNextReviewAt: input.goalNextReviewAt } : {}),
    authFailureCount: 0,
    runs: [],
  };
  // Creating a task is the one operation allowed to bring the directories into being.
  await fsp.mkdir(path.join(tasksDir(), "runs"), { recursive: true });
  await withTaskLock(id, async () => {
    // Exclusive create: an id collision (or a replayed migration) must not
    // silently overwrite an existing task. The check and the atomic write are
    // both under the per-id lock, so a reader never sees a half-made file.
    if (await pathExists(taskFile(id))) throw new Error(`task ${id} already exists`);
    await writeTaskFile(task);
  });
  return task;
}

/**
 * Read-modify-write one task under its cross-process lock. `mutate` edits the
 * task in place (or returns a replacement); returning `false` aborts the write.
 * Resolves to the stored task, or null when it does not exist.
 */
export async function updateTask(
  id: string,
  mutate: (task: Task) => void | false | Task,
  now = Date.now(),
): Promise<Task | null> {
  if (!isSafeId(id)) return null;
  // Checked before the lock: a deleted task (or home) is not locked, and so
  // nothing is created for it.
  if (!(await pathExists(taskFile(id)))) return null;
  return await withTaskLock(id, async () => {
    const current = await readTaskFile(id);
    if (!current) return null;
    const result = mutate(current);
    if (result === false) return current;
    const next = result ?? current;
    next.id = id; // the id is the filename; it is not editable
    next.version = TASK_SCHEMA_VERSION;
    next.updatedAt = now;
    await writeTaskFile(next);
    return next;
  });
}

/**
 * Rewrite a task file's JSON under the task's lock, without validating it:
 * the user-initiated forget, which edits content fields only and must reach
 * every file listTasks would read. `fn` returns the new value, or null to
 * leave the file as it is. True when the file was rewritten.
 */
export async function rewriteTaskJson(
  id: string,
  fn: (value: unknown) => unknown,
): Promise<boolean> {
  if (!isSafeId(id) || !(await pathExists(taskFile(id)))) return false;
  return await withTaskLock(id, async () => {
    let value: unknown;
    try {
      value = JSON.parse(await fsp.readFile(taskFile(id), "utf8"));
    } catch {
      return false;
    }
    const next = fn(value);
    if (next === null) return false;
    await writeInPlace(taskFile(id), JSON.stringify(next, null, 2), `task ${id}`);
    return true;
  });
}

/** Remove a task and its run logs. True when the task existed. */
export async function deleteTask(id: string): Promise<boolean> {
  if (!isSafeId(id)) return false;
  if (!(await pathExists(taskFile(id)))) return false;
  return await withTaskLock(id, async () => {
    try {
      await fsp.unlink(taskFile(id));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw e;
    }
    await fsp.rm(runsDir(id), { recursive: true, force: true });
    return true;
  });
}

// ── runs ──

export interface RunEvent {
  type:
    "tool_call" | "tool_result" | "replayed" | "denied" | "info" | "error" | "resume" | "approval";
  toolName?: string;
  summary?: string;
  isError?: boolean;
}

type RunRecord =
  | { t: "run"; at: number; run: TaskRun }
  | { t: "msg"; at: number; message: StoredMessage }
  | { t: "event"; at: number; event: RunEvent }
  /** Discard every message after the first `keep` (resume drops a torn turn). */
  | { t: "reset"; at: number; keep: number };

export interface LoadedRun {
  run: TaskRun;
  messages: StoredMessage[];
  events: Array<RunEvent & { at: number }>;
}

async function appendRecord(taskId: string, runId: string, rec: RunRecord): Promise<void> {
  if (!isSafeId(taskId) || !isSafeId(runId)) throw new Error("invalid task/run id");
  // Each record is written as "\n<json>\n". The leading newline terminates a
  // torn tail left by a crash mid-append, so the record that follows it is
  // never glued onto the fragment and lost with it (readers skip blank lines).
  // No mkdir: if the run's directory is gone, so is the task.
  try {
    await fsp.appendFile(runFile(taskId, runId), `\n${JSON.stringify(rec)}\n`, "utf8");
  } catch (e) {
    gone(e, `task ${taskId}`);
  }
}

/** Start a run: write its first checkpoint and link it from the task. */
export async function createRun(
  taskId: string,
  init: Partial<Pick<TaskRun, "id" | "input" | "state" | "trigger" | "inheritedTaint">> = {},
  now = Date.now(),
  opts: { seal?: (run: TaskRun) => void } = {},
): Promise<TaskRun> {
  if (init.id !== undefined && !isSafeId(init.id)) throw new Error(`invalid run id: ${init.id}`);
  const run: TaskRun = {
    id: init.id ?? newRunId(),
    taskId,
    startedAt: now,
    state: init.state ?? "running",
    tokens: { in: 0, out: 0 },
    toolCalls: 0,
    executedDigests: {},
    // Who started it is in the FIRST record: nothing that fails later can lose it.
    ...(init.trigger !== undefined ? { trigger: init.trigger } : {}),
    ...(init.trigger === "manual" ? { manual: true } : {}),
    ...(init.input !== undefined ? { input: init.input } : {}),
    // …and so is a taint it inherited: a resumed run can never start clean.
    ...(init.inheritedTaint === true ? { inheritedTaint: true } : {}),
  };
  // The runner seals the record's taint (seal.ts) from the first record on.
  opts.seal?.(run);
  // The run's directory is made only for a task that exists, one level at a time.
  if (!(await pathExists(taskFile(taskId)))) throw new TaskGoneError(`task ${taskId}`);
  await mkdirOne(path.join(tasksDir(), "runs"), "the tasks directory");
  await mkdirOne(runsDir(taskId), `task ${taskId}`);
  await appendRecord(taskId, run.id, { t: "run", at: now, run });
  let dropped: string[] = [];
  await updateTask(
    taskId,
    (task) => {
      if (task.runs.includes(run.id)) return false;
      task.runs.push(run.id);
      if (task.runs.length > MAX_RUNS_PER_TASK) {
        dropped = task.runs.splice(0, task.runs.length - MAX_RUNS_PER_TASK);
      }
    },
    now,
  );
  for (const old of dropped) {
    await fsp.rm(runFile(taskId, old), { force: true }).catch(() => {});
  }
  return run;
}

/** Persist the run's current state. Called after every tool call. */
export async function checkpointRun(run: TaskRun, now = Date.now()): Promise<void> {
  await appendRecord(run.taskId, run.id, { t: "run", at: now, run });
}

export async function appendRunMessage(
  taskId: string,
  runId: string,
  message: StoredMessage,
  now = Date.now(),
): Promise<void> {
  await appendRecord(taskId, runId, { t: "msg", at: now, message });
}

export async function appendRunEvent(
  taskId: string,
  runId: string,
  event: RunEvent,
  now = Date.now(),
): Promise<void> {
  await appendRecord(taskId, runId, { t: "event", at: now, event });
}

export async function resetRunMessages(
  taskId: string,
  runId: string,
  keep: number,
  now = Date.now(),
): Promise<void> {
  await appendRecord(taskId, runId, { t: "reset", at: now, keep });
}

export async function loadRun(taskId: string, runId: string): Promise<LoadedRun | null> {
  if (!isSafeId(taskId) || !isSafeId(runId)) return null;
  let text: string;
  try {
    text = await fsp.readFile(runFile(taskId, runId), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
  let run: TaskRun | null = null;
  let messages: StoredMessage[] = [];
  const events: LoadedRun["events"] = [];
  for (const line of text.split("\n")) {
    if (!line) continue;
    let rec: RunRecord;
    try {
      rec = JSON.parse(line) as RunRecord;
    } catch {
      continue; // torn write — the checkpoint before it is still good
    }
    if (rec.t === "run" && isObject(rec.run)) run = rec.run;
    else if (rec.t === "msg" && isObject(rec.message)) messages.push(rec.message);
    else if (rec.t === "event" && isObject(rec.event)) events.push({ ...rec.event, at: rec.at });
    else if (rec.t === "reset" && Number.isInteger(rec.keep))
      messages = messages.slice(0, rec.keep);
  }
  if (!run || run.id !== runId || run.taskId !== taskId) return null;
  if (!isObject(run.executedDigests)) run.executedDigests = {};
  return { run, messages, events };
}

/** The task's runs, newest first, without their message history. */
export async function listRuns(task: Task): Promise<TaskRun[]> {
  const out: TaskRun[] = [];
  for (const runId of [...task.runs].reverse()) {
    const loaded = await loadRun(task.id, runId).catch(() => null);
    if (loaded) out.push(loaded.run);
  }
  return out;
}
