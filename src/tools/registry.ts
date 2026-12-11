import type { ToolDefinition } from "../types.js";
import { memoryTool, restrictAutonomousMemory } from "../memory/tool.js";
import { memorySearchTool } from "../memory/search_tool.js";
import { adviseNowTool } from "./advise_now.js";
import { listAgentsTool } from "./list_agents.js";
import { inspectAgentTool } from "./inspect_agent.js";
import { repoDigestTool } from "./repo_digest.js";
import { reviewDiffTool } from "./review_diff.js";
import { runChecksTool } from "./run_checks.js";
import { prStatusTool } from "./pr_status.js";
import { dispatchAgentTool } from "./dispatch_agent.js";
import { fleetDraftTool, fleetTool } from "./fleet.js";
import { runOnPlanTool } from "./run_on_plan.js";
import { dispatchStatusTool } from "./dispatch_status.js";
import { scheduledDispatchTool } from "./scheduled_dispatch.js";
import { compareAgentsTool } from "./compare_agents.js";
import { githubLinkTool } from "./github_link.js";
import { githubTool } from "./github.js";
import { npmInfoTool } from "./npm_info.js";
import { mcpTool } from "./mcp.js";
import { signalAgentTool } from "./signal_agent.js";
import { agentRecapTool } from "./agent_recap.js";
import { provenanceTool } from "./provenance.js";
import { roomDecorateTool } from "./room_decorate.js";
import { skillManageTool } from "../skills/tool.js";
import {
  desireCloseTool,
  desireProgressTool,
  desireReviseTool,
  soulDiffTool,
  soulFeelTool,
  soulHistoryTool,
  soulJournalTool,
  soulObjectTool,
  soulPatchTool,
  soulReadTool,
} from "../soul/tools.js";
import { speakTool, transcribeTool } from "../voice/tool.js";
import { applyPatchTool } from "./apply_patch.js";
import { bashTool } from "./bash.js";
import { editTool } from "./edit.js";
import { grepTool } from "./grep.js";
import { lsTool } from "./ls.js";
import { readTool } from "./read.js";
import { redeployTool } from "./redeploy.js";
import { setMoodTool } from "./set_mood.js";
import { governCloudWebTools } from "./cloud_web.js";
import { webFetchTool } from "./web_fetch.js";
import { webSearchTool } from "./web_search.js";
import { takoapiTool } from "./takoapi.js";
import { writeTool } from "./write.js";
import { kbTools, restrictKbIngestToWatchlist } from "../kb/tool.js";
import { socialComposeTool } from "../sense/social/tool.js";
import { CLOUD_TASK_TOOL_NAMES, TASK_ENGINE_TOOL_NAMES, taskEngineTools } from "./task_index.js";

export interface ToolRegistryOptions {
  includeVoice?: boolean;
  /**
   * Extra tools merged into the registry — typically the approved
   * executable skills loaded from ~/.lisa/skills/<slug>/tool.js
   * (Phase 3.1). Conflicts (same .name as a builtin) are dropped with
   * a warning by the caller, not here.
   */
  extra?: ToolDefinition[];
}

export function buildToolRegistry(opts: ToolRegistryOptions = {}): ToolDefinition[] {
  const tools: ToolDefinition[] = [
    readTool,
    writeTool,
    editTool,
    applyPatchTool,
    bashTool,
    grepTool,
    lsTool,
    skillManageTool,
    memoryTool,
    memorySearchTool,
    setMoodTool,
    soulPatchTool,
    soulJournalTool,
    soulReadTool,
    soulFeelTool,
    soulHistoryTool,
    soulDiffTool,
    soulObjectTool,
    desireProgressTool,
    desireReviseTool,
    desireCloseTool,
    webFetchTool,
    webSearchTool,
    takoapiTool,
    redeployTool,
    // Orchestration (docs/ORCHESTRATOR_PLAN.md): observe → advise → dispatch → control.
    listAgentsTool,
    inspectAgentTool,
    repoDigestTool,
    reviewDiffTool,
    runChecksTool,
    prStatusTool,
    adviseNowTool,
    dispatchAgentTool,
    fleetTool,
    fleetDraftTool,
    runOnPlanTool,
    dispatchStatusTool,
    scheduledDispatchTool,
    compareAgentsTool,
    githubLinkTool,
    githubTool,
    npmInfoTool,
    mcpTool,
    socialComposeTool,
    signalAgentTool,
    agentRecapTool,
    provenanceTool,
    roomDecorateTool,
    // Personal knowledge base (docs/archive/plans/PLAN_KNOWLEDGE_BASE_v1.0.md):
    // kb_search / kb_read / kb_list (read) + kb_add / kb_write (jailed writes).
    ...kbTools,
    // Task Engine (W1): task_create / task_list / task_update / task_cancel / watch_create.
    ...taskEngineTools,
  ];
  if (opts.includeVoice) {
    tools.push(speakTool, transcribeTool);
  }
  if (opts.extra && opts.extra.length > 0) {
    const seen = new Set(tools.map((t) => t.name));
    for (const t of opts.extra) {
      if (seen.has(t.name)) continue; // builtin wins; caller logged the conflict
      tools.push(t);
      seen.add(t.name);
    }
  }
  tools.sort((a, b) => a.name.localeCompare(b.name));
  return tools;
}

