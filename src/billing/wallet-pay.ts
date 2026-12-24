/**
 * Paying for credits straight to the operator's own wallet on X Layer
 * (docs/PLAN_WEB3_PAYMENTS_2026-12-22.md §5).
 *
 * There is one receiving address, so a payment is recognised by its amount:
 * every account gets its own amount per pack, the list price plus less than
 * one cent ($4.994213). Whoever sends that exact amount pays for that account.
 * Knowing someone else's amount is therefore harmless: it can only pay for them.
 *
 * An amount stays with its account for a year after it was last shown or paid,
 * so a late or repeated transfer still reaches the right balance. A transfer
 * that matches nothing is never guessed at; it becomes a ticket.
 *
 * Blocks are read in order behind a cursor that moves only after every
 * transfer in the window has been settled or reported. Crediting is keyed by
 * the on-chain log, so reading a window twice is harmless.
 *
 * Storage: Firestore `lisa-wallet-quotes/{units}` and `lisa-wallet-scan/{address}`
 * when it is on, else `<global home>/wallet-payments.json` under a file lock.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { lisaGlobalHome } from "../paths.js";
import { atomicWrite, ensureDir } from "../fs-utils.js";
import { withFileLock } from "../soul/lock.js";
import { casUpdate, firestoreEnabled, getDoc } from "../cloud/firestore.js";
import { logError, logInfo, logWarn, redactId } from "../log.js";
import { openSystemTicket } from "../admin/system-ticket.js";
import { recordFunnel } from "./funnel.js";
import { creditExternalTransaction, IapError, PaymentStateError } from "./iap.js";
import { recordPaymentDetails } from "./payment-details.js";
import { STRIPE_PACKS } from "./stripe.js";
import {
  MAX_LOG_RANGE,
  TOKEN_DECIMALS,
  withXLayerNode,
  xlayerConfig,
  type Transfer,
  type XLayerConfig,
  type XLayerNode,
} from "./xlayer.js";

/** Transaction ids of this rail: `xlayer-<transaction hash>-<log index>`. */
export const WALLET_TX_PREFIX = "xlayer-";

const UNITS_PER_CENT = 10 ** (TOKEN_DECIMALS - 2);
const SUFFIXES = UNITS_PER_CENT - 1;
const MAX_PROBES = 50;
const DAY_MS = 86_400_000;
export const AMOUNT_HOLD_MS = 365 * DAY_MS;
/** Block time against our clock, when an amount changes hands. */
const CLOCK_SKEW_MS = 5 * 60_000;
/** Dust and address-poisoning transfers below this are not worth a ticket. */
const REPORT_MIN_UNITS = 1_000_000n;
/** About 100 minutes of chain per pass; a longer gap is worked off over several. */
const WINDOWS_PER_PASS = 60;
const MIN_PASS_INTERVAL_MS = 10_000;
const PASS_EVERY_MS = 60_000;

export interface WalletQuote {
  units: number;
  /** Empty once the account is deleted: the amount stays taken but pays for nobody. */
  uid: string;
  pack: string;
  assignedAt: number;
  usedAt: number;
  /** Payments credited through this amount; the page watches it grow. */
  payments: number;
}

interface Store {
  quotes: Record<string, WalletQuote>;
  scans: Record<string, { block: number }>;
}
type Kind = keyof Store;
const COLLECTION: Record<Kind, string> = {
  quotes: "lisa-wallet-quotes",
  scans: "lisa-wallet-scan",
};
const storeFile = (): string => path.join(lisaGlobalHome(), "wallet-payments.json");
const storeLock = (): string => path.join(lisaGlobalHome(), "wallet-payments.lock");

