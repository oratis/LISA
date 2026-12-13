/**
 * One queue of what is waiting on the person, gathered from every place an
 * agent can stop for them: Fleet task approvals and finished turns, Warden's
 * approval inbox, Task Engine runs held for approval, and observed coding
 * sessions waiting for input.
 *
 * Order is fixed so the top of the list is always the next thing to do:
 * needs-me first (an approval or a question), then failures, then work that
 * finished and was not looked at, then what is still running.
 */
export type NeedsMeRank = "needs-me" | "failed" | "done" | "running";
export interface NeedsMeItem {
  source: "fleet" | "warden" | "task" | "session";
  id: string;
  title: string;
  detail: string;
  rank: NeedsMeRank;
  at: number;
  /** Where a page can take the person to act on it. */
  link: string;
}
const ORDER: Record<NeedsMeRank, number> = { "needs-me": 0, failed: 1, done: 2, running: 3 };

export interface FleetRunSummary {
  id: string;
  workspaceId: string;
  state: string;
  agent: string;
  updatedAt: number;
  approval?: { tool: string } | null;
  title?: string;
}
export interface SessionSummary {
  agent: string;
  sessionId: string;
  project?: string;
  state: string;
  stateReason?: string;
  lastMtime?: number;
}
export interface WardenSummary {
  id: string;
  tool: string;
  preview: string;
  at: string;
}
export interface TaskSummary {
  id: string;
  title: string;
  state: string;
  updatedAt: number;
}

export function collectNeedsMe(input: {
  fleet?: readonly FleetRunSummary[];
  sessions?: readonly SessionSummary[];
  warden?: readonly WardenSummary[];
  tasks?: readonly TaskSummary[];
  /** Runs finished longer ago than this are not listed (default a day). */
  doneWithinMs?: number;
  now?: number;
}): NeedsMeItem[] {
  const now = input.now ?? Date.now();
  const recent = now - (input.doneWithinMs ?? 86_400_000);
  const items: NeedsMeItem[] = [];
  for (const r of input.fleet ?? []) {
    const rank: NeedsMeRank | null =
      r.state === "approval" ||
      r.state === "waiting" ||
      r.state === "unknown" ||
      r.state === "draft"
        ? "needs-me"
        : r.state === "failed"
          ? "failed"
          : r.state === "completed"
            ? "done"
            : ["queued", "preparing", "running", "cancelling"].includes(r.state)
              ? "running"
              : null;
    if (!rank || ((rank === "failed" || rank === "done") && r.updatedAt < recent)) continue;
    items.push({
      source: "fleet",
      id: r.id,
      title: r.title || r.agent,
      detail:
        r.state === "approval"
          ? `approval · ${r.approval?.tool ?? "tool"}`
          : r.state === "waiting"
            ? "turn finished · waiting for you"
            : r.state === "unknown"
              ? "interrupted · check the outcome"
              : r.state === "draft"
                ? "draft · start it when ready"
                : r.state,
      rank,
      at: r.updatedAt,
      link: "/fleet#run=" + encodeURIComponent(r.id),
    });
  }
  for (const w of input.warden ?? [])
    items.push({
      source: "warden",
      id: w.id,
      title: w.tool,
      detail: "approval · " + w.preview.slice(0, 120),
      rank: "needs-me",
      at: Date.parse(w.at) || now,
      link: "/#warden/" + encodeURIComponent(w.id),
    });
  for (const t of input.tasks ?? []) {
    const rank: NeedsMeRank | null =
      t.state === "awaiting_approval" || t.state === "awaiting_input"
        ? "needs-me"
        : t.state === "failed"
          ? "failed"
          : t.state === "running"
            ? "running"
            : null;
    if (!rank || (rank === "failed" && t.updatedAt < recent)) continue;
    items.push({
      source: "task",
      id: t.id,
      title: t.title,
      detail: t.state.replace(/_/g, " "),
      rank,
      at: t.updatedAt,
      link: "/#tasks/" + encodeURIComponent(t.id),
    });
  }
  for (const s of input.sessions ?? []) {
    const rank: NeedsMeRank | null =
      s.state === "waiting" ? "needs-me" : s.state === "error" ? "failed" : null;
    if (!rank) continue;
    items.push({
      source: "session",
      id: s.agent + "/" + s.sessionId,
      title: `${s.agent}${s.project ? " · " + s.project : ""}`,
      detail: s.stateReason || s.state,
      rank,
      at: s.lastMtime ?? now,
      link:
        "/#control/session/" + encodeURIComponent(s.agent) + "/" + encodeURIComponent(s.sessionId),
    });
  }
  return items.sort((a, b) => ORDER[a.rank] - ORDER[b.rank] || b.at - a.at);
}