export const READ_ONLY_TOOL_NAMES = new Set([
  "read",
  "grep",
  "ls",
  "memory_search",
  "soul_history",
  "soul_diff",
  "web_fetch",
  "web_search",
  "agent_recap",
  "kb_search",
  "kb_read",
  "kb_list",
  "kb_links",
]);

export function readOnlySubset(tools: ToolDefinition[]): ToolDefinition[] {
  return tools.filter((t) => READ_ONLY_TOOL_NAMES.has(t.name));
}

/**
 * Tools that must NOT be available to self-driven autonomous runs (desire
 * heartbeats, idle reflection / Reve). These runs execute unattended on a timer with
 * prompts that Lisa wrote herself — if an indirect prompt injection (e.g. via
 * web_fetch content) plants a malicious actionable desire, these are the tools
 * that would turn it into persistent code execution. Soul / memory / journal /
 * skill tools stay available: autonomous time is for self-work, not ops.
 *
 * User-defined heartbeat tasks (~/.lisa/heartbeat.json) keep the full toolset —
 * those prompts are authored by the user, same trust as typing into the REPL.
 *
 * Escape hatch: LISA_AUTONOMOUS_FULL_TOOLS=1 restores the old behavior.
 */
export const AUTONOMOUS_BLOCKED_TOOL_NAMES = new Set([
  "bash",
  "write",
  "edit",
  "apply_patch",
  "redeploy",
  "task",
  "dispatch_agent",
  "fleet",
  // A draft launches nothing, but it already makes the task's worktree and branch.
  "fleet_draft",
  "run_on_plan",
  "signal_agent",
  "scheduled_dispatch",
  "compare_agents",
  "run_checks",
  "github",
  "mcp",
  // Social drafts must originate in an attended user conversation. Publishing
  // is never model-visible, but unattended draft spam is still undesirable.
  "social_compose",
  // takoapi calls spend the user's TAKO_KEY and send data to a remote agent —
  // not something an unattended/remote-origin run should do on its own.
  "takoapi",
  // Unattended work must not create, edit or cancel unattended work.
  ...TASK_ENGINE_TOOL_NAMES,
]);

export function autonomousSubset(tools: ToolDefinition[]): ToolDefinition[] {
  if (process.env.LISA_AUTONOMOUS_FULL_TOOLS === "1") return tools;
  return (
    tools
      .filter((t) => !AUTONOMOUS_BLOCKED_TOOL_NAMES.has(t.name))
      // kb_ingest stays available to unattended runs, but only for domains on
      // the user's feeds.json watchlist (D3) — an injected prompt can't make an
      // idle run pull an arbitrary URL into the KB.
      .map(restrictKbIngestToWatchlist)
      .map(restrictAutonomousMemory)
  );
}

const DESIRE_REVIEW_TOOL_NAMES = new Set([
  "soul_read",
  "soul_journal",
  "desire_revise",
  "desire_progress_log",
  "desire_close",
  "web_search",
  "web_fetch",
]);

/**
 * Narrow, stateful capability boundary for the scheduled desire review.
 * Besides removing operational tools, it enforces the browsing budget in
 * code: one search and at most two fetches per review, regardless of prompt.
 */
export function desireReviewSubset(tools: ToolDefinition[]): ToolDefinition[] {
  let searches = 0;
  let fetches = 0;
  return tools
    .filter((tool) => DESIRE_REVIEW_TOOL_NAMES.has(tool.name))
    .map((tool) => {
      if (tool.name !== "web_search" && tool.name !== "web_fetch") return tool;
      const original = tool.execute.bind(tool);
      return {
        ...tool,
        execute: async (input: unknown, ctx: Parameters<ToolDefinition["execute"]>[1]) => {
          if (tool.name === "web_search") {
            if (searches >= 1) {
              throw new Error("desire review browsing budget exhausted: max 1 web_search");
            }
            searches++;
          } else {
            if (fetches >= 2) {
              throw new Error("desire review browsing budget exhausted: max 2 web_fetch");
            }
            fetches++;
          }
          return await original(input, ctx);
        },
      };
    });
}

