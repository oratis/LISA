/**
 * Payments straight to our wallet: which account a transfer belongs to, that it
 * credits once, and that no failure of the chain or the store loses one. The
 * chain is a stub that enforces the public nodes' limits; both stores are run.
 */
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lisa-wallet-pay-"));
process.env.LISA_HOME = dir;
process.env.LISA_EDITION = "cloud";
process.env.LISA_CONSOLE_ENABLED = "1";
process.env.LISA_FIRESTORE_PROJECT = "test-project";
process.env.LISA_FIRESTORE_TOKEN = "tok";
delete process.env.LISA_FIRESTORE;

const {
  AMOUNT_HOLD_MS,
  eraseWalletQuotes,
  findWalletQuote,
  formatUnits,
  settleWalletPayments,
  walletQuote,
} = await import("./wallet-pay.js");
const { parseWalletAddress, XLAYER_TOKENS, xlayerConfig } = await import("./xlayer.js");
const { homeForUid, homeScope } = await import("../paths.js");
const { readBalance } = await import("./quota.js");
const { readAdminState } = await import("../admin/store.js");
const { readPaymentDetails } = await import("./payment-details.js");
const { refundTransaction } = await import("./iap.js");

const WALLET = `0x${"ab".repeat(20)}`;
const OLD_WALLET = `0x${"cd".repeat(20)}`;
const cfg = {
  address: WALLET,
  watched: [WALLET],
  rpc: ["https://node-a.test", "https://node-b.test"],
};
const [USDC, USDT0] = XLAYER_TOKENS;
const TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const DAY = 86_400_000;

interface Log {
  block: number;
  hash: string;
  units: bigint;
  token: string;
  to?: string;
  over?: Record<string, unknown>;
}
let chain: {
  safe: number;
  logs: Log[];
  ranges: number[];
  down: Set<string>;
  chainId: number;
  /** What the node does with a query for more logs than `maxLogs`. */
  maxLogs: number;
  tooMany: (url: string) => Response;
};
let docs: Map<string, { fields: unknown; updateTime: string }>;
let storeDown: string | null;
let writes: string[];
let reads: number;
const originalFetch = globalThis.fetch;
const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });
const hex = (n: number | bigint): string => `0x${n.toString(16)}`;

function node(url: string, body: { method: string; params: unknown[] }): Response {
  if (chain.down.has(url)) return new Response("busy", { status: 429 });
  const result = (value: unknown): Response => json({ jsonrpc: "2.0", id: 1, result: value });
  if (body.method === "eth_chainId") return result(hex(chain.chainId));
  if (body.method === "eth_getBlockByNumber") {
    const tag = body.params[0] as string;
    const number = tag === "safe" ? chain.safe : Number(tag);
    // Block n was made n seconds after the epoch the tests start from.
    return result({ number: hex(number), timestamp: hex(START / 1000 + number) });
  }
  assert.equal(body.method, "eth_getLogs");
  const q = body.params[0] as { fromBlock: string; toBlock: string; topics: unknown[] };
  const [from, to] = [Number(q.fromBlock), Number(q.toBlock)];
  chain.ranges.push(to - from);
  if (to - from > 100) return json({ error: { code: -32602 } }, 400);
  const padded = q.topics[2] as string;
  assert.deepEqual(q.topics, [TOPIC, null, padded]);
  const wallet = `0x${padded.slice(26)}`;
  const found = chain.logs.filter(
    (log) => log.block >= from && log.block <= to && (log.to ?? WALLET) === wallet,
  );
  if (found.length > chain.maxLogs) return chain.tooMany(url);
  return result(
    found.map((log) => ({
      address: log.token,
      topics: [TOPIC, `0x${"1".repeat(64)}`, padded],
      data: `0x${log.units.toString(16).padStart(64, "0")}`,
      blockNumber: hex(log.block),
      transactionHash: log.hash,
      logIndex: "0x3",
      removed: false,
      ...log.over,
    })),
  );
}

