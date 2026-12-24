/**
 * Read-only access to X Layer (OKX's EVM chain, id 196) for wallet payments
 * (docs/PLAN_WEB3_PAYMENTS_2026-12-22.md §5). LISA holds no key and signs
 * nothing: it is told a receiving address and reads transfers to it.
 *
 * Only blocks at or below the "safe" height are read. Those are already
 * derived from L1, so a credit is never based on a block the sequencer can
 * still take back. It costs the customer about four minutes.
 *
 * Env: LISA_XLAYER_ADDRESS (0x… or OKX's XKO… spelling of the same account;
 * after a change of wallet, `new,old` keeps watching the old one), and
 * LISA_XLAYER_RPC (optional, comma-separated node URLs).
 */

export const XLAYER_CHAIN_ID = 196;
/** Both accepted tokens use six decimals, checked on chain 2026-12-23. */
export const TOKEN_DECIMALS = 6;

/**
 * Accepted tokens, by contract. X Layer also carries a bridged USDC.e, an
 * older USDC and an older USDT under the same or similar names; those are not
 * accepted, so match the contract and never the symbol.
 */
export const XLAYER_TOKENS = [
  { symbol: "USDC", contract: "0xb6ceceab302e2e4948951ee7843fc24e92933061" },
  { symbol: "USDT0", contract: "0x779ded0c9e1022225f8e0630b35a9b54be713736" },
] as const;

const DEFAULT_RPC = ["https://rpc.xlayer.tech", "https://xlayerrpc.okx.com"];
/** The public nodes refuse a wider eth_getLogs range. */
export const MAX_LOG_RANGE = 100;
/** keccak256("Transfer(address,address,uint256)") */
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const RPC_TIMEOUT_MS = 10_000;

export interface XLayerConfig {
  /** Where to pay, as a lower-case 0x address; null when wallet payments are off. */
  address: string | null;
  /** Every address whose transfers are credited: `address` and earlier ones. */
  watched: string[];
  rpc: string[];
}

/** Lower-case 0x form of an address in either spelling; null if it is not one. */
export function parseWalletAddress(raw: string): string | null {
  const hex = /^(?:0x|XKO)([0-9a-f]{40})$/i.exec(raw.trim())?.[1]?.toLowerCase();
  return hex && !/^0+$/.test(hex) ? `0x${hex}` : null;
}

export function xlayerConfig(env: Record<string, string | undefined> = process.env): XLayerConfig {
  const rpc = (env.LISA_XLAYER_RPC ?? "")
    .split(",")
    .map((url) => url.trim())
    .filter((url) => url.startsWith("https://"));
  // One bad entry turns the whole thing off: better no payments than a typo.
  const parsed = (env.LISA_XLAYER_ADDRESS ?? "").split(",").map(parseWalletAddress);
  const watched = parsed.filter((address) => address !== null);
  const valid = watched.length === parsed.length;
  return {
    address: valid ? watched[0]! : null,
    watched: valid ? [...new Set(watched)] : [],
    rpc: rpc.length ? rpc : DEFAULT_RPC,
  };
}

export interface Transfer {
  hash: string;
  logIndex: number;
  block: number;
  token: string;
  /** Token base units; every accepted token has TOKEN_DECIMALS. */
  units: bigint;
}

/** One node, so a height and the logs up to it always come from the same view. */
export interface XLayerNode {
  safeHeight(): Promise<number>;
  transfersTo(wallet: string, from: number, to: number): Promise<Transfer[]>;
  blockTimeMs(block: number): Promise<number>;
}

/**
 * The node took the query and gave no result. For a log query that mostly
 * means the range holds more than it will return, or can return in time.
 */
export class NodeRefusal extends Error {
  constructor(
    method: string,
    public readonly reason: string,
  ) {
    super(`X Layer node refused ${method}: ${reason.slice(0, 120)}`);
    this.name = "NodeRefusal";
  }
  get tooLarge(): boolean {
    return /max results|more than \d+ results|too large|response size/i.test(this.reason);
  }
}

const hex = (n: number): string => `0x${n.toString(16)}`;

