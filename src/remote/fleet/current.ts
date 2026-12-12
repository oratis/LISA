import type { FleetApi } from "./api.js";

/**
 * The backend's Fleet, once opened, for Lisa's own tools (the way the agent hub
 * is shared through current-hub). Undefined in a CLI process or before Fleet
 * has been opened.
 */
let current: FleetApi | undefined;
let opener: (() => Promise<FleetApi>) | undefined;
export function setCurrentFleet(api: FleetApi | undefined, open?: () => Promise<FleetApi>) {
  current = api;
  if (open) opener = open;
}
export async function getCurrentFleet(): Promise<FleetApi | undefined> {
  if (!current && opener) {
    try {
      current = await opener();
    } catch {
      return undefined;
    }
  }
  return current;
}
