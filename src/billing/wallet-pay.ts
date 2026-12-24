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
 * transfer in the range has been settled or reported. Crediting is keyed by
 * the on-chain log, so reading a range twice is harmless.
 *
 * Anyone can send this address anything, so nothing a stranger sends may stop
 * the cursor: a range too crowded to read is split, dust is dropped unread, and
 * a transfer that can never be settled becomes a ticket. If it stops anyway,
 * that becomes a ticket too.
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
import { ConsoleError } from "../admin/store.js";
import { openSystemTicket } from "../admin/system-ticket.js";
import { recordFunnel } from "./funnel.js";
import { creditExternalTransaction, IapError, PaymentStateError } from "./iap.js";
import { recordPaymentDetails } from "./payment-details.js";
import { BillingStateError } from "./quota.js";
import { STRIPE_PACKS } from "./stripe.js";
import {
  MAX_LOG_RANGE,
  NodeRefusal,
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
/** Less than any price: spam and address poisoning, not a payment. */
const MIN_UNITS = 1_000_000n;
/** About 100 minutes of chain per pass; a longer gap is worked off over several. */
const READS_PER_PASS = 60;
const STALL_MS = 3_600_000;
/** Payments remembered per amount, to count each once. */
const PAID_KEPT = 20;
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
  /** The latest of their transaction ids. */
  paid: string[];
}

interface Store {
  quotes: Record<string, WalletQuote>;
  /** `at`: when the cursor last moved. */
  scans: Record<string, { block: number; at: number }>;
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

/**
 * The amounts `uid` may be given for `pack`, in the order they are tried.
 * Never one that ends in 0: a wallet that cuts or rounds the last digits
 * produces those, and they must match nobody rather than somebody else.
 */
function* candidates(uid: string, pack: string): Generator<number> {
  const base = STRIPE_PACKS[pack]!.usdCents * UNITS_PER_CENT;
  const start = crypto.createHash("sha256").update(`${uid}|${pack}`).digest().readUInt32BE(0);
  for (let i = 0, found = 0; found < MAX_PROBES; i++) {
    const suffix = ((start + i) % SUFFIXES) + 1;
    if (suffix % 10 === 0) continue;
    found++;
    yield base + suffix;
  }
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
      const next = { units, uid, pack, assignedAt: now, usedAt: now, payments: 0, paid: [] };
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
            ? { next: { ...current, uid: "", paid: [], usedAt: now }, result: true }
            : { next: null, result: current !== null },
        storeFetch,
      );
      // Records are never removed, so nothing of ours lies beyond an unused one.
      if (!known) break;
    }
  }
}

/** `uid`'s amount for `pack` if it already has one. Changes nothing. */
export async function findWalletQuote(uid: string, pack: string): Promise<WalletQuote | null> {
  if (!uid || !Object.hasOwn(STRIPE_PACKS, pack)) return null;
  for (const units of candidates(uid, pack)) {
    const quote = await read("quotes", String(units));
    if (!quote || quote.uid === uid) return quote;
  }
  return null;
}

/** The last block already handled. The first call for an address starts at the present. */
async function scanStart(address: string, height: () => Promise<number>): Promise<number> {
  const known = await read("scans", address);
  if (known) return known.block;
  const fresh = { block: await height(), at: Date.now() };
  return update("scans", address, (current) =>
    current ? { next: null, result: current.block } : { next: fresh, result: fresh.block },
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

/**
 * Look for new payments on behalf of a request: at most one pass per few
 * seconds, never throws, and stops waiting (not reading) after `maxWaitMs`.
 */
export async function pokeWalletPayments(maxWaitMs = 60_000): Promise<void> {
  if (!running && Date.now() - lastStart < MIN_PASS_INTERVAL_MS) return;
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([
    settleWalletPayments().then(() => undefined, logPassFailure),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, maxWaitMs);
    }),
  ]);
  clearTimeout(timer);
}

function logPassFailure(err: unknown): void {
  logError(`[wallet] payments not read, will retry: ${(err as Error).message}`);
}