function quantity(value: unknown, what: string): number {
  const n = typeof value === "string" && /^0x[0-9a-f]+$/i.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(n)) throw new Error(`X Layer node returned no ${what}`);
  return n;
}

type Answer = { result?: unknown; error?: { message?: unknown } } | null;
function parseAnswer(text: string): Answer {
  try {
    return JSON.parse(text) as Answer;
  } catch {
    return null;
  }
}

function nodeAt(url: string, fetchFn: typeof fetch): XLayerNode & { chainId(): Promise<number> } {
  const call = async (method: string, params: unknown[]): Promise<unknown> => {
    let status: number;
    let text: string;
    try {
      const res = await fetchFn(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      });
      status = res.status;
      text = await res.text();
    } catch (err) {
      // Too slow, or cut off halfway: a smaller range may still get through.
      throw new NodeRefusal(method, `${(err as Error).name}: ${(err as Error).message}`);
    }
    if (status === 429) throw new Error(`X Layer node is busy (HTTP 429)`);
    const body = parseAnswer(text);
    if (status !== 200 || body?.error)
      throw new NodeRefusal(method, String(body?.error?.message ?? `HTTP ${status}`));
    // "Nothing there" is an empty list, never a missing result.
    if (body?.result === undefined || body.result === null)
      throw new Error(`X Layer node returned nothing for ${method}`);
    return body.result;
  };
  const block = async (tag: string): Promise<{ number?: unknown; timestamp?: unknown }> =>
    (await call("eth_getBlockByNumber", [tag, false])) as { number?: unknown; timestamp?: unknown };
  return {
    chainId: async () => quantity(await call("eth_chainId", []), "chain id"),
    safeHeight: async () => quantity((await block("safe")).number, "safe height"),
    blockTimeMs: async (n) => quantity((await block(hex(n))).timestamp, "block time") * 1000,
    transfersTo: async (wallet, from, to) => {
      const padded = `0x${wallet.slice(2).padStart(64, "0")}`;
      const logs = await call("eth_getLogs", [
        {
          address: XLAYER_TOKENS.map((t) => t.contract),
          fromBlock: hex(from),
          toBlock: hex(to),
          topics: [TRANSFER_TOPIC, null, padded],
        },
      ]);
      if (!Array.isArray(logs)) throw new Error("X Layer node returned no log list");
      return logs.map((log) => parseTransfer(log as Record<string, unknown>, padded, from, to));
    },
  };
}

/**
 * A log that does not match what was asked for means the node cannot be
 * trusted for this range: throw, so nothing is credited or skipped on it.
 */
function parseTransfer(
  log: Record<string, unknown>,
  paddedWallet: string,
  from: number,
  to: number,
): Transfer {
  const topics = Array.isArray(log.topics) ? log.topics.map((t) => String(t).toLowerCase()) : [];
  const contract = String(log.address).toLowerCase();
  const token = XLAYER_TOKENS.find((t) => t.contract === contract)?.symbol;
  const hash = String(log.transactionHash).toLowerCase();
  const block = quantity(log.blockNumber, "log block");
  const data = String(log.data);
  if (
    !token ||
    log.removed === true ||
    topics[0] !== TRANSFER_TOPIC ||
    topics[2] !== paddedWallet ||
    !/^0x[0-9a-f]{64}$/.test(hash) ||
    !/^0x[0-9a-f]{64}$/i.test(data) ||
    block < from ||
    block > to
  )
    throw new Error("X Layer node returned a log that was not asked for");
  return {
    hash,
    logIndex: quantity(log.logIndex, "log index"),
    block,
    token,
    units: BigInt(data),
  };
}

/** Run `fn` against the first configured node that works from start to end. */
export async function withXLayerNode<T>(
  cfg: XLayerConfig,
  fn: (node: XLayerNode) => Promise<T>,
  fetchFn: typeof fetch = fetch,
): Promise<T> {
  let last: unknown = new Error("no X Layer node configured");
  for (const url of cfg.rpc) {
    try {
      const node = nodeAt(url, fetchFn);
      const id = await node.chainId();
      if (id !== XLAYER_CHAIN_ID) throw new Error(`node is on chain ${id}, not X Layer`);
      return await fn(node);
    } catch (err) {
      last = err;
    }
  }
  throw last;
}
