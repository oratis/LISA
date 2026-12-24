/**
 * Stripe top-up — the DESKTOP/WEB purchase path
 * (docs/PLAN_ACCOUNTS_BILLING_v1.0.md §8 B7 follow-up, milestone B8c).
 *
 * Same packs and face values as the IAP consumables, sold through Stripe
 * Checkout with zero Apple involvement. The iOS app NEVER links here (App
 * Store 3.1.1 anti-steering hygiene outside the US); entry points are the web
 * /account page and the website.
 *
 * Flow: POST /api/billing/stripe/checkout (account session) → hosted Checkout
 * → Stripe webhook `checkout.session.completed` with `payment_status: "paid"`
 * (or, for a delayed payment method, `checkout.session.async_payment_succeeded`)
 * → credit through the SAME global transaction index the IAP path uses
 * (`stripe-<sessionId>`), so replays and cross-account double-credits are
 * impossible by construction. A FULL `charge.refunded` claws the pack back via
 * a session lookup; a partial refund is reported for an operator to settle,
 * never clawed back in full. Events are applied in stripe-webhook.ts.
 *
 * Stablecoins (docs/PLAN_WEB3_PAYMENTS_2026-12-22.md): Checkout picks payment
 * methods from the Stripe Dashboard, so turning crypto on there would show it
 * at once. Every session therefore excludes it until LISA_STRIPE_STABLECOIN=1.
 *
 * Zero deps: Checkout sessions via form-encoded REST; webhook signatures are
 * HMAC-SHA256 over `${t}.${payload}` (Stripe-Signature v1 scheme).
 *
 * Env: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, LISA_STRIPE_STABLECOIN.
 */
import crypto from "node:crypto";
import { logError } from "../log.js";
import type { PaymentMethodDetails, RefundState } from "./payment-details.js";

export interface StripeConfig {
  secretKey: string | null;
  webhookSecret: string | null;
  /** Offer stablecoins at Checkout. Off unless LISA_STRIPE_STABLECOIN=1. */
  stablecoin?: boolean;
}

export function stripeConfig(env: Record<string, string | undefined> = process.env): StripeConfig {
  return {
    secretKey: env.STRIPE_SECRET_KEY?.trim() || null,
    webhookSecret: env.STRIPE_WEBHOOK_SECRET?.trim() || null,
    stablecoin: env.LISA_STRIPE_STABLECOIN?.trim() === "1",
  };
}

/** Same face economics as the IAP packs (see billing/iap.ts PRODUCTS). */
export const STRIPE_PACKS: Record<
  string,
  { usdCents: number; faceMicroUSD: number; name: string }
> = {
  "5": { usdCents: 499, faceMicroUSD: 5_000_000, name: "LISA Credits — $5.00" },
  "10": { usdCents: 999, faceMicroUSD: 10_500_000, name: "LISA Credits — $10.50 (+5%)" },
  "20": { usdCents: 1999, faceMicroUSD: 22_000_000, name: "LISA Credits — $22.00 (+10%)" },
};

const EXCLUDE_CRYPTO = "excluded_payment_method_types[0]";

/**
 * Create a hosted Checkout session for `uid`/`pack`. Returns the redirect URL.
 * Ad-hoc price_data — no dashboard products to maintain.
 */
