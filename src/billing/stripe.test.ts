import { test, describe } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const {
  stripeConfig,
  STRIPE_PACKS,
  createCheckoutSession,
  verifyStripeSignature,
  classifyStripeEvent,
  sessionForPaymentIntent,
  paymentMethodForIntent,
} = await import("./stripe.js");

describe("stripe config + packs", () => {
  test("unset env → nulls; packs mirror the IAP face economics", () => {
    assert.deepEqual(stripeConfig({}), {
      secretKey: null,
      webhookSecret: null,
      stablecoin: false,
    });
    assert.equal(STRIPE_PACKS["5"]!.faceMicroUSD, 5_000_000);
    assert.equal(STRIPE_PACKS["10"]!.faceMicroUSD, 10_500_000);
    assert.equal(STRIPE_PACKS["20"]!.faceMicroUSD, 22_000_000);
  });
});

describe("checkout session creation", () => {
  test("builds the form-encoded request with metadata + ad-hoc price", async () => {
    let captured: { url: string; body: string } | null = null;
    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      captured = { url: String(url), body: String(init?.body) };
      return new Response(JSON.stringify({ id: "cs_123", url: "https://checkout.stripe.com/x" }), {
        status: 200,
      });
    }) as typeof fetch;
    const s = await createCheckoutSession(
      "em-abc",
      "10",
      "https://cloud.meetlisa.ai",
      { secretKey: "sk_test", webhookSecret: null },
      fakeFetch,
    );
    assert.equal(s?.id, "cs_123");
    const body = new URLSearchParams(captured!.body);
    assert.equal(body.get("metadata[uid]"), "em-abc");
    assert.equal(body.get("metadata[pack]"), "10");
    assert.equal(body.get("line_items[0][price_data][unit_amount]"), "999");
    assert.match(body.get("success_url")!, /\/account\?paid=1/);
  });

  /** Records each request body and answers from `replies` in order. */
  function stripeStub(...replies: Array<[number, unknown]>) {
    const bodies: URLSearchParams[] = [];
    const fetchFn = (async (_url: unknown, init?: RequestInit) => {
      bodies.push(new URLSearchParams(String(init?.body)));
      const [status, body] = replies[bodies.length - 1]!;
      return new Response(JSON.stringify(body), { status });
    }) as typeof fetch;
    return { bodies, fetchFn };
  }
  const created: [number, unknown] = [200, { id: "cs_1", url: "https://checkout.stripe.com/x" }];
  const buy = (cfg: { stablecoin?: boolean }, fetchFn: typeof fetch) =>
    createCheckoutSession(
      "u",
      "5",
      "https://x",
      { webhookSecret: null, ...cfg, secretKey: "sk" },
      fetchFn,
    );
  const EXCLUDE = "excluded_payment_method_types[0]";

  test("stablecoins stay out of Checkout until the switch is exactly 1", async () => {
    for (const [value, on] of [
      [undefined, false],
      ["", false],
      ["0", false],
      ["true", false],
      ["1", true],
    ] as const) {
      const { bodies, fetchFn } = stripeStub(created);
      await buy(stripeConfig({ LISA_STRIPE_STABLECOIN: value }), fetchFn);
      assert.equal(bodies.length, 1, String(value));
      assert.equal(bodies[0]!.get(EXCLUDE), on ? null : "crypto", String(value));
    }
  });

  test("an API version without the exclusion falls back to cards, never to crypto", async () => {
    const { bodies, fetchFn } = stripeStub(
      [400, { error: { param: "excluded_payment_method_types", message: "unknown parameter" } }],
      created,
    );
    assert.equal((await buy({}, fetchFn))?.id, "cs_1");
    assert.equal(bodies.length, 2);
    assert.equal(bodies[1]!.get(EXCLUDE), null);
    assert.equal(bodies[1]!.get("payment_method_types[0]"), "card");
  });

  test("a refusal that names no parameter gets the same single retry", async () => {
    const { bodies, fetchFn } = stripeStub([400, "not an object"], created);
    assert.equal((await buy({}, fetchFn))?.id, "cs_1");
    assert.equal(bodies[1]!.get("payment_method_types[0]"), "card");

    const refused: [number, unknown] = [400, { error: { param: "line_items" } }];
    const twice = stripeStub(refused, refused, created);
    assert.equal(await buy({}, twice.fetchFn), null);
    assert.equal(twice.bodies.length, 2);
  });

  test("an outage is not retried, and neither is a refusal without the exclusion", async () => {
    const down = stripeStub([500, { error: {} }], created);
    assert.equal(await buy({}, down.fetchFn), null);
    assert.equal(down.bodies.length, 1);

    const refused = stripeStub([400, { error: {} }], created);
    assert.equal(await buy({ stablecoin: true }, refused.fetchFn), null);
    assert.equal(refused.bodies.length, 1);
  });

  test("unknown pack or missing key → null, no network call", async () => {
    const boom = (async () => {
      throw new Error("no");
    }) as unknown as typeof fetch;
    assert.equal(
      await createCheckoutSession(
        "u",
        "99",
        "https://x",
        { secretKey: "sk", webhookSecret: null },
        boom,
      ),
      null,
    );
    assert.equal(
      await createCheckoutSession(
        "u",
        "5",
        "https://x",
        { secretKey: null, webhookSecret: null },
        boom,
      ),
      null,
    );
  });
});

