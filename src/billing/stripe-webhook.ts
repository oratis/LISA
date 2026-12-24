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
import { openSystemTicket } from "../admin/system-ticket.js";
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

/**
 * How long a refund may wait for its credit. Stripe disables an endpoint that
 * keeps failing for days, which would lose every later payment, so one refund
 * whose credit never comes must become a ticket well before that.
 */
const REFUND_WAIT_MS = 24 * 3_600_000;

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
      return clawBack(summary, eventAgeMs(event), cfg, fetchFn);
    case "partial_refund":
      // Clawing back the whole pack would take more than was refunded; a
      // partial refund is settled by an operator against the ledger.
      if (!summary.id || !(await transactionForPayment(summary.id, cfg, fetchFn))) return;
      recordFunnel("refund", { props: { source: "stripe", partial: true } });
      logError(
        `[stripe] partial refund needs manual settlement: ${summary.refundedCents} of ${summary.amountCents} cents on payment ${redactId(summary.id)}`,
      );
      return;
    case "refund_update":
      return refundProgress(summary, cfg, fetchFn);
    case "dispute":
      return reportDispute(summary, cfg, fetchFn);
    case "ignore":
      return;
  }
}

/** 0 when Stripe did not date the event, so an undated one is never given up on. */
function eventAgeMs(event: Record<string, unknown>): number {
  return typeof event.created === "number" ? Date.now() - event.created * 1000 : 0;
}

async function credit(
  summary: StripeEventSummary,
  cfg: StripeConfig,
  fetchFn: typeof fetch,
): Promise<void> {
  const { uid, pack } = summary;
  if (!uid || !pack) return;
  const transactionId = transactionIdFor(summary.id);
  if (!Object.hasOwn(STRIPE_PACKS, pack)) {
    // Our checkout, but a pack this build no longer sells: they paid, so say so.
    await reportForSettlement({
      id: `stripe-unknown-pack-${summary.id}`,
      uid,
      title: "Stripe 付款未入账：未知的充值包",
      note: `交易 ${transactionId} 已付款，但充值包 ${pack} 已不再销售，系统没有入账。请核实后在用户详情里补偿额度，或在 Stripe 后台退款。`,
      reason: "paid for an unknown pack",
    });
    return;
  }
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
  ageMs: number,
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
  if (!undone) {
    if (ageMs < REFUND_WAIT_MS)
      throw new Error(`refund arrived before its credit (${redactId(summary.id)})`);
    await reportForSettlement({
      id: `stripe-refund-uncredited-${own.transactionId}`,
      uid: own.uid,
      title: "Stripe 已退款，但这笔付款从未入账",
      note: `交易 ${own.transactionId} 已全额退款，系统里没有对应的入账，余额未变。如果之后又收到这笔付款的入账，需要手工扣回。请在 Stripe 后台查看付款事件为什么没有送达。`,
      reason: "refund without a credit",
    });
    return;
  }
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
  if (refundState === "failed") await reportFailedRefund(own, refundId, summary);
  try {
    await recordPaymentDetails(transactionId, { refund: { id: refundId, state: refundState } });
  } catch (e) {
    logWarn(
      `[stripe] refund state not recorded for ${redactId(transactionId)}: ${(e as Error).message}`,
    );
  }
}

/**
 * Money only an operator can settle: a ticket, and an error log for deployments
 * without the console. The ticket id comes from the Stripe object, so a
 * redelivery cannot open a second. Never touches a balance.
 */
async function reportForSettlement(ticket: {
  id: string;
  uid: string;
  title: string;
  note: string;
  reason: string;
}): Promise<boolean> {
  const isNew = await openSystemTicket({ ...ticket, actor: "system:stripe" });
  if (isNew) logError(`[stripe] needs manual settlement: ${ticket.reason} (${ticket.id})`);
  return isNew;
}

const dollars = (cents: number | undefined): string =>
  cents === undefined ? "" : `，金额 $${(cents / 100).toFixed(2)}`;

/**
 * The customer did not get their money, but `charge.refunded` may already have
 * clawed the credit back. Which way to make them whole — refund again another
 * way, or restore the credit — is an operator's decision.
 */
async function reportFailedRefund(
  { transactionId, uid }: OwnTransaction,
  refundId: string,
  { refundedCents, failureReason }: StripeEventSummary,
): Promise<void> {
  const disputed = failureReason === "charge_for_pending_refund_disputed";
  const isNew = await reportForSettlement({
    id: `stripe-refund-${refundId}`,
    uid,
    title: "Stripe 退款失败，需要人工处理",
    note:
      `交易 ${transactionId}，退款 ${refundId}${dollars(refundedCents)}` +
      (failureReason ? `，原因 ${failureReason}` : "") +
      "。用户没有收到退款，但额度可能已经扣回。" +
      (disputed
        ? "这笔付款正在争议中：只在 Stripe 后台处理争议，不要另外退款，否则会付两次。"
        : "请在 Stripe 后台核实后二选一：换一种方式退款，或在用户详情里补偿额度。补偿后不要再退款，系统不会再次扣回。"),
    reason: "refund failed",
  });
  if (isNew) recordFunnel("refund_failed", { props: { source: "stripe" } });
}

/**
 * A chargeback takes the money but leaves the credit. It can still be won, so
 * the balance waits for an operator.
 */
async function reportDispute(
  summary: StripeEventSummary,
  cfg: StripeConfig,
  fetchFn: typeof fetch,
): Promise<void> {
  const { id, disputeId, refundedCents } = summary;
  if (!id || !disputeId) return;
  const own = await transactionForPayment(id, cfg, fetchFn);
  if (!own) return;
  await reportForSettlement({
    id: `stripe-dispute-${disputeId}`,
    uid: own.uid,
    title: "Stripe 付款被拒付，需要处理争议",
    note: `交易 ${own.transactionId}，争议 ${disputeId}${dollars(refundedCents)}。款项已被暂扣，用户的额度没有变化。请在 Stripe 后台限期内回应；如果败诉，再决定是否暂停账户。不要另外退款。`,
    reason: "payment disputed",
  });
}