async function pass(cfg: XLayerConfig, fetchFn: typeof fetch): Promise<WalletPass> {
  lastStart = Date.now();
  const total: WalletPass = { credited: 0, unmatched: 0, behind: 0 };
  let failed: unknown;
  for (const address of cfg.watched) {
    try {
      total.behind += await withXLayerNode(
        cfg,
        (node, isLast) => scan(address, node, isLast, total),
        fetchFn,
      );
    } catch (err) {
      failed ??= err;
      await reportStall(address, err as Error);
    }
  }
  if (failed) throw failed;
  if (total.behind) logWarn(`[wallet] ${total.behind} blocks still to read`);
  return total;
}

/** Read on from the cursor. Returns how many safe blocks are left. */
async function scan(
  address: string,
  node: XLayerNode,
  isLastNode: boolean,
  total: WalletPass,
): Promise<number> {
  const safe = await node.safeHeight();
  let done = await scanStart(address, () => Promise.resolve(safe));
  let span = MAX_LOG_RANGE;
  for (let i = 0; i < READS_PER_PASS && done < safe; i++) {
    const to = Math.min(done + span, safe);
    let transfers: Transfer[] = [];
    try {
      transfers = await node.transfersTo(address, done + 1, to);
    } catch (err) {
      if (!(err instanceof NodeRefusal)) throw err;
      if (to > done + 1) {
        span = Math.ceil((to - done) / 2);
        continue;
      }
      // One block nobody will return. Waiting would stop everyone's credits.
      if (!isLastNode || !err.tooLarge) throw err;
      await reportUnreadable(address, to);
    }
    let failed: unknown;
    for (const transfer of transfers) {
      try {
        const outcome = await settle(transfer, node);
        if (outcome) total[outcome]++;
      } catch (err) {
        failed ??= err; // the others in this range should not wait for it
      }
    }
    if (failed) throw failed;
    await update("scans", address, (current) =>
      current && current.block >= to
        ? { next: null, result: undefined }
        : { next: { block: to, at: Date.now() }, result: undefined },
    );
    done = to;
    span = Math.min(MAX_LOG_RANGE, span * 2);
  }
  return Math.max(0, safe - done);
}

/** Null: nothing to do, because it is dust or was settled before. */
async function settle(
  transfer: Transfer,
  node: XLayerNode,
): Promise<"credited" | "unmatched" | null> {
  const { units } = transfer;
  // Free to send by the thousand, so drop it before touching any store.
  if (units < MIN_UNITS) return null;
  const transactionId = `${WALLET_TX_PREFIX}${transfer.hash}-${transfer.logIndex}`;
  const quote =
    units <= BigInt(Number.MAX_SAFE_INTEGER) ? await read("quotes", units.toString()) : null;
  const pack = quote && Object.hasOwn(STRIPE_PACKS, quote.pack) ? STRIPE_PACKS[quote.pack] : null;
  const amount = `${formatUnits(units)} ${transfer.token}`;
  if (
    !quote?.uid ||
    !pack ||
    // Sent before the amount belonged to this account.
    (await node.blockTimeMs(transfer.block)) < quote.assignedAt - CLOCK_SKEW_MS
  ) {
    await openTicket({
      id: transactionId,
      title: "钱包收到一笔对不上账号的付款",
      note: `X Layer 上收到 ${amount}，没有账号对应这个金额，系统没有入账。交易哈希 ${transfer.hash}。如果是用户付款时改了金额，请核实付款人后在用户详情里补偿额度，或原路退回；如果是你自己的转账，直接关闭即可。`,
      reason: `payment matches no account (${amount})`,
    });
    return "unmatched";
  }
  try {
    await creditExternalTransaction(
      quote.uid,
      transactionId,
      `xlayer.pack.${quote.pack}`,
      pack.faceMicroUSD,
    );
  } catch (err) {
    const code = neverSettles(err);
    if (code) {
      await openTicket({
        id: transactionId,
        uid: quote.uid,
        title: "钱包付款已收到，但无法入账",
        note: `X Layer 上收到 ${amount}，属于这个账号的充值包 ${quote.pack}，但账目记录有问题（${code}），系统没有入账，也不会再重试。交易 ${transactionId}。请让技术人员检查该账号的余额记录，修复后在用户详情里补偿额度。`,
        reason: `payment cannot be credited (${code})`,
      });
      return "unmatched";
    }
    if (!(err instanceof IapError && err.code === "duplicate_transaction")) throw err;
  }
  return (await noteCredited(quote, transfer, transactionId)) ? "credited" : null;
}

