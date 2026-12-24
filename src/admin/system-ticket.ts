/** Console tickets the server opens by itself, for money an operator must settle. */
import { appendAudit, consoleEnabled, mutateAdminState } from "./store.js";

/**
 * Open a high-priority ticket once: the same `id` never opens a second.
 * Returns false when it already exists. Without the console there is nowhere
 * to put it, so callers must log as well.
 */
export async function openSystemTicket(ticket: {
  id: string;
  uid?: string;
  title: string;
  note: string;
  actor: string;
  reason: string;
}): Promise<boolean> {
  if (!consoleEnabled()) return true;
  return mutateAdminState((state) => {
    if (state.tickets.some((t) => t.id === ticket.id)) return false;
    const at = Date.now();
    state.tickets = [
      ...state.tickets,
      {
        id: ticket.id,
        uid: ticket.uid ?? "",
        title: ticket.title,
        note: ticket.note,
        status: "open",
        priority: "high",
        assignee: "",
        createdAt: at,
        updatedAt: at,
      },
    ];
    appendAudit(state, {
      actor: ticket.actor,
      action: "ticket",
      target: ticket.id,
      reason: ticket.reason,
    });
    return true;
  });
}