export async function createCheckoutSession(
  uid: string,
  pack: string,
  baseUrl: string,
  cfg: StripeConfig = stripeConfig(),
  fetchFn: typeof fetch = fetch,
): Promise<{ id: string; url: string } | null> {
  const p = STRIPE_PACKS[pack];
  if (!p || !cfg.secretKey) return null;
  const form = new URLSearchParams({
    mode: "payment",
    success_url: `${baseUrl}/account?paid=1`,
    cancel_url: `${baseUrl}/account`,
    client_reference_id: uid,
    "metadata[uid]": uid,
    "metadata[pack]": pack,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(p.usdCents),
    "line_items[0][price_data][product_data][name]": p.name,
  });
  if (!cfg.stablecoin) form.set(EXCLUDE_CRYPTO, "crypto");
  const create = (): Promise<Response> =>
    fetchFn("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${cfg.secretKey}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
  let res = await create();
  if (!res.ok) {
    let detail = await res.text();
    if (res.status === 400 && form.has(EXCLUDE_CRYPTO)) {
      // An account on an old API version may not know the exclusion. Dropping
      // it could show crypto, and giving up would stop card top-ups, so name
      // cards as the only method instead. Any 400 gets this one retry: Stripe
      // does not always say which parameter it refused.
      logError(`[stripe] checkout refused, retrying with cards only: ${detail.slice(0, 200)}`);
      form.delete(EXCLUDE_CRYPTO);
      form.set("payment_method_types[0]", "card");
      res = await create();
      if (!res.ok) detail = await res.text();
    }
    if (!res.ok) {
      console.error(`[stripe] checkout create failed (${res.status}): ${detail.slice(0, 200)}`);
      return null;
    }
  }
  const body = (await res.json()) as { id?: string; url?: string };
  if (!body.id || !body.url) return null;
  return { id: body.id, url: body.url };
}

/**
 * Verify a Stripe-Signature header over the RAW request payload. v1 scheme:
 * HMAC-SHA256(`${t}.${payload}`, webhookSecret), 5-minute default tolerance.
 */
export function verifyStripeSignature(
  payload: string,
  header: string,
  secret: string,
  now: number = Date.now(),
  toleranceSec = 300,
): boolean {
  let t = "";
  const v1s: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.split("=", 2);
    if (k?.trim() === "t" && v) t = v.trim();
    if (k?.trim() === "v1" && v) v1s.push(v.trim());
  }
  if (!t || v1s.length === 0) return false;
  const ts = Number(t);
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > toleranceSec) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest();
  for (const v1 of v1s) {
    let presented: Buffer;
    try {
      presented = Buffer.from(v1, "hex");
    } catch {
      continue;
    }
    if (presented.length === expected.length && crypto.timingSafeEqual(presented, expected))
      return true;
  }
  return false;
}

/** The bits of a webhook event we act on. */
export interface StripeEventSummary {
  kind: "credit" | "refund" | "partial_refund" | "refund_update" | "dispute" | "ignore";
  /** checkout session id (credit) or payment_intent id (refunds). */
  id: string;
  uid?: string;
  pack?: string;
  /** Credit: the payment behind the session, to look up how it was paid. */
  paymentIntent?: string;
  /** Partial refund: cents refunded so far, of the charge's `amount`. */
  refundedCents?: number;
  amountCents?: number;
  /** Refund update: which refund, and where it stands (`refundedCents` = its amount). */
  refundId?: string;
  refundState?: RefundState;
  /** Failed refund: why, in Stripe's words. */
  failureReason?: string;
  /** Dispute: which one (`refundedCents` = the disputed amount). */
  disputeId?: string;
}

/**
 * Stripe's refund status → ours. A cancelled refund is a failed one here: the
 * money went back to our balance, not to the customer.
 */
const REFUND_STATES: Record<string, RefundState> = {
  pending: "pending",
  requires_action: "pending",
  succeeded: "succeeded",
  failed: "failed",
  canceled: "failed",
};

/** Classify a parsed webhook event (pure). */
export function classifyStripeEvent(evt: Record<string, unknown>): StripeEventSummary {
  const type = String(evt.type ?? "");
  const object = ((evt.data as Record<string, unknown> | undefined)?.object ?? {}) as Record<
    string,
    unknown
  >;
  if (
    type === "checkout.session.completed" ||
    type === "checkout.session.async_payment_succeeded"
  ) {
    // A completed session can still be unpaid (a delayed payment method such
    // as a bank debit): it is credited by async_payment_succeeded instead.
    if (object.payment_status !== "paid") return { kind: "ignore", id: "" };
    const meta = (object.metadata ?? {}) as Record<string, unknown>;
    return {
      kind: "credit",
      id: String(object.id ?? ""),
      uid: typeof meta.uid === "string" ? meta.uid : undefined,
      pack: typeof meta.pack === "string" ? meta.pack : undefined,
      ...(typeof object.payment_intent === "string"
        ? { paymentIntent: object.payment_intent }
        : {}),
    };
  }
  if (type === "refund.updated" || type === "refund.failed") {
    const status = String(object.status ?? "");
    const state = type === "refund.failed" ? "failed" : REFUND_STATES[status];
    if (!state || typeof object.id !== "string" || typeof object.payment_intent !== "string")
      return { kind: "ignore", id: "" };
    return {
      kind: "refund_update",
      id: object.payment_intent,
      refundId: object.id,
      refundState: state,
      ...(typeof object.amount === "number" ? { refundedCents: object.amount } : {}),
      ...(label(object.failure_reason) ? { failureReason: label(object.failure_reason) } : {}),
    };
  }
  if (type === "charge.dispute.created") {
    if (typeof object.id !== "string" || typeof object.payment_intent !== "string")
      return { kind: "ignore", id: "" };
    return {
      kind: "dispute",
      id: object.payment_intent,
      disputeId: object.id,
      ...(typeof object.amount === "number" ? { refundedCents: object.amount } : {}),
    };
  }
  if (type === "charge.refunded") {
    const id = String(object.payment_intent ?? "");
    const amount = typeof object.amount === "number" ? object.amount : null;
    const refunded = typeof object.amount_refunded === "number" ? object.amount_refunded : null;
    // Stripe sends `refunded: true` once the whole charge is refunded. An
    // event without amounts is treated as full, as before.
    const full =
      object.refunded === true || amount === null || refunded === null || refunded >= amount;
    if (full) return { kind: "refund", id };
    return { kind: "partial_refund", id, refundedCents: refunded, amountCents: amount };
  }
  return { kind: "ignore", id: "" };
}