/** The code of a failure that trying again cannot fix, or null. */
function neverSettles(err: unknown): string | null {
  const final =
    (err instanceof PaymentStateError && err.code === "transaction_conflict") ||
    (err instanceof BillingStateError &&
      (err.code === "balance_corrupt" || err.code === "purchase_conflict"));
  return final ? err.code : null;
}

/**
 * Tell the page, then the reports. Returns whether this payment is new to the
 * amount's record, which stays right when a pass is repeated or two race.
 */
async function noteCredited(
  quote: WalletQuote,
  transfer: Transfer,
  transactionId: string,
): Promise<boolean> {
  const isNew = await update<"quotes", boolean>("quotes", String(quote.units), (current) => {
    if (!current || current.paid.includes(transactionId)) return { next: null, result: false };
    const paid = [...current.paid, transactionId].slice(-PAID_KEPT);
    return {
      next: { ...current, paid, payments: current.payments + 1, usedAt: Date.now() },
      result: true,
    };
  });
  try {
    await recordPaymentDetails(transactionId, {
      method: "stablecoin",
      token: transfer.token.toLowerCase(),
      network: "xlayer",
    });
  } catch (err) {
    logWarn(
      `[wallet] details not recorded for ${redactId(transactionId)}: ${(err as Error).message}`,
    );
  }
  if (!isNew) return false;
  recordFunnel("purchase_credited", {
    uid: quote.uid,
    props: { source: "wallet", pack: quote.pack, method: "stablecoin" },
  });
  logInfo(`[wallet] credited pack ${quote.pack} to ${redactId(quote.uid)}`);
  return true;
}

/**
 * A ticket and an error log. A full console store cannot take a ticket until
 * someone clears it, so then the log has to do; any other failure is thrown,
 * and the range is read again.
 */
async function openTicket(ticket: {
  id: string;
  uid?: string;
  title: string;
  note: string;
  reason: string;
}): Promise<void> {
  let isNew = true;
  try {
    isNew = await openSystemTicket({ ...ticket, actor: "system:wallet" });
  } catch (err) {
    if (!(err instanceof ConsoleError && err.code === "admin_store_full")) throw err;
  }
  if (isNew) logError(`[wallet] ${ticket.reason}: ${ticket.id}`);
}

const today = (): string => new Date().toISOString().slice(0, 10);

/** One ticket a day however many blocks are flooded; the log names each. */
async function reportUnreadable(address: string, block: number): Promise<void> {
  logError(`[wallet] block ${block} holds too many transfers to read, skipped`);
  await openTicket({
    id: `xlayer-unreadable-${address}-${today()}`,
    title: "有区块的转账太多，读不出来",
    note: `X Layer 区块 ${block} 里转到收款地址的记录太多，节点拒绝返回，系统已跳过，之后的付款照常入账。多半是有人刷垃圾转账。当天其他被跳过的区块见日志 "holds too many transfers"。如果有用户说付了款没到账，请在区块浏览器里核对这些区块。`,
    reason: "a block was skipped",
  });
}

/** Alarm for the unforeseen: whatever the cause, credits have stopped for an hour. */
async function reportStall(address: string, cause: Error): Promise<void> {
  try {
    const at = (await read("scans", address))?.at;
    if (at === undefined || Date.now() - at < STALL_MS) return;
    await openTicket({
      id: `xlayer-stalled-${address}-${today()}`,
      title: "钱包收款已停止入账超过 1 小时",
      note: `系统持续读不到或处理不了 X Layer 上的付款，用户付了款也不会到账。最近一次错误：${cause.message.slice(0, 300)}。恢复后会从停下的地方接着处理。处理期间可以先用后台的"充值"开关停止报价。`,
      reason: "no progress for an hour",
    });
  } catch (err) {
    logError(`[wallet] could not report the stall: ${(err as Error).message}`);
  }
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