/**
 * Tools that must NOT be reachable from remote-origin surfaces (IM channels:
 * Telegram / Discord / Slack / Feishu / iMessage / webhook) by default.
 * A channel message comes from whoever can reach the bot — with an empty
 * allow-list that can be anyone, and even with one it's a remote, replayable
 * surface. Mutating fs / shell / process-spawning / GitHub-writing tools turn
 * a single hostile message into local code execution, so they're off unless
 * the channel entry opts in with `"unsafeFullTools": true`.
 *
 * skill_manage is also blocked: a remotely planted skill becomes persistent
 * prompt material for later full-tool local sessions.
 */
export const REMOTE_BLOCKED_TOOL_NAMES = new Set([
  ...AUTONOMOUS_BLOCKED_TOOL_NAMES,
  "skill_manage",
  // dispatch_status surfaces the raw output of dispatched agents — read-only,
  // but richer content than the structural observers and not for remote-origin
  // (channel) callers. NOT autonomous-blocked: an autonomous run may read the
  // result of work it dispatched.
  "dispatch_status",
  // KB writes: a remote-origin message shouldn't silently add to the user's
  // knowledge base. NOT autonomous-blocked — idle/heartbeat reflection is
  // exactly where Lisa tends the wiki (kb_add/kb_write are path-jailed to ~/.lisa/kb).
  "kb_add",
  "kb_write",
  // kb_ingest additionally FETCHES a remote URL of the sender's choosing before
  // writing — doubly off-limits for remote surfaces. Deliberately NOT
  // autonomous-blocked: K-I constrains autonomous ingestion to the feeds.json
  // domain watchlist instead of a blanket ban.
  "kb_ingest",
]);

export function remoteSafeSubset(tools: ToolDefinition[]): ToolDefinition[] {
  return tools.filter((t) => !REMOTE_BLOCKED_TOOL_NAMES.has(t.name));
}

/**
 * Tools a managed agent must not get (`POST /api/agents/managed/start`, which
 * Lisa Pocket's "Delegate a task" calls). The phone sends the task only after
 * the user allowed the recipients in `/api/auth/config`. Each tool here hands
 * that task to an AI the list does not name, most of them without pausing for
 * approval:
 *  - coding CLIs under their own sign-in: dispatch_agent, run_on_plan,
 *    compare_agents, and scheduled_dispatch (unattended, later);
 *  - a running agent's input: signal_agent;
 *  - a TakoAPI remote agent: takoapi;
 *  - task, whose sub-agent closure holds the FULL toolset and so reaches all of
 *    the above.
 * A new tool that launches or feeds another agent belongs here too; the
 * subsets test fails for any builtin that calls launchAgent or addScheduled
 * without being listed.
 */
export const MANAGED_BLOCKED_TOOL_NAMES = new Set([
  "dispatch_agent",
  "signal_agent",
  "run_on_plan",
  "compare_agents",
  "scheduled_dispatch",
  "takoapi",
  "task",
]);

export function managedAgentSubset(tools: ToolDefinition[]): ToolDefinition[] {
  return tools.filter((t) => !MANAGED_BLOCKED_TOOL_NAMES.has(t.name));
}

/**
 * Tools exposed by the hosted multi-tenant edition.
 *
 * This is deliberately an allow-list rather than another block-list:
 * executable skills, plugin tools, MCP tools, and future builtins must never
 * become cloud capabilities merely because somebody forgot to add their name
 * to a deny-list. Every tool here resolves storage through the active
 * per-account Lisa home and does not execute a host process.
 *
 * `web_search` / `web_fetch` are the two exceptions to "does not reach out".
 * They are OFF unless the operator sets `LISA_CLOUD_WEB_TOOLS=1`, and then
 * admitted only as the governed hosted instances built by cloud_web.ts (SSRF
 * guard with pinned addresses, standard ports only, a deadline, per-tenant
 * hourly limits).
 * `cloudSafeSubset` performs that substitution itself, so no caller can obtain
 * the ungoverned local tools through the cloud allow-list.
 */
export const CLOUD_ALLOWED_TOOL_NAMES = new Set([
  "memory",
  "memory_search",
  "set_mood",
  "soul_patch",
  "soul_journal",
  "soul_read",
  "soul_feel",
  "soul_history",
  "soul_diff",
  "soul_object",
  "desire_progress_log",
  "desire_close",
  "kb_search",
  "kb_read",
  "kb_links",
  "kb_list",
  "kb_add",
  "kb_write",
  "web_fetch",
  "web_search",
]);

export function cloudSafeSubset(tools: ToolDefinition[]): ToolDefinition[] {
  // Both opt-ins keep their independent guards; neither exposes raw web tools.
  const tasksOn = process.env.LISA_CLOUD_TASKS === "1";
  return governCloudWebTools(
    tools.filter(
      (t) => CLOUD_ALLOWED_TOOL_NAMES.has(t.name) || (tasksOn && CLOUD_TASK_TOOL_NAMES.has(t.name)),
    ),
  );
}
