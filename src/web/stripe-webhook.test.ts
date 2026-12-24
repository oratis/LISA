/**
 * The Stripe webhook end to end on the hosted edition: signed event in, balance
 * out. The rule under test is the status code — Stripe redelivers anything that
 * is not a 2xx, so 200 must mean "settled" and never "could not find out".
 */
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { Provider } from "../providers/types.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lisa-stripe-webhook-"));
const WEBHOOK_SECRET = "whsec_test";
process.env.LISA_HOME = dir;
process.env.CLAUDE_HOME = path.join(dir, "claude");
process.env.LISA_EDITION = "cloud";
process.env.LISA_PUBLIC_ORIGIN = "https://cloud.example.com";
process.env.LISA_SOUL_GIT = "0";
process.env.LISA_SOUL_NO_GIT = "1";
process.env.LISA_MAIL_POLL_MINUTES = "0";
process.env.LISA_CONSOLE_ENABLED = "1";
process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
for (const name of [
  "LISA_WEB_TOKEN",
  "LISA_FIRESTORE",
  "LISA_FIRESTORE_PROJECT",
  "GOOGLE_CLOUD_PROJECT",
  "LISA_STRIPE_STABLECOIN",
])
  delete process.env[name];

const { startWebServer } = await import("./server.js");
const { homeScope, homeForUid } = await import("../paths.js");
const { readBalance } = await import("../billing/quota.js");
const { readPaymentDetails, listPaymentDetails } = await import("../billing/payment-details.js");
const { readAdminState } = await import("../admin/store.js");
const { funnelDir, readFunnel } = await import("../billing/funnel.js");

const provider: Provider = {
  name: "fixture",
  runTurn: () => Promise.reject(new Error("no model call expected")),
};

type Reply = { status: number; body: unknown };
/** What the fake Stripe answers, per endpoint. Reset before every test. */
let sessions: Reply;
let charges: Reply;
const originalFetch = globalThis.fetch;
let server: Awaited<ReturnType<typeof startWebServer>>;
let base: string;

const WALLET = "0xWALLETADDRESS";
const HASH = "0xTRANSACTIONHASH";
const cryptoCharge = {
  paid: true,
  payment_method_details: {
    type: "crypto",
    crypto: {
      buyer_address: WALLET,
      transaction_hash: HASH,
      network: "base",
      token_currency: "usdc",
    },
  },
};

before(async () => {
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (target.startsWith("http://127.0.0.1:")) return originalFetch(url, init);
    for (const [prefix, reply] of [
      ["https://api.stripe.com/v1/checkout/sessions?", sessions],
      ["https://api.stripe.com/v1/charges?", charges],
    ] as const)
      if (target.startsWith(prefix))
        return new Response(JSON.stringify(reply.body), { status: reply.status });
    throw new Error("unexpected external request");
  };
  server = await startWebServer({
    port: 0,
    host: "127.0.0.1",
    tools: [],
    model: "claude-haiku-5-5",
    thinking: false,
    reflect: false,
    idleMinutes: 0,
    hooks: [],
    provider,
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  globalThis.fetch = originalFetch;
  server?.closeAllConnections();
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(dir, { recursive: true, force: true });
});

let n = 0;
let uid: string;
let session: string;
let payment: string;
let transactionId: string;
beforeEach(() => {
  n++;
  uid = `em-payer-${n}`;
  session = `cs_test_${n}`;
  payment = `pi_test_${n}`;
  transactionId = `stripe-${session}`;
  sessions = { status: 200, body: { data: [{ id: session, metadata: { uid, pack: "5" } }] } };
  charges = { status: 200, body: { data: [cryptoCharge] } };
});

async function deliver(
  type: string,
  object: Record<string, unknown>,
  ageHours = 0,
): Promise<number> {
  const t = Math.floor(Date.now() / 1000);
  const raw = JSON.stringify({ type, created: t - ageHours * 3600, data: { object } });
  const v1 = crypto.createHmac("sha256", WEBHOOK_SECRET).update(`${t}.${raw}`).digest("hex");
  const res = await fetch(`${base}/api/billing/stripe/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=${v1}` },
    body: raw,
  });
  await res.text();
  return res.status;
}
const paid = () =>
  deliver("checkout.session.completed", {
    id: session,
    payment_status: "paid",
    payment_intent: payment,
    metadata: { uid, pack: "5" },
  });
