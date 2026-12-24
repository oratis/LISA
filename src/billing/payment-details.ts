/**
 * How an external payment was made, kept apart from the transaction index
 * (docs/PLAN_WEB3_PAYMENTS_2026-12-22.md §4.5).
 *
 * The index (iap.ts) owns the money: its parser keeps only the fields it
 * knows, and file mode rewrites the whole list, so a field added there is lost
 * as soon as an older build writes the file. This record is descriptive only.
 * Losing it never changes a balance, and it can be filled in again from the
 * provider, so a failed write must not fail a credit.
 *
 * Never stored: the payer's wallet address or its fingerprint. For Stripe the
 * on-chain transaction hash (which leads back to the wallet) stays with Stripe
 * too. A payment straight to our wallet has no provider to ask, so there the
 * hash is part of the transaction id (wallet-pay.ts).
 *
 * Storage follows the index: Firestore `lisa-payment-details/{transactionId}`
 * when it is on, else `<global home>/payment-details.json` under a file lock.
 * Kept after account deletion for the same reason the index is.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { lisaGlobalHome } from "../paths.js";
import { atomicWrite, ensureDir } from "../fs-utils.js";
import { withFileLock } from "../soul/lock.js";
import { casUpdate, firestoreEnabled, getDoc, listCollection } from "../cloud/firestore.js";

export type PaymentMethodKind = "card" | "stablecoin" | "other";
export type RefundState = "pending" | "succeeded" | "failed";

export interface PaymentMethodDetails {
  method: PaymentMethodKind;
  /** Stablecoin only, as the provider names it (`usdc`). */
  token?: string;
  /** Stablecoin only, as the provider names it (`base`). */
  network?: string;
}

export interface PaymentDetails extends Partial<PaymentMethodDetails> {
  transactionId: string;
  provider: "stripe" | "xlayer";
  /** The latest refund we heard about, and where it stands. */
  refundId?: string;
  refundState?: RefundState;
  updatedAt: number;
}

export type PaymentDetailsPatch = Partial<PaymentMethodDetails> & {
  refund?: { id: string; state: RefundState };
};

function detailsFile(): string {
  return path.join(lisaGlobalHome(), "payment-details.json");
}
function detailsLock(): string {
  return path.join(lisaGlobalHome(), "payment-details.lock");
}
function detailsDoc(transactionId: string): string {
  return `lisa-payment-details/${encodeURIComponent(transactionId)}`;
}

async function readAll(): Promise<Record<string, PaymentDetails>> {
  try {
    const parsed = JSON.parse(await fs.readFile(detailsFile(), "utf8")) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, PaymentDetails>;
    }
    throw new Error("payment details are not an object");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw err;
  }
}

/** A refund only moves forward; Stripe does not deliver events in order. */
const REFUND_RANK: Record<RefundState, number> = { pending: 0, succeeded: 1, failed: 2 };

function merge(
  transactionId: string,
  current: PaymentDetails | null,
  patch: PaymentDetailsPatch,
  now: number,
): PaymentDetails | null {
  const provider = transactionId.startsWith("xlayer-") ? "xlayer" : "stripe";
  const next: PaymentDetails = { ...current, transactionId, provider, updatedAt: now };
  let changed = current === null;
  if (patch.method && current?.method === undefined) {
    next.method = patch.method;
    if (patch.token) next.token = patch.token;
    if (patch.network) next.network = patch.network;
    changed = true;
  }
  if (patch.refund) {
    const { id, state } = patch.refund;
    // A failed refund stays visible even if another one is tried: an operator
    // has to know that this payment once failed to go back.
    const stale =
      current?.refundState === "failed" ||
      (current?.refundId === id &&
        current.refundState !== undefined &&
        REFUND_RANK[current.refundState] >= REFUND_RANK[state]);
    if (!stale) {
      next.refundId = id;
      next.refundState = state;
      changed = true;
    }
  }
  return changed ? next : null;
}

export async function readPaymentDetails(transactionId: string): Promise<PaymentDetails | null> {
  if (firestoreEnabled()) {
    const doc = await getDoc(detailsDoc(transactionId));
    return doc ? (doc.data as unknown as PaymentDetails) : null;
  }
  return (await readAll())[transactionId] ?? null;
}

/** Every record by transaction id, for the operator console. Capped like the index listing. */
export async function listPaymentDetails(): Promise<Map<string, PaymentDetails>> {
  if (!firestoreEnabled()) return new Map(Object.entries(await readAll()));
  const all = new Map<string, PaymentDetails>();
  let token: string | undefined;
  do {
    const page = await listCollection("lisa-payment-details", token);
    for (const row of page.rows as unknown as PaymentDetails[]) all.set(row.transactionId, row);
    token = page.nextPageToken;
  } while (token && all.size < 10_000);
  return all;
}

export async function recordPaymentDetails(
  transactionId: string,
  patch: PaymentDetailsPatch,
  now: number = Date.now(),
): Promise<void> {
  if (firestoreEnabled()) {
    await casUpdate(detailsDoc(transactionId), (current) => ({
      next: merge(transactionId, current as unknown as PaymentDetails | null, patch, now) as Record<
        string,
        unknown
      > | null,
      result: undefined,
    }));
    return;
  }
  await ensureDir(lisaGlobalHome());
  await withFileLock(detailsLock(), async () => {
    const all = await readAll();
    const next = merge(transactionId, all[transactionId] ?? null, patch, now);
    if (!next) return;
    all[transactionId] = next;
    await atomicWrite(detailsFile(), JSON.stringify(all, null, 2));
  });
}