async function readStore(): Promise<Store> {
  let raw: string;
  try {
    raw = await fs.readFile(storeFile(), "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { quotes: {}, scans: {} };
    throw err;
  }
  const parsed = JSON.parse(raw) as Partial<Store> | null;
  if (!parsed?.quotes || !parsed.scans) throw new Error("wallet payment store is damaged");
  return { quotes: parsed.quotes, scans: parsed.scans };
}

async function read<K extends Kind>(kind: K, key: string): Promise<Store[K][string] | null> {
  if (firestoreEnabled()) {
    const doc = await getDoc(`${COLLECTION[kind]}/${key}`);
    return doc ? (doc.data as unknown as Store[K][string]) : null;
  }
  return ((await readStore())[kind][key] as Store[K][string] | undefined) ?? null;
}

/** `fn` may run more than once; a null `next` leaves the record alone. */
async function update<K extends Kind, T>(
  kind: K,
  key: string,
  fn: (current: Store[K][string] | null) => { next: Store[K][string] | null; result: T },
  storeFetch: typeof fetch = fetch,
): Promise<T> {
  if (firestoreEnabled())
    return casUpdate(
      `${COLLECTION[kind]}/${key}`,
      (current) => {
        const { next, result } = fn(current as unknown as Store[K][string] | null);
        return { next: next as unknown as Record<string, unknown> | null, result };
      },
      storeFetch,
    );
  await ensureDir(lisaGlobalHome());
  return withFileLock(storeLock(), async () => {
    const store = await readStore();
    const records = store[kind] as Record<string, Store[K][string]>;
    const { next, result } = fn(records[key] ?? null);
    if (next) {
      records[key] = next;
      await atomicWrite(storeFile(), JSON.stringify(store, null, 2));
    }
    return result;
  });
}

/** The amounts `uid` may be given for `pack`, in the order they are tried. */
function* candidates(uid: string, pack: string): Generator<number> {
  const base = STRIPE_PACKS[pack]!.usdCents * UNITS_PER_CENT;
  const start = crypto.createHash("sha256").update(`${uid}|${pack}`).digest().readUInt32BE(0);
  for (let i = 0; i < MAX_PROBES; i++) yield base + ((start + i) % SUFFIXES) + 1;
}

/** `4994213` → `4.994213`: always all six decimals, because every digit counts. */
export function formatUnits(units: number | bigint): string {
  const digits = units.toString().padStart(TOKEN_DECIMALS + 1, "0");
  return `${digits.slice(0, -TOKEN_DECIMALS)}.${digits.slice(-TOKEN_DECIMALS)}`;
}

/**
 * The amount `uid` pays for `pack`; the same one every time. Null for an
 * unknown pack. Throws while the chain cannot be watched yet, so nobody is
 * asked to pay before the scan has a starting point.
 */
export async function walletQuote(
  uid: string,
  pack: string,
  cfg: XLayerConfig = xlayerConfig(),
  fetchFn: typeof fetch = fetch,
  now: number = Date.now(),
): Promise<WalletQuote | null> {
  if (!uid || !cfg.address || !Object.hasOwn(STRIPE_PACKS, pack)) return null;
  await scanStart(cfg.address, () => withXLayerNode(cfg, (n) => n.safeHeight(), fetchFn));
  for (const units of candidates(uid, pack)) {
    const quote = await update<"quotes", WalletQuote | null>("quotes", String(units), (current) => {
      if (current && current.uid !== uid && now - current.usedAt < AMOUNT_HOLD_MS)
        return { next: null, result: null };
      if (current?.uid === uid) {
        if (now - current.usedAt < DAY_MS) return { next: null, result: current };
        const next = { ...current, usedAt: now };
        return { next, result: next };
      }
      const next = { units, uid, pack, assignedAt: now, usedAt: now, payments: 0 };
      return { next, result: next };
    });
    if (quote) return quote;
  }
  throw new Error("no free wallet payment amount for this account");
}

/** Account deletion: keep the amounts taken, but tie them to nobody. */
export async function eraseWalletQuotes(
  uid: string,
  storeFetch: typeof fetch = fetch,
  now: number = Date.now(),
): Promise<void> {
  for (const pack of Object.keys(STRIPE_PACKS)) {
    for (const units of candidates(uid, pack)) {
      const known = await update<"quotes", boolean>(
        "quotes",
        String(units),
        (current) =>
          current?.uid === uid
            ? { next: { ...current, uid: "", usedAt: now }, result: true }
            : { next: null, result: current !== null },
        storeFetch,
      );
      // Records are never removed, so nothing of ours lies beyond an unused one.
      if (!known) break;
    }
  }
}

/** The last block already handled. The first call for an address starts at the present. */
async function scanStart(address: string, height: () => Promise<number>): Promise<number> {
  const known = await read("scans", address);
  if (known) return known.block;
  const block = await height();
  return update("scans", address, (current) =>
    current ? { next: null, result: current.block } : { next: { block }, result: block },
  );
}

export interface WalletPass {
  credited: number;
  unmatched: number;
  /** Safe blocks not read yet; the next pass carries on from there. */
  behind: number;
}

let running: Promise<WalletPass> | null = null;
let lastStart = 0;

/**
 * Credit every new transfer. Concurrent callers share one pass. Throws when
 * the chain or a store cannot be read; the cursor then stays where it was.
 */
export function settleWalletPayments(
  cfg: XLayerConfig = xlayerConfig(),
  fetchFn: typeof fetch = fetch,
): Promise<WalletPass> {
  running ??= pass(cfg, fetchFn).finally(() => {
    running = null;
  });
  return running;
}

/** For the page's polling: at most one pass per few seconds, and never throws. */
export async function pokeWalletPayments(): Promise<void> {
  if (!running && Date.now() - lastStart < MIN_PASS_INTERVAL_MS) return;
  await settleWalletPayments().catch(logPassFailure);
}

function logPassFailure(err: unknown): void {
  logError(`[wallet] payments not read, will retry: ${(err as Error).message}`);
}

async function pass(cfg: XLayerConfig, fetchFn: typeof fetch): Promise<WalletPass> {
  lastStart = Date.now();
  const { address } = cfg;
  const total: WalletPass = { credited: 0, unmatched: 0, behind: 0 };
  if (!address) return total;
  await withXLayerNode(
    cfg,
    async (node) => {
      const safe = await node.safeHeight();
      let done = await scanStart(address, () => Promise.resolve(safe));
      for (let i = 0; i < WINDOWS_PER_PASS && done < safe; i++) {
        const to = Math.min(done + MAX_LOG_RANGE, safe);
        for (const transfer of await node.transfersTo(address, done + 1, to))
          total[await settle(transfer, node)]++;
        await update("scans", address, (current) =>
          current && current.block >= to
            ? { next: null, result: undefined }
            : { next: { block: to }, result: undefined },
        );
        done = to;
      }
      total.behind = Math.max(0, safe - done);
    },
    fetchFn,
  );
  if (total.behind) logWarn(`[wallet] ${total.behind} blocks still to read`);
  return total;
}

async function settle(transfer: Transfer, node: XLayerNode): Promise<"credited" | "unmatched"> {
  const { units } = transfer;
  const transactionId = `${WALLET_TX_PREFIX}${transfer.hash}-${transfer.logIndex}`;
  const quote =
    units <= BigInt(Number.MAX_SAFE_INTEGER) ? await read("quotes", units.toString()) : null;
  const pack = quote && Object.hasOwn(STRIPE_PACKS, quote.pack) ? STRIPE_PACKS[quote.pack] : null;
  if (
    !quote?.uid ||
    !pack ||
    // Sent before the amount belonged to this account.
    (await node.blockTimeMs(transfer.block)) < quote.assignedAt - CLOCK_SKEW_MS
  )
    return report(transfer, transactionId);
  let isNew = true;
  try {
    await creditExternalTransaction(
      quote.uid,
      transactionId,
      `xlayer.pack.${quote.pack}`,
      pack.faceMicroUSD,
    );
  } catch (err) {
    if (err instanceof IapError && err.code === "duplicate_transaction") isNew = false;
    // Retrying cannot settle a conflict, and it must not hold up everyone else.
    else if (err instanceof PaymentStateError && err.code === "transaction_conflict")
      return report(transfer, transactionId);
    else throw err;
  }
  await noteCredited(quote, transfer, transactionId, isNew);
  return "credited";
}

/** Best effort: the credit has landed, and nothing here may undo that. */
async function noteCredited(
  quote: WalletQuote,
  transfer: Transfer,
  transactionId: string,
  isNew: boolean,
): Promise<void> {
  try {
    await recordPaymentDetails(transactionId, {
      method: "stablecoin",
      token: transfer.token.toLowerCase(),
      network: "xlayer",
    });
    if (isNew)
      await update<"quotes", void>("quotes", String(quote.units), (current) => ({
        next: current && { ...current, payments: current.payments + 1, usedAt: Date.now() },
        result: undefined,
      }));
  } catch (err) {
    logWarn(
      `[wallet] details not recorded for ${redactId(transactionId)}: ${(err as Error).message}`,
    );
  }
  if (!isNew) return;
  recordFunnel("purchase_credited", {
    uid: quote.uid,
    props: { source: "wallet", pack: quote.pack, method: "stablecoin" },
  });
  logInfo(`[wallet] credited pack ${quote.pack} to ${redactId(quote.uid)}`);
}

/**
 * Money that arrived and belongs to no known amount. The transfer itself is
 * permanent and public, so a ticket that cannot be written is logged and does
 * not hold up later payments.
 */
async function report(transfer: Transfer, transactionId: string): Promise<"unmatched"> {
  if (transfer.units < REPORT_MIN_UNITS) return "unmatched";
  const amount = `${formatUnits(transfer.units)} ${transfer.token}`;
  try {
    const isNew = await openSystemTicket({
      id: transactionId,
      title: "钱包收到一笔对不上账号的付款",
      note: `X Layer 上收到 ${amount}，没有账号对应这个金额，系统没有入账。交易哈希 ${transfer.hash}。如果是用户付款时改了金额，请核实付款人后在用户详情里补偿额度，或原路退回；如果是你自己的转账，直接关闭即可。`,
      actor: "system:wallet",
      reason: "unmatched wallet payment",
    });
    if (isNew) logError(`[wallet] payment matches no account: ${amount} (${transactionId})`);
  } catch (err) {
    logError(
      `[wallet] payment matches no account: ${amount} (${transactionId}); no ticket: ${(err as Error).message}`,
    );
  }
  return "unmatched";
}

/** Watch the chain for as long as the process runs; off without an address. */
export function startWalletSettler(cfg: XLayerConfig = xlayerConfig()): { stop(): void } {
  if (!cfg.address) {
    if (process.env.LISA_XLAYER_ADDRESS?.trim())
      logError("[wallet] LISA_XLAYER_ADDRESS is not an X Layer address; wallet payments stay off");
    return { stop: () => {} };
  }
  const tick = (): void => void settleWalletPayments(cfg).catch(logPassFailure);
  const timer = setInterval(tick, PASS_EVERY_MS);
  timer.unref();
  return { stop: () => clearInterval(timer) };
}