describe("webhook signature", () => {
  const secret = "whsec_test";
  const sign = (payload: string, t: number) =>
    `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;

  test("valid signature within tolerance passes; wrong secret fails", () => {
    const payload = JSON.stringify({ type: "checkout.session.completed" });
    const t = 1_753_000_000;
    const header = sign(payload, t);
    assert.equal(verifyStripeSignature(payload, header, secret, t * 1000), true);
    assert.equal(verifyStripeSignature(payload, header, "whsec_other", t * 1000), false);
    assert.equal(verifyStripeSignature(payload + "x", header, secret, t * 1000), false);
  });

  test("stale timestamp / malformed header fail", () => {
    const payload = "{}";
    const t = 1_753_000_000;
    assert.equal(verifyStripeSignature(payload, sign(payload, t), secret, (t + 600) * 1000), false);
    assert.equal(verifyStripeSignature(payload, "v1=deadbeef", secret, t * 1000), false);
    assert.equal(verifyStripeSignature(payload, "", secret, t * 1000), false);
  });
});

describe("event classification", () => {
  test("completed checkout → credit with uid/pack; refund → payment_intent; else ignore", () => {
    const credit = classifyStripeEvent({
      type: "checkout.session.completed",
      data: {
        object: { id: "cs_1", payment_status: "paid", metadata: { uid: "em-x", pack: "20" } },
      },
    });
    assert.deepEqual(credit, { kind: "credit", id: "cs_1", uid: "em-x", pack: "20" });
    const refund = classifyStripeEvent({
      type: "charge.refunded",
      data: { object: { payment_intent: "pi_9" } },
    });
    assert.equal(refund.kind, "refund");
    assert.equal(refund.id, "pi_9");
    assert.equal(
      classifyStripeEvent({ type: "invoice.paid", data: { object: {} } }).kind,
      "ignore",
    );
  });

  test("an unpaid completed session is not credited; async success is", () => {
    const meta = { uid: "em-x", pack: "5" };
    assert.equal(
      classifyStripeEvent({
        type: "checkout.session.completed",
        data: { object: { id: "cs_2", payment_status: "unpaid", metadata: meta } },
      }).kind,
      "ignore",
    );
    assert.equal(
      classifyStripeEvent({
        type: "checkout.session.completed",
        data: { object: { id: "cs_2", metadata: meta } },
      }).kind,
      "ignore",
    );
    assert.deepEqual(
      classifyStripeEvent({
        type: "checkout.session.async_payment_succeeded",
        data: { object: { id: "cs_2", payment_status: "paid", metadata: meta } },
      }),
      { kind: "credit", id: "cs_2", uid: "em-x", pack: "5" },
    );
    assert.equal(
      classifyStripeEvent({
        type: "checkout.session.async_payment_failed",
        data: { object: { id: "cs_2", payment_status: "unpaid", metadata: meta } },
      }).kind,
      "ignore",
    );
  });

  test("a partial refund is reported, not clawed back as a full pack", () => {
    const partial = classifyStripeEvent({
      type: "charge.refunded",
      data: {
        object: { payment_intent: "pi_3", amount: 1999, amount_refunded: 500, refunded: false },
      },
    });
    assert.deepEqual(partial, {
      kind: "partial_refund",
      id: "pi_3",
      refundedCents: 500,
      amountCents: 1999,
    });
    const full = classifyStripeEvent({
      type: "charge.refunded",
      data: {
        object: { payment_intent: "pi_3", amount: 1999, amount_refunded: 1999, refunded: true },
      },
    });
    assert.deepEqual(full, { kind: "refund", id: "pi_3" });
  });
});

describe("Stripe lookups", () => {
  const cfg = { secretKey: "sk", webhookSecret: null };
  const answer = (status: number, body: string) =>
    (async () => new Response(body, { status })) as unknown as typeof fetch;

  test("null only when Stripe says there is no session; not knowing throws", async () => {
    assert.equal(await sessionForPaymentIntent("pi", cfg, answer(200, '{"data":[]}')), null);
    for (const status of [400, 401, 403, 429, 500, 503])
      await assert.rejects(sessionForPaymentIntent("pi", cfg, answer(status, "{}")), /HTTP/);
    await assert.rejects(sessionForPaymentIntent("pi", cfg, answer(200, "{}")), /no list/);
    await assert.rejects(sessionForPaymentIntent("pi", cfg, answer(200, "<html>")));
    await assert.rejects(sessionForPaymentIntent("pi", cfg, answer(200, '{"data":[{}]}')), /id/);
    await assert.rejects(
      sessionForPaymentIntent("pi", { ...cfg, secretKey: null }, answer(200, '{"data":[]}')),
      /STRIPE_SECRET_KEY/,
    );
  });

  test("the payment method leaves the wallet address and transaction hash behind", async () => {
    const charges = JSON.stringify({
      data: [
        { paid: false, payment_method_details: { type: "card" } },
        {
          paid: true,
          payment_method_details: {
            type: "crypto",
            crypto: {
              buyer_address: "0xWALLET",
              fingerprint: "FINGERPRINT",
              network: "base",
              token_currency: "usdc",
              transaction_hash: "0xHASH",
            },
          },
        },
      ],
    });
    assert.deepEqual(await paymentMethodForIntent("pi", cfg, answer(200, charges)), {
      method: "stablecoin",
      token: "usdc",
      network: "base",
    });
  });

  test("card, other and unknown methods", async () => {
    const of = (details: unknown) =>
      paymentMethodForIntent(
        "pi",
        cfg,
        answer(200, JSON.stringify({ data: [{ paid: true, payment_method_details: details }] })),
      );
    assert.deepEqual(await of({ type: "card" }), { method: "card" });
    assert.deepEqual(await of({ type: "link" }), { method: "other" });
    assert.deepEqual(await of({ type: "crypto" }), { method: "stablecoin" });
    assert.deepEqual(await of({ type: "crypto", crypto: { network: "Not A Label" } }), {
      method: "stablecoin",
    });
    assert.equal(await of(null), null);
  });
});

describe("refund updates", () => {
  const event = (type: string, status: string) =>
    classifyStripeEvent({
      type,
      data: { object: { id: "re_1", payment_intent: "pi_1", amount: 499, status } },
    });

  test("status maps to where the money is; a cancelled refund never reached the customer", () => {
    for (const [status, state] of [
      ["pending", "pending"],
      ["requires_action", "pending"],
      ["succeeded", "succeeded"],
      ["failed", "failed"],
      ["canceled", "failed"],
    ])
      assert.deepEqual(event("refund.updated", status!), {
        kind: "refund_update",
        id: "pi_1",
        refundId: "re_1",
        refundState: state,
        refundedCents: 499,
      });
    assert.equal(event("refund.failed", "failed").refundState, "failed");
    assert.equal(event("refund.updated", "something_new").kind, "ignore");
  });
});