function firestore(url: string, init?: RequestInit): Response {
  const root = "/databases/(default)/documents";
  if (url.includes(":commit")) writes.push(String(init?.body));
  else reads++;
  if (storeDown && url.includes(":commit") && String(init?.body).includes(storeDown))
    return new Response("down", { status: 503 });
  if (url.includes(":commit")) {
    const write = JSON.parse(String(init?.body)).writes[0];
    const key = write.update.name.split(`${root}/`)[1];
    const existing = docs.get(key);
    const pre = write.currentDocument;
    if (
      (pre?.updateTime !== undefined && existing?.updateTime !== pre.updateTime) ||
      (pre?.exists === false && existing)
    )
      return pre.updateTime === undefined
        ? json({ error: { status: "ALREADY_EXISTS" } }, 409)
        : json({ error: { status: "FAILED_PRECONDITION" } }, 400);
    docs.set(key, { fields: write.update.fields, updateTime: `v${docs.size}-${Math.random()}` });
    return json({});
  }
  const doc = docs.get(decodeURIComponent(url.split(`${root}/`)[1] ?? ""));
  return doc ? json(doc) : json({ error: "not found" }, 404);
}

const START = Math.floor(Date.now() / 1000) * 1000;
let n = 0;
let uid: string;
const settle = (maxMs?: number) => settleWalletPayments(cfg, globalThis.fetch, maxMs);
const quoteFor = (who = uid, pack = "5", now = START) =>
  walletQuote(who, pack, cfg, globalThis.fetch, now);
const pay = (units: number | bigint, over: Partial<Log> = {}): Log => {
  const log = {
    block: chain.safe + 1,
    hash: `0x${(++n).toString(16).padStart(64, "0")}`,
    units: BigInt(units),
    token: USDC.contract as string,
    ...over,
  };
  chain.logs.push(log);
  return log;
};
const idOf = (log: Log): string => `xlayer-${log.hash}-3`;
const balance = async (who = uid) =>
  (await homeScope.run(homeForUid(who), () => readBalance())).paidMicroUSD;
const ticket = async (log: Log) =>
  (await readAdminState()).tickets.filter((t) => t.id === idOf(log));

const alarms = async (kind: string) =>
  (await readAdminState()).tickets.filter((t) => t.id.startsWith(`xlayer-${kind}-${WALLET}`));
/** As if the scan had been stuck, or idle, for `ms` already. */
const stuckFor = (ms: number, field = "stuckSince"): void => {
  const since = Date.now() - ms;
  const doc = docs.get(`lisa-wallet-scan/${WALLET}`);
  if (doc) {
    const fields = doc.fields as Record<string, unknown>;
    assert.ok(fields[field]);
    fields[field] = { integerValue: String(since) };
    return;
  }
  const file = path.join(dir, "wallet-payments.json");
  const store = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.ok(store.scans[WALLET][field]);
  store.scans[WALLET][field] = since;
  fs.writeFileSync(file, JSON.stringify(store));
};

after(() => {
  globalThis.fetch = originalFetch;
  fs.rmSync(dir, { recursive: true, force: true });
});

test("only a real address turns wallet payments on, in either spelling", () => {
  const body = "Ab".repeat(20);
  assert.equal(parseWalletAddress(`XKO${body}`), WALLET);
  assert.equal(parseWalletAddress(` 0x${body} `), WALLET);
  for (const bad of ["", body, `0x${body}0`, `0x${"0".repeat(40)}`, `ex${body}`, "XKO"])
    assert.equal(parseWalletAddress(bad), null, bad);
  assert.equal(xlayerConfig({}).address, null);
  // A retired address is still watched; one typo turns everything off.
  const old = xlayerConfig({ LISA_XLAYER_ADDRESS: `${WALLET},XKO${"cd".repeat(20)}` });
  assert.equal(old.address, WALLET);
  assert.deepEqual(old.watched, [WALLET, OLD_WALLET]);
  const typo = xlayerConfig({ LISA_XLAYER_ADDRESS: `${WALLET},0x12` });
  assert.deepEqual([typo.address, typo.watched], [null, []]);
  assert.deepEqual(xlayerConfig({ LISA_XLAYER_RPC: "http://plain.test" }).rpc.length, 2);
  assert.deepEqual(xlayerConfig({ LISA_XLAYER_RPC: "https://a.test, https://b.test" }).rpc, [
    "https://a.test",
    "https://b.test",
  ]);
});

test("amounts are shown with every digit", () => {
  assert.equal(formatUnits(4_990_010), "4.990010");
  assert.equal(formatUnits(1), "0.000001");
});

