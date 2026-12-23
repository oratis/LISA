/**
 * What a verified Stripe event does to balances
 * (docs/PLAN_WEB3_PAYMENTS_2026-12-22.md §4.4–4.6).
 *
 * The contract with the webhook route: returning means "handled, stop
 * retrying"; throwing means "not handled, deliver it again". Stripe retries a
 * live event for three days, so anything we could not determine — Stripe did
 * not answer the lookup, the credit has not landed yet, our store is down —
 * must throw. Treating "I could not find out" as "not ours" is how a refund
 * used to return the money while the credit stayed on the balance.
 */
import { logError, logInfo, logWarn, redactId } from "../log.js";
import { appendAudit, consoleEnabled, mutateAdminState } from "../admin/store.js";
import { recordFunnel } from "./funnel.js";
import { creditExternalTransaction, IapError, refundTransaction } from "./iap.js";
import { readPaymentDetails, recordPaymentDetails } from "./payment-details.js";
import {
  classifyStripeEvent,
  paymentMethodForIntent,
  sessionForPaymentIntent,
  stripeConfig,
  STRIPE_PACKS,
  type StripeConfig,
  type StripeEventSummary,
} from "./stripe.js";

const transactionIdFor = (sessionId: string): string => `stripe-${sessionId}`;

export async function applyStripeEvent(
  event: Record<string, unknown>,
  cfg: StripeConfig = stripeConfig(),
  fetchFn: typeof fetch = fetch,
): Promise<void> {
  const summary = classifyStripeEvent(event);
  switch (summary.kind) {
    case "credit":
      return credit(summary, cfg, fetchFn);
    case "refund":
      return clawBack(summary, cfg, fetchFn);
    case "partial_refund":
      // Clawing back the whole pack would take more than was refunded; a
      // partial refund is settled by an operator against the ledger.
      if (!summary.id) return;
      recordFunnel("refund", { props: { source: "stripe", partial: true } });
      logError(
        `[stripe] partial refund needs manual settlement: ${summary.refundedCents} of ${summary.amountCents} cents on payment ${redactId(summary.id)}`,
      );
      return;
    case "refund_update":
      return refundProgress(summary, cfg, fetchFn);
    case "ignore":
      return;
  }
}

async function credit(
  summary: StripeEventSummary,
  cfg: StripeConfig,
  fetchFn: typeof fetch,
): Promise<void> {
  const { uid, pack } = summary;
  if (!uid || !pack || !Object.hasOwn(STRIPE_PACKS, pack)) return;
  const transactionId = transactionIdFor(summary.id);
  let credited: number | null = null;
  try {
    credited = await creditExternalTransaction(
      uid,
      transactionId,
      `stripe.pack.${pack}`,
      STRIPE_PACKS[pack]!.faceMicroUSD,
    );
    logInfo(
      `[stripe] credited ${credited} micro-USD to ${redactId(uid)} (session ${redactId(summary.id)})`,
    );
  } catch (e) {
    // A replayed webhook is already credited; it may still lack its details.
    if (!(e instanceof IapError && e.code === "duplicate_transaction")) throw e;
  }
  const method = await noteMethod(transactionId, summary.paymentIntent, cfg, fetchFn);
  if (credited !== null)
    recordFunnel("purchase_credited", {
      uid,
      props: { source: "stripe", pack, ...(method ? { method } : {}) },
    });
}

/** Best effort: the credit has landed, and nothing here may undo that. */
async function noteMethod(
  transactionId: string,
  paymentIntent: string | undefined,
  cfg: StripeConfig,
  fetchFn: typeof fetch,
): Promise<string | undefined> {
  if (!paymentIntent) return undefined;
  try {
    const known = await readPaymentDetails(transactionId);
    if (known?.method) return known.method;
    const details = await paymentMethodForIntent(paymentIntent, cfg, fetchFn);
    if (!details) return undefined;
    await recordPaymentDetails(transactionId, details);
    return details.method;
  } catch (e) {
    logWarn(
      `[stripe] payment method not recorded for ${redactId(transactionId)}: ${(e as Error).message}`,
    );
    return undefined;
  }
}

