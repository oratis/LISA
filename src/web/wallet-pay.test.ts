/**
 * Wallet payments through the real hosted server: who may ask for an amount,
 * what the page gets back, and the operator's refund. The chain is a stub.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lisa-wallet-routes-"));
const HEX = "ab".repeat(20);
Object.assign(process.env, {
  LISA_HOME: dir,
  CLAUDE_HOME: path.join(dir, "claude"),
  LISA_EDITION: "cloud",
  LISA_PUBLIC_ORIGIN: "https://cloud.example.com",
  LISA_SOUL_GIT: "0",
  LISA_MAIL_POLL_MINUTES: "0",
  LISA_CONSOLE_ENABLED: "1",
  LISA_CONSOLE_ORIGIN: "https://console.example.com",
  LISA_ADMIN_EMAILS: "owner@example.com",
  LISA_WEB_TOKEN: "wallet-routes-test-master",
  LISA_SWEEP_TOKEN: "wallet-routes-test-sweep",
  LISA_XLAYER_ADDRESS: `XKO${HEX}`,
});
for (const name of ["LISA_FIRESTORE", "LISA_REVIEWER_SEED", "STRIPE_SECRET_KEY"])
  delete process.env[name];

const { startWebServer } = await import("./server.js");
const { createEmailAccount, ensureSeededAccount } = await import("./accounts.js");
const { loadOrCreateSessionSecret, mintSession } = await import("./sessions-auth.js");
const { consoleSecret } = await import("../admin/http.js");
const { mutateAdminState, readAdminState } = await import("../admin/store.js");
const { homeForUid, homeScope } = await import("../paths.js");
const { readBalance } = await import("../billing/quota.js");
const { XLAYER_TOKENS } = await import("../billing/xlayer.js");

const HASH = `0x${"c".repeat(64)}`;
let safe = 1_000;
let units = 0;
let nodeDown = false;
const originalFetch = globalThis.fetch;
let server: Awaited<ReturnType<typeof startWebServer>>;
let base: string;
let member: { uid: string };
let auth: Record<string, string>;
let operator: Record<string, string>;

const hex = (n: number): string => `0x${n.toString(16)}`;
function chainAnswer(method: string, params: unknown[]): unknown {
  const wallet = `0x${"0".repeat(24)}${HEX}`;
  if (method === "eth_chainId") return hex(196);
  if (method === "eth_getBlockByNumber")
    return { number: hex(safe), timestamp: hex(Math.floor(Date.now() / 1000)) };
  const { topics, toBlock } = params[0] as { topics: string[]; toBlock: string };
  return units === 0 || Number(toBlock) < 1_005
    ? []
    : [
        {
          address: XLAYER_TOKENS[0].contract,
          topics: [topics[0], wallet, wallet],
          data: `0x${units.toString(16).padStart(64, "0")}`,
          blockNumber: hex(1_005),
          transactionHash: HASH,
          logIndex: "0x0",
        },
      ];
}

before(async () => {
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (target.startsWith("http://127.0.0.1:")) return originalFetch(url, init);
    if (nodeDown || !/xlayer/.test(target)) throw new Error("unexpected external request");
    const { method, params } = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ result: chainAnswer(method, params) }));
  };
  const owner = await ensureSeededAccount("owner@example.com", "wallet-test-password");
  const payer = await ensureSeededAccount("payer@example.com", "wallet-test-password");
  member = payer;
  const secret = loadOrCreateSessionSecret();
  server = await startWebServer({
    port: 0,
    host: "127.0.0.1",
    tools: [],
    model: "claude-haiku-5-5",
    thinking: false,
    reflect: false,
    idleMinutes: 0,
    hooks: [],
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  auth = {
    authorization: `Bearer ${mintSession(payer.uid, secret, { sv: payer.sessionVersion })}`,
  };
  operator = {
    origin: "https://console.example.com",
    "x-lisa-console": "1",
    cookie: `lisa_console=${mintSession(owner.uid, consoleSecret(secret), { sv: owner.sessionVersion })}`,
  };
});

after(async () => {
  globalThis.fetch = originalFetch;
  server?.closeAllConnections();
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(dir, { recursive: true, force: true });
});

async function post(url: string, body: unknown, headers: Record<string, string> = auth) {
  const res = await fetch(base + url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text.startsWith("{") ? JSON.parse(text) : text };
}
const balance = async () =>
  (await homeScope.run(homeForUid(member.uid), () => readBalance())).paidMicroUSD;

test("the page learns that wallets are accepted, and only accounts get an amount", async () => {
  const config = (await (await fetch(`${base}/api/auth/config`)).json()) as { wallet: boolean };
  assert.equal(config.wallet, true);
  assert.equal((await post("/api/billing/wallet/quote", { pack: "5" }, {})).status, 401);
  assert.equal((await post("/api/billing/wallet/quote", { pack: "nope" })).status, 400);
  assert.equal((await post("/api/billing/wallet/quote", {})).status, 400);
});

test("an unreachable chain answers 503 instead of asking for money", async () => {
  nodeDown = true;
  const refused = await post("/api/billing/wallet/quote", { pack: "10" });
  nodeDown = false;
  assert.equal(refused.status, 503);
  assert.equal(refused.body.error, "wallet_unavailable");
});

test("quote, pay, credit, refund", async () => {
  const quote = (await post("/api/billing/wallet/quote", { pack: "5" })).body;
  assert.match(quote.amount, /^4\.99\d{4}$/);
  assert.equal(quote.address, `0x${HEX}`);
  assert.equal(quote.chainId, 196);
  assert.equal(quote.payments, 0);

  units = Number(quote.units);
  safe = 1_010;
  // The scheduler alone must settle it, with no page open.
  const sweep = { authorization: "Bearer wallet-routes-test-sweep" };
  assert.equal((await post("/internal/autonomy/sweep", {}, sweep)).status, 200);
  assert.equal(await balance(), 5_000_000);
  const seen = (await post("/api/billing/wallet/check", { pack: "5" })).body;
  assert.equal(seen.payments, 1);

  const refund = { action: "wallet_refund", id: `xlayer-${HASH}-0`, reason: "已从钱包原路退回" };
  const act = (body: unknown) => post("/console/api/action", body, operator);
  assert.equal((await act({ ...refund, id: "stripe-cs_1" })).status, 400);
  assert.equal((await act({ ...refund, id: `xlayer-0x${"d".repeat(64)}-0` })).status, 404);
  assert.equal(await balance(), 5_000_000);
  assert.equal((await act(refund)).status, 200);
  assert.equal(await balance(), 0);
  const { audit } = await readAdminState();
  assert.ok(audit.some((a) => a.action === "wallet_refund" && a.target === member.uid));
});

test("an unconfirmed sign-up takes no amount, and checking hands none out", async () => {
  const fresh = await createEmailAccount("new@example.com", "wallet-test-password");
  const token = mintSession(fresh.uid, loadOrCreateSessionSecret(), { sv: fresh.sessionVersion });
  const refused = await post(
    "/api/billing/wallet/quote",
    { pack: "5" },
    { authorization: `Bearer ${token}` },
  );
  assert.equal(refused.status, 403);
  assert.equal(refused.body.error, "verified_account_required");
  const unknown = await post("/api/billing/wallet/check", { pack: "20" });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.error, "no_quote");
});

test("the operator's checkout switch stops new amounts, not credits on the way", async () => {
  await mutateAdminState((s) => {
    s.settings.features.checkout = false;
  });
  assert.equal((await post("/api/billing/wallet/quote", { pack: "5" })).status, 503);
  assert.equal((await post("/api/billing/wallet/check", { pack: "5" })).status, 200);
});