for (const backend of ["file", "firestore"] as const) {
  describe(`wallet payments on the ${backend} store`, () => {
    beforeEach(() => {
      uid = `em-wallet-${backend}-${++n}`;
      docs = new Map();
      storeDown = null;
      writes = [];
      reads = 0;
      chain = {
        safe: 1_000,
        logs: [],
        ranges: [],
        down: new Set(),
        chainId: 196,
        maxLogs: Infinity,
        tooMany: () => json({ error: { message: "query exceeds max results 20000" } }, 400),
      };
      for (const name of fs.readdirSync(dir))
        if (name.startsWith("wallet-payments")) fs.rmSync(path.join(dir, name));
      fs.rmSync(path.join(dir, "admin"), { recursive: true, force: true });
      if (backend === "firestore") process.env.LISA_FIRESTORE = "1";
      else delete process.env.LISA_FIRESTORE;
      globalThis.fetch = async (url, init) => {
        const target = String(url);
        if (cfg.rpc.includes(target)) return node(target, JSON.parse(String(init?.body)));
        if (target.startsWith("https://firestore.googleapis.com/")) return firestore(target, init);
        throw new Error(`unexpected request to ${target}`);
      };
    });

    test("an account keeps one amount per pack, under a cent over the price", async () => {
      const five = (await quoteFor())!;
      assert.ok(five.units > 4_990_000 && five.units < 5_000_000, String(five.units));
      assert.equal((await quoteFor())!.units, five.units);
      const twenty = (await quoteFor(uid, "20"))!;
      assert.ok(twenty.units > 19_990_000 && twenty.units < 20_000_000);
      assert.equal(await quoteFor(uid, "7"), null);
      assert.equal(await quoteFor(uid, "constructor"), null);
    });

    test("the exact amount credits its account once, however often it is read", async () => {
      const { units } = (await quoteFor())!;
      const log = pay(units);
      assert.equal((await settle()).credited, 0, "not safe yet");
      chain.safe += 10;
      assert.equal((await settle()).credited, 1);
      assert.equal(await balance(), 5_000_000);
      assert.equal((await quoteFor())!.payments, 1);

      // Start again from the beginning, as after losing the cursor.
      if (backend === "file") {
        const file = path.join(dir, "wallet-payments.json");
        const store = JSON.parse(fs.readFileSync(file, "utf8"));
        store.scans[WALLET].block = 1_000;
        fs.writeFileSync(file, JSON.stringify(store));
      } else docs.delete(`lisa-wallet-scan/${WALLET}`);
      if (backend === "firestore") chain.safe = 1_000;
      await settle();
      chain.safe = 1_020;
      await settle();
      assert.equal(await balance(), 5_000_000);
      assert.equal((await quoteFor())!.payments, 1);
      const { updatedAt, ...details } = (await readPaymentDetails(idOf(log)))!;
      assert.ok(updatedAt);
      assert.deepEqual(details, {
        transactionId: idOf(log),
        provider: "xlayer",
        method: "stablecoin",
        token: "usdc",
        network: "xlayer",
      });
    });

    test("paying twice credits twice; either token works", async () => {
      const { units } = (await quoteFor())!;
      pay(units);
      pay(units, { token: USDT0.contract, block: chain.safe + 5 });
      chain.safe += 10;
      assert.equal((await settle()).credited, 2);
      assert.equal(await balance(), 10_000_000);
    });

    test("a refund recorded by an operator takes the credit back once", async () => {
      const log = pay((await quoteFor())!.units);
      chain.safe += 10;
      await settle();
      assert.equal((await refundTransaction(idOf(log)))?.uid, uid);
      await refundTransaction(idOf(log));
      assert.equal(await balance(), 0);
    });

    test("money that matches no amount becomes one ticket; dust does not", async () => {
      await quoteFor();
      const stray = pay(7_000_000);
      const huge = pay(2n ** 200n);
      const dust = pay(900_000);
      chain.safe += 10;
      assert.deepEqual(await settle(), { credited: 0, unmatched: 2, behind: 0 });
      assert.equal((await ticket(stray)).length, 1);
      assert.match((await ticket(stray))[0]!.note, /7\.000000 USDC/);
      assert.equal((await ticket(huge)).length, 1);
      assert.equal((await ticket(dust)).length, 0);
      assert.equal(await balance(), 0);
    });

    test("no amount ends in 0, so a shortened one matches nobody", async () => {
      for (let i = 0; i < 60; i++)
        assert.notEqual((await quoteFor(`${uid}-${i}`))!.units % 10, 0, `${uid}-${i}`);
    });

    test("looking an amount up never hands one out", async () => {
      assert.equal(await findWalletQuote(uid, "5"), null);
      assert.equal(await findWalletQuote(uid, "nope"), null);
      const { units } = (await quoteFor())!;
      assert.equal((await findWalletQuote(uid, "5"))!.units, units);
      assert.equal(await findWalletQuote(uid, "10"), null);
      await eraseWalletQuotes(uid);
      assert.equal(await findWalletQuote(uid, "5"), null);
    });

    test("a flood of empty transfers does not hold up a payment", async () => {
      const { units } = (await quoteFor())!;
      const refusals = [
        chain.tooMany,
        () => new Response("<html>backend response too large</html>", { status: 502 }),
        () => {
          throw new DOMException("slow", "TimeoutError");
        },
        () => {
          throw new TypeError("terminated");
        },
      ];
      for (const [round, tooMany] of refusals.entries()) {
        const from = chain.safe;
        chain.tooMany = tooMany;
        chain.maxLogs = 40;
        for (let i = 0; i < 400; i++) pay(0, { block: from + 1 + (i % 50) });
        pay(units, { block: from + 30 });
        chain.safe += 100;
        const before = reads;
        assert.deepEqual(await settle(), { credited: 1, unmatched: 0, behind: 0 });
        assert.equal(await balance(), 5_000_000 * (round + 1));
        if (backend === "firestore") assert.ok(reads - before < 80, `${reads - before} reads`);
      }
    });

    test("one block too crowded to read is skipped and reported, not waited for", async () => {
      const { units } = (await quoteFor())!;
      chain.maxLogs = 40;
      const crowded = chain.safe + 5;
      for (let i = 0; i < 41; i++) pay(0, { block: crowded });
      pay(units, { block: crowded + 1 });
      chain.safe += 10;
      assert.equal((await settle()).credited, 1);
      assert.equal((await alarms("unreadable")).length, 1);

      // Any other refusal of a single block may pass, so that one is waited for.
      chain.tooMany = () => json({ error: { message: "internal error" } }, 500);
      for (let i = 0; i < 41; i++) pay(0, { block: chain.safe + 1 });
      pay(units, { block: chain.safe + 2 });
      chain.safe += 2;
      await assert.rejects(settle(), /internal error/);
      chain.maxLogs = Infinity;
      assert.equal((await settle()).credited, 1);
    });

    test("a crowded block is given up only when no node can read it", async () => {
      const [first, second] = cfg.rpc as [string, string];
      const refused = chain.tooMany;
      const { units } = (await quoteFor())!;
      const crowd = (): void => {
        chain.safe += 1;
        for (let i = 0; i < 41; i++) pay(0, { block: chain.safe });
        pay(units, { block: chain.safe });
      };
      chain.maxLogs = 40;

      // The first node is busy for a moment: its answer is worth waiting for.
      crowd();
      chain.down = new Set([first]);
      await assert.rejects(settle(), /max results/);
      chain.down.clear();
      chain.tooMany = (url) => {
        if (url === second) return refused(url);
        chain.maxLogs = Infinity;
        return new Response("", { status: 500 });
      };
      assert.equal((await settle()).credited, 1);
      assert.equal((await alarms("unreadable")).length, 0);

      // The other node stays away for ten minutes: go on without the block.
      chain.maxLogs = 40;
      chain.tooMany = refused;
      crowd();
      pay(units, { block: chain.safe + 1 });
      chain.safe += 1;
      chain.down = new Set([second]);
      await assert.rejects(settle());
      stuckFor(11 * 60_000);
      assert.equal((await settle()).credited, 1);
      assert.equal((await alarms("unreadable")).length, 1);
    });

    test("ten crowded blocks in a row cost one wait, and a pass still ends on time", async () => {
      const { units } = (await quoteFor())!;
      chain.maxLogs = 40;
      for (let i = 1; i <= 410; i++) pay(0, { block: chain.safe + Math.ceil(i / 41) });
      pay(units, { block: chain.safe + 11 });
      chain.safe += 11;
      assert.equal((await settle(0)).behind, 10, "one block, then the time is up");
      assert.equal((await settle(0)).behind, 9);
      chain.down = new Set([cfg.rpc[1]!]);
      stuckFor(11 * 60_000);
      const asked = chain.ranges.length;
      assert.deepEqual(await settle(), { credited: 1, unmatched: 0, behind: 0 });
      assert.ok(chain.ranges.length - asked < 20, `${chain.ranges.length - asked} log queries`);
    });

    if (backend === "firestore")
      test("a block one node can read is never skipped, however long crediting fails", async () => {
        const { units } = (await quoteFor())!;
        const refused = chain.tooMany;
        chain.safe += 1;
        for (let i = 0; i < 41; i++) pay(0, { block: chain.safe });
        pay(units, { block: chain.safe });
        const crowded = (): void => {
          chain.maxLogs = 40;
          let refusals = 0;
          chain.tooMany = (url) => {
            // The first node refuses; the second has no such limit.
            if (++refusals === 1) chain.maxLogs = Infinity;
            return refused(url);
          };
        };
        storeDown = "lisa-balances";
        crowded();
        await assert.rejects(settle());
        stuckFor(11 * 60_000);
        crowded();
        await assert.rejects(settle());
        assert.equal((await alarms("unreadable")).length, 0);
        storeDown = null;
        crowded();
        assert.equal((await settle()).credited, 1);
        assert.equal(await balance(), 5_000_000);
      });

    test("an account whose balance cannot be read does not hold up the others", async () => {
      const broken = `${uid}-broken`;
      const theirs = pay((await quoteFor(broken))!.units);
      pay((await quoteFor())!.units, { block: chain.safe + 2 });
      if (backend === "firestore")
        docs.set(`lisa-balances/${broken}`, {
          fields: { paidMicroUSD: { stringValue: "?" } },
          updateTime: "v",
        });
      else {
        fs.mkdirSync(path.join(homeForUid(broken), "billing"), { recursive: true });
        fs.writeFileSync(path.join(homeForUid(broken), "billing", "balance.json"), "{oops");
      }
      chain.safe += 10;
      assert.deepEqual(await settle(), { credited: 1, unmatched: 1, behind: 0 });
      assert.equal(await balance(), 5_000_000);
      const [opened] = await ticket(theirs);
      assert.equal(opened!.uid, broken);
      assert.match(opened!.note, /balance_corrupt/);
    });

    test("transfers to a wallet used before are still credited", async () => {
      const { units } = (await quoteFor())!;
      const moved = { ...cfg, watched: [WALLET, OLD_WALLET] };
      await settleWalletPayments(moved);
      pay(units, { to: OLD_WALLET });
      chain.safe += 10;
      assert.equal((await settleWalletPayments(moved)).credited, 1);
      assert.equal(await balance(), 5_000_000);
    });

    test("an hour without progress raises one alarm", async () => {
      await quoteFor();
      chain.down = new Set(cfg.rpc);
      chain.safe += 10;
      await assert.rejects(settle());
      assert.equal((await alarms("stalled")).length, 0);
      stuckFor(2 * 3_600_000);
      await assert.rejects(settle());
      await assert.rejects(settle());
      assert.equal((await alarms("stalled")).length, 1);

      // Getting further ends it, so the next hiccup is not an alarm.
      chain.down.clear();
      await settle();
      chain.down = new Set(cfg.rpc);
      await assert.rejects(settle());
      assert.equal((await alarms("stalled")).length, 1);
    });

    test("a node that stands still raises the alarm too", async () => {
      await quoteFor();
      await settle();
      await settle();
      stuckFor(2 * 3_600_000, "idleSince");
      await assert.rejects(settle(), /safe height has stopped/);
      assert.equal((await alarms("stalled")).length, 0, "a pause is not a stall");
      stuckFor(2 * 3_600_000);
      await assert.rejects(settle(), /safe height has stopped/);
      assert.equal((await alarms("stalled")).length, 1);
    });

    test("a damaged console store costs a ticket, not the credits", async () => {
      const { units } = (await quoteFor())!;
      if (backend === "file") {
        fs.mkdirSync(path.join(dir, "admin"), { recursive: true });
        fs.writeFileSync(path.join(dir, "admin", "state.json"), "{oops");
      } else
        docs.set("lisa-global/admin", { fields: { v: { stringValue: "?" } }, updateTime: "v" });
      pay(7_000_000);
      pay(units, { block: chain.safe + 2 });
      chain.safe += 10;
      assert.deepEqual(await settle(), { credited: 1, unmatched: 1, behind: 0 });
    });

    test("a long gap is read in ranges the nodes accept", async () => {
      const { units } = (await quoteFor())!;
      chain.safe += 250;
      pay(units, { block: chain.safe });
      assert.equal((await settle()).credited, 1);
      assert.ok(chain.ranges.length >= 3 && Math.max(...chain.ranges) < 100);

      // Out of time after one range: the next pass goes on from there.
      chain.safe += 4_000;
      pay(units, { block: chain.safe });
      assert.deepEqual(await settle(0), { credited: 0, unmatched: 0, behind: 3_900 });
      assert.equal((await alarms("behind")).length, 1);
      assert.deepEqual(await settle(), { credited: 1, unmatched: 0, behind: 0 });
    });

    test("one node down is covered by the other; none left loses nothing", async () => {
      const { units } = (await quoteFor())!;
      pay(units);
      chain.safe += 10;
      chain.down = new Set(cfg.rpc);
      await assert.rejects(settle(), /HTTP 429/);
      assert.equal(await balance(), 0);
      chain.down = new Set([cfg.rpc[0]!]);
      assert.equal((await settle()).credited, 1);
      assert.equal(await balance(), 5_000_000);
    });

    test("a node on another chain, or one that makes logs up, credits nothing", async () => {
      const { units } = (await quoteFor())!;
      const log = pay(units);
      chain.safe += 10;
      chain.chainId = 1952;
      await assert.rejects(settle(), /chain 1952/);
      chain.chainId = 196;
      for (const over of [
        { address: `0x${"9".repeat(40)}` },
        { topics: [TOPIC, "0x0", `0x${"2".repeat(64)}`] },
        { removed: true },
        { blockNumber: "0x1" },
        { data: "0x" },
        { transactionHash: null },
      ]) {
        log.over = over;
        await assert.rejects(settle(), /not asked for/, JSON.stringify(over));
      }
      assert.equal(await balance(), 0);
      delete log.over;
      assert.equal((await settle()).credited, 1);
    });

    test("nobody is quoted an amount before the chain can be watched", async () => {
      chain.down = new Set(cfg.rpc);
      await assert.rejects(quoteFor(), /HTTP 429/);
      chain.down.clear();
      await quoteFor();
      chain.down = new Set(cfg.rpc);
      assert.ok(await quoteFor(), "once watched, an outage only delays the credit");
    });

    test("deleting the account frees nothing: a late payment is reported, not given away", async () => {
      const { units } = (await quoteFor())!;
      await eraseWalletQuotes(uid);
      const log = pay(units);
      chain.safe += 10;
      assert.equal((await settle()).unmatched, 1);
      assert.equal((await ticket(log)).length, 1);
      assert.equal(await balance(), 0);
    });

    test("an amount changes hands only after a year, and never backwards in time", async () => {
      const { units } = (await quoteFor())!;
      // Someone whose first choice is the same amount gets the next one.
      const taken = `lisa-wallet-quotes/${units}`;
      const file = path.join(dir, "wallet-payments.json");
      const owner = (to: string, usedAt: number): void => {
        if (backend === "file") {
          const store = JSON.parse(fs.readFileSync(file, "utf8"));
          Object.assign(store.quotes[units], { uid: to, usedAt });
          fs.writeFileSync(file, JSON.stringify(store));
        } else {
          const fields = docs.get(taken)!.fields as Record<string, unknown>;
          fields.uid = { stringValue: to };
          fields.usedAt = { integerValue: String(usedAt) };
        }
      };
      owner("em-somebody-else", START);
      assert.equal((await quoteFor())!.units, units % 10 === 9 ? units + 2 : units + 1);

      // A year on it is ours, but not for money sent before that.
      owner("em-somebody-else", START - AMOUNT_HOLD_MS - DAY);
      const now = START + DAY;
      assert.equal((await quoteFor(uid, "5", now))!.units, units);
      const early = pay(units);
      chain.safe += 10;
      assert.equal((await settle()).unmatched, 1);
      assert.equal((await ticket(early)).length, 1);
      assert.equal(await balance(), 0);
    });

    if (backend === "firestore")
      test("a stray payment is not passed over while its ticket cannot be saved", async () => {
        await quoteFor();
        const stray = pay(7_000_000);
        chain.safe += 10;
        storeDown = "lisa-global/admin";
        await assert.rejects(settle());
        storeDown = null;
        assert.equal((await settle()).unmatched, 1);
        assert.equal((await ticket(stray)).length, 1);
      });

    if (backend === "firestore")
      test("the page hears of a credit even if its details are not saved", async () => {
        pay((await quoteFor())!.units);
        chain.safe += 10;
        storeDown = "lisa-payment-details";
        assert.equal((await settle()).credited, 1);
        assert.equal((await quoteFor())!.payments, 1);
      });

    if (backend === "firestore")
      test("a store outage keeps the payment for the next pass", async () => {
        const { units } = (await quoteFor())!;
        pay(units);
        chain.safe += 10;
        storeDown = "lisa-balances";
        await assert.rejects(settle());
        storeDown = null;
        assert.equal((await settle()).credited, 1);
        assert.equal(await balance(), 5_000_000);
      });
  });
}