const refunded = (ageHours = 0) =>
  deliver(
    "charge.refunded",
    { payment_intent: payment, amount: 499, amount_refunded: 499, refunded: true },
    ageHours,
  );
const refundEvent = (type: string, status: string, id = `re_${n}`) =>
  deliver(type, { id, payment_intent: payment, amount: 499, status });
const balance = async () =>
  (await homeScope.run(homeForUid(uid), () => readBalance())).paidMicroUSD;
const tickets = async (id = `stripe-refund-re_${n}`) =>
  (await readAdminState()).tickets.filter((t) => t.id === id);

test("a refund whose lookup fails is retried, then clawed back once", async () => {
  assert.equal(await paid(), 200);
  assert.equal(await balance(), 5_000_000);

  const found = sessions;
  for (const status of [500, 429, 401]) {
    sessions = { status, body: { error: {} } };
    assert.equal(await refunded(), 500, `HTTP ${status} from Stripe must not be acknowledged`);
    assert.equal(await balance(), 5_000_000);
  }

  sessions = found;
  assert.equal(await refunded(), 200);
  assert.equal(await balance(), 0);
  assert.equal(await refunded(), 200);
  assert.equal(await balance(), 0, "a redelivered refund is clawed back only once");
});

test("a refund that overtakes its payment waits for the credit", async () => {
  assert.equal(await refunded(), 500);
  assert.equal(await paid(), 200);
  assert.equal(await balance(), 5_000_000);
  assert.equal(await refunded(), 200);
  assert.equal(await balance(), 0);
});

test("a refund whose credit never comes ends as one ticket, not endless failures", async () => {
  const id = `stripe-refund-uncredited-${transactionId}`;
  assert.equal(await refunded(23), 500);
  assert.equal((await tickets(id)).length, 0);
  assert.equal(await refunded(25), 200);
  assert.equal(await refunded(30), 200);
  assert.equal((await tickets(id)).length, 1);
  assert.equal(await balance(), 0);
});

test("a dispute opens one ticket and leaves the balance alone", async () => {
  assert.equal(await paid(), 200);
  const dispute = { id: `dp_${n}`, payment_intent: payment, amount: 499 };
  const found = sessions;
  sessions = { status: 503, body: {} };
  assert.equal(await deliver("charge.dispute.created", dispute), 500);
  sessions = { status: 200, body: { data: [] } };
  assert.equal(await deliver("charge.dispute.created", dispute), 200); // another product's
  assert.equal((await tickets(`stripe-dispute-dp_${n}`)).length, 0);
  sessions = found;
  assert.equal(await deliver("charge.dispute.created", dispute), 200);
  assert.equal(await deliver("charge.dispute.created", dispute), 200);
  assert.equal((await tickets(`stripe-dispute-dp_${n}`)).length, 1);
  assert.equal(await balance(), 5_000_000);
});

test("a payment for a pack we stopped selling is reported, not dropped", async () => {
  const object = { id: session, payment_status: "paid", metadata: { uid, pack: "retired" } };
  assert.equal(await deliver("checkout.session.completed", object), 200);
  assert.equal((await tickets(`stripe-unknown-pack-${session}`)).length, 1);
  assert.equal(await balance(), 0);
});

test("a refund on a pack no longer sold is still clawed back", async () => {
  assert.equal(await paid(), 200);
  sessions = { status: 200, body: { data: [{ id: session, metadata: { uid, pack: "retired" } }] } };
  assert.equal(await refunded(), 200);
  assert.equal(await balance(), 0);
});

