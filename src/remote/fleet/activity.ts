import { EventEmitter } from "node:events";

/**
 * This Mac's own Fleet runs, published for the rest of LISA (the agent roster,
 * the menu-bar island, Live Activity) the way managed agents are. Only the
 * backend's own host publishes; other instances (tests, a second ledger) do not.
 */
export interface FleetSessionView {
  id: string;
  agent: string;
  workspace: string;
  root: string;
  state: string;
  updatedAt: number;
  turns: number;
  tokens: number;
  pendingTool?: string;
}
export const fleetActivity = new EventEmitter();
let provider: (() => FleetSessionView[]) | undefined;
export function publishFleet(list: () => FleetSessionView[]) {
  provider = list;
}
export function listFleetSessions(): FleetSessionView[] {
  try {
    return provider?.() ?? [];
  } catch {
    return [];
  }
}