/** The Checkout session behind a payment, with the metadata we put on it. */
export interface StripeSessionRef {
  id: string;
  uid?: string;
  pack?: string;
}

/**
 * GET a Stripe list. Throws unless Stripe answered it: callers act on "there is
 * none", so an outage, a bad key or a garbled reply must never look like that.
 */
async function stripeList(
  path: string,
  cfg: StripeConfig,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<Array<Record<string, unknown>>> {
  if (!cfg.secretKey) throw new Error("Stripe lookup needs STRIPE_SECRET_KEY");
  const res = await fetchFn(`https://api.stripe.com/v1/${path}`, {
    headers: { authorization: `Bearer ${cfg.secretKey}` },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Stripe lookup failed (HTTP ${res.status})`);
  const body = (await res.json()) as { data?: unknown };
  if (!Array.isArray(body?.data)) throw new Error("Stripe lookup returned no list");
  return body.data as Array<Record<string, unknown>>;
}

/**
 * Find the Checkout session behind a payment_intent. Null means Stripe
 * confirmed there is none; not being able to ask throws.
 */
export async function sessionForPaymentIntent(
  paymentIntent: string,
  cfg: StripeConfig = stripeConfig(),
  fetchFn: typeof fetch = fetch,
): Promise<StripeSessionRef | null> {
  const [session] = await stripeList(
    `checkout/sessions?payment_intent=${encodeURIComponent(paymentIntent)}&limit=1`,
    cfg,
    fetchFn,
    10_000,
  );
  if (!session) return null;
  if (typeof session.id !== "string" || !session.id)
    throw new Error("Stripe lookup returned a session without an id");
  const meta = (session.metadata ?? {}) as Record<string, unknown>;
  return {
    id: session.id,
    ...(typeof meta.uid === "string" ? { uid: meta.uid } : {}),
    ...(typeof meta.pack === "string" ? { pack: meta.pack } : {}),
  };
}

/** Provider labels only (`usdc`, `base`); anything else is dropped. */
function label(value: unknown): string | undefined {
  return typeof value === "string" && /^[a-z0-9_]{1,64}$/.test(value) ? value : undefined;
}

/**
 * How a payment was made. The charge also carries the payer's wallet address
 * and the transaction hash; only the method, token and network leave here.
 */
export async function paymentMethodForIntent(
  paymentIntent: string,
  cfg: StripeConfig = stripeConfig(),
  fetchFn: typeof fetch = fetch,
): Promise<PaymentMethodDetails | null> {
  const charges = await stripeList(
    `charges?payment_intent=${encodeURIComponent(paymentIntent)}&limit=10`,
    cfg,
    fetchFn,
    5_000,
  );
  const details = charges.find((c) => c.paid === true)?.payment_method_details as
    { type?: unknown; crypto?: { token_currency?: unknown; network?: unknown } } | null | undefined;
  if (typeof details?.type !== "string") return null;
  if (details.type === "card") return { method: "card" };
  if (details.type !== "crypto") return { method: "other" };
  const token = label(details.crypto?.token_currency);
  const network = label(details.crypto?.network);
  return { method: "stablecoin", ...(token ? { token } : {}), ...(network ? { network } : {}) };
}