interface OwnTransaction {
  transactionId: string;
  uid: string;
}

/**
 * The transaction a payment belongs to, or null when Stripe says it is not a
 * LISA pack (another product on the same Stripe account). Recognized by the
 * metadata every checkout carries, not by STRIPE_PACKS: a pack we stop selling
 * can still be refunded.
 */
async function transactionForPayment(
  paymentIntent: string,
  cfg: StripeConfig,
  fetchFn: typeof fetch,
): Promise<OwnTransaction | null> {
  const session = await sessionForPaymentIntent(paymentIntent, cfg, fetchFn);
  if (!session?.uid || !session.pack) return null;
  return { transactionId: transactionIdFor(session.id), uid: session.uid };
}

async function clawBack(
  summary: StripeEventSummary,
  cfg: StripeConfig,
  fetchFn: typeof fetch,
): Promise<void> {
  if (!summary.id) return;
  const own = await transactionForPayment(summary.id, cfg, fetchFn);
  if (!own) {
    logInfo(`[stripe] refund for a payment that is not a LISA pack ${redactId(summary.id)}`);
    return;
  }
  const undone = await refundTransaction(own.transactionId);
  // Our pack, but no credit yet: the refund overtook the payment event. Fail
  // so Stripe brings it back once the credit has landed.
  if (!undone) throw new Error(`refund arrived before its credit (${redactId(summary.id)})`);
  recordFunnel("refund", { uid: undone.uid, props: { source: "stripe", partial: false } });
  logInfo(`[stripe] refund: clawed back ${undone.microUSD} micro-USD from ${redactId(undone.uid)}`);
}

async function refundProgress(
  summary: StripeEventSummary,
  cfg: StripeConfig,
  fetchFn: typeof fetch,
): Promise<void> {
  const { id, refundId, refundState } = summary;
  if (!id || !refundId || !refundState) return;
  const own = await transactionForPayment(id, cfg, fetchFn);
  if (!own) return;
  const { transactionId } = own;
  if (refundState === "failed") await reportFailedRefund(own, refundId, summary.refundedCents);
  try {
    await recordPaymentDetails(transactionId, { refund: { id: refundId, state: refundState } });
  } catch (e) {
    logWarn(
      `[stripe] refund state not recorded for ${redactId(transactionId)}: ${(e as Error).message}`,
    );
  }
}

/**
 * The customer did not get their money, but `charge.refunded` may already have
 * clawed the credit back. Which way to make them whole — refund again another
 * way, or restore the credit — is an operator's decision, so this opens a
 * console ticket and never touches the balance.
 *
 * The ticket id comes from the refund id, so a redelivery cannot open a second.
 */
async function reportFailedRefund(
  { transactionId, uid }: OwnTransaction,
  refundId: string,
  cents: number | undefined,
): Promise<void> {
  const ticketId = `stripe-refund-${refundId}`;
  let isNew = true;
  if (consoleEnabled()) {
    isNew = await mutateAdminState((state) => {
      if (state.tickets.some((t) => t.id === ticketId)) return false;
      const at = Date.now();
      state.tickets = [
        ...state.tickets,
        {
          id: ticketId,
          uid,
          title: "Stripe 退款失败，需要人工处理",
          note:
            `交易 ${transactionId}，退款 ${refundId}` +
            (cents === undefined ? "" : `，金额 $${(cents / 100).toFixed(2)}`) +
            "。用户没有收到退款，但额度可能已经扣回。请在 Stripe 后台核实后，换一种方式退款，或在用户详情里补偿额度。",
          status: "open",
          priority: "high",
          assignee: "",
          createdAt: at,
          updatedAt: at,
        },
      ];
      appendAudit(state, {
        actor: "system:stripe",
        action: "ticket",
        target: ticketId,
        reason: "refund failed",
      });
      return true;
    });
  }
  if (!isNew) return;
  recordFunnel("refund_failed", { props: { source: "stripe" } });
  logError(
    `[stripe] refund failed and needs manual settlement: refund ${redactId(refundId)} on ${redactId(transactionId)}`,
  );
}
