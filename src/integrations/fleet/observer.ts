/**
 * Fleet observer: this Mac's own Fleet tasks in the orchestrator hub, so they
 * appear in the roster, the island and Live Activity next to observed CLIs.
 * Metadata only: agent, workspace, state, turn count, tokens, and the name of
 * a tool waiting for approval. Never a prompt or a result.
 */
import { EventEmitter } from "node:events";
import { registerIntegration } from "../registry.js";
import {
  fleetActivity,
  listFleetSessions,
  type FleetSessionView,
} from "../../remote/fleet/activity.js";
import type {
  AgentIntegrationConfig,
  AgentObserver,
  AgentSession,
  AgentSessionState,
} from "../types.js";

function state(s: string): AgentSessionState {
  if (["queued", "preparing", "running", "cancelling"].includes(s)) return "working";
  if (s === "approval" || s === "waiting") return "waiting";
  if (s === "failed") return "error";
  if (s === "completed" || s === "cancelled") return "done";
  return "unknown";
}

export function fleetSession(v: FleetSessionView): AgentSession {
  return {
    agent: "fleet",
    sessionId: v.id,
    project: `${v.agent} · ${v.workspace}`,
    cwd: v.root,
    state: state(v.state),
    stateReason:
      v.state === "approval"
        ? `approval: ${v.pendingTool ?? "tool"}`
        : v.state === "waiting"
          ? "turn finished"
          : v.state,
    lastMtime: v.updatedAt,
    activity: {
      turnCount: v.turns,
      lastTools: [],
      filesTouched: [],
      tokens: { input: v.tokens, output: 0 },
      ...(v.pendingTool ? { pendingPermission: v.pendingTool } : {}),
    },
  };
}

export class FleetObserver extends EventEmitter implements AgentObserver {
  readonly agent = "fleet";
  private emitFn: ((s: AgentSession) => void) | null = null;
  private readonly onUpdate = (v: FleetSessionView) => this.emitFn?.(fleetSession(v));
  async start(emit: (s: AgentSession) => void): Promise<void> {
    this.emitFn = emit;
    fleetActivity.on("update", this.onUpdate);
  }
  list(): AgentSession[] {
    return listFleetSessions().map(fleetSession);
  }
  async stop(): Promise<void> {
    fleetActivity.off("update", this.onUpdate);
    this.emitFn = null;
  }
}

registerIntegration("fleet", (_cfg: AgentIntegrationConfig) => new FleetObserver());