test("a refund that is not a LISA pack is acknowledged and changes nothing", async () => {
  assert.equal(await paid(), 200);
  for (const data of [[], [{ id: "cs_other_product", metadata: {} }]]) {
    sessions = { status: 200, body: { data } };
    assert.equal(await refunded(), 200);
  }
  assert.equal(await balance(), 5_000_000);
});

test("the payment method is recorded without the wallet or the transaction hash", async () => {
  assert.equal(await paid(), 200);
  const { updatedAt, ...details } = (await readPaymentDetails(transactionId))!;
  assert.ok(updatedAt > 0);
  assert.deepEqual(details, {
    transactionId,
    provider: "stripe",
    method: "stablecoin",
    token: "usdc",
    network: "base",
  });
  assert.equal((await listPaymentDetails()).get(transactionId)?.token, "usdc");
  const files = fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => fs.readFileSync(path.join(f.parentPath, f.name), "utf8"));
  assert.ok(files.some((text) => text.includes("stablecoin")));
  assert.ok(!files.some((text) => text.includes(WALLET) || text.includes(HASH)));
});

test("a failed method lookup never fails the credit, and a redelivery fills it in", async () => {
  charges = { status: 500, body: {} };
  assert.equal(await paid(), 200);
  assert.equal(await balance(), 5_000_000);
  assert.equal(await readPaymentDetails(transactionId), null);

  charges = {
    status: 200,
    body: { data: [{ paid: true, payment_method_details: { type: "card" } }] },
  };
  assert.equal(await paid(), 200);
  assert.equal(await balance(), 5_000_000, "still credited once");
  assert.equal((await readPaymentDetails(transactionId))?.method, "card");
});

test("a failed refund opens one ticket and leaves the balance to an operator", async () => {
  assert.equal(await paid(), 200);
  assert.equal(await refunded(), 200);
  assert.equal(await refundEvent("refund.updated", "pending"), 200);
  assert.equal((await readPaymentDetails(transactionId))?.refundState, "pending");
  assert.equal((await tickets()).length, 0);

  assert.equal(await refundEvent("refund.failed", "failed"), 200);
  assert.equal(await refundEvent("refund.updated", "failed"), 200);
  assert.equal(await refundEvent("refund.updated", "pending"), 200); // late, out of order
  const [ticket, ...extra] = await tickets();
  assert.equal(extra.length, 0);
  assert.equal(ticket?.uid, uid);
  assert.equal(ticket?.status, "open");
  assert.equal((await readPaymentDetails(transactionId))?.refundState, "failed");
  assert.equal(await balance(), 0, "restoring the credit is not automatic");

  await new Promise((r) => setTimeout(r, 50)); // recordFunnel appends asynchronously
  const failures = readFunnel(funnelDir(), 0).filter((r) => r.event === "refund_failed");
  assert.equal(failures.length, 1);
});

test("a refund that failed stays marked failed when another one succeeds", async () => {
  assert.equal(await paid(), 200);
  assert.equal(await refundEvent("refund.failed", "failed"), 200);
  assert.equal(await refundEvent("refund.updated", "succeeded", `re_second_${n}`), 200);
  assert.equal((await readPaymentDetails(transactionId))?.refundState, "failed");
});

test("a refund refused over a dispute warns against paying twice", async () => {
  assert.equal(await paid(), 200);
  const failure_reason = "charge_for_pending_refund_disputed";
  const object = { id: `re_${n}`, payment_intent: payment, status: "failed", failure_reason };
  assert.equal(await deliver("refund.failed", object), 200);
  const [ticket] = await tickets();
  assert.match(ticket!.note, new RegExp(failure_reason));
  assert.match(ticket!.note, /不要另外退款/);
});

test("a failed refund that cannot be looked up is retried, not dropped", async () => {
  assert.equal(await paid(), 200);
  const found = sessions;
  sessions = { status: 503, body: {} };
  assert.equal(await refundEvent("refund.failed", "failed"), 500);
  assert.equal((await tickets()).length, 0);
  sessions = found;
  assert.equal(await refundEvent("refund.failed", "failed"), 200);
  assert.equal((await tickets()).length, 1);
});
