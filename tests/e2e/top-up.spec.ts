import { expect, test, type Page } from "@playwright/test";
import { startLisa, type LisaInstance } from "./helpers/lisa-server.js";

/**
 * Finding the way to pay: Settings, a refused turn, and the account page. The
 * hosted answers are stubbed — nothing here signs in or reaches Stripe.
 */
test.describe("top-up entry points", () => {
  let lisa: LisaInstance;
  test.beforeAll(async () => {
    lisa = await startLisa({ label: "top-up" });
  });
  test.afterAll(async () => {
    await lisa?.stop();
  });

  const hosted = (page: Page) =>
    page.route("**/api/edition", (route) =>
      route.fulfill({ json: { edition: "cloud", macOnlyDisabled: [] } }),
    );
  const refuseChat = (page: Page, status: number, body: unknown) =>
    page.route("**/chat", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status, json: body })
        : route.fallback(),
    );
  async function send(page: Page) {
    await page.goto(lisa.baseURL);
    await page.locator("#input").fill("hello");
    await page.locator("#sendBtn").click();
  }

  test("Settings links to the account page on the hosted edition only", async ({ page }) => {
    await page.goto(lisa.baseURL);
    await page.locator('button[data-view="settings"]').click();
    await expect(page.locator("#setTheme")).toBeVisible();
    await expect(page.locator("#setAccount")).toHaveCount(0);

    await hosted(page);
    await page.reload();
    await page.locator('button[data-view="settings"]').click();
    await expect(page.locator("#setAccount")).toHaveAttribute("href", "/account");
  });

  for (const code of ["quota_exhausted", "premium_requires_balance"]) {
    test(`a turn refused with ${code} offers credits, not raw JSON`, async ({ page }) => {
      await hosted(page);
      await refuseChat(page, 402, { error: code, tier: "free", message: "server copy" });
      await send(page);
      const error = page.locator(".err-block");
      await expect(error.locator(".err-topup")).toHaveAttribute("href", "/account");
      await expect(error.locator(".err-detail")).not.toContainText("{");
      await expect(error.locator(".err-detail")).toContainText(/credits/i);
    });
  }

  test("a paused service never sends anyone to pay", async ({ page }) => {
    await hosted(page);
    await refuseChat(page, 402, { error: "service_paused", message: "LISA Cloud is paused." });
    await send(page);
    await expect(page.locator(".err-detail")).toHaveText("LISA Cloud is paused.");
    await expect(page.locator(".err-topup")).toHaveCount(0);
  });

  const account = async (page: Page, config: Record<string, boolean>) => {
    await page.route("**/api/auth/config", (route) => route.fulfill({ json: config }));
    await page.goto(`${lisa.baseURL}/account`);
  };

  test("the stablecoin note shows only where stablecoins are offered", async ({ page }) => {
    await account(page, { stripe: true, stripeStablecoin: false });
    await expect(page.locator("#topup")).toBeVisible();
    await expect(page.locator("#stablecoin-note")).toBeHidden();
    await account(page, { stripe: true, stripeStablecoin: true });
    await expect(page.locator("#stablecoin-note")).toBeVisible();
  });

  test("a checkout that does not open says so and can be tried again", async ({ page }) => {
    await account(page, { stripe: true });
    await page.route("**/api/billing/stripe/checkout", (route) =>
      route.fulfill({ status: 400, json: { error: "checkout_failed" } }),
    );
    const pack = page.locator('[data-pack="5"]');
    await pack.click();
    await expect(page.locator("#topup-error")).toBeVisible();
    await expect(pack).toBeEnabled();
  });

  const quote = {
    pack: "5",
    amount: "4.994213",
    units: "4994213",
    address: `0x${"ab".repeat(20)}`,
    chainId: 196,
    tokens: [{ symbol: "USDC", contract: `0x${"cd".repeat(20)}` }],
    payments: 0,
  };

  test("paying from a wallet: the exact amount, then the credit arrives", async ({ page }) => {
    await page.clock.install();
    await account(page, { stripe: true, wallet: false });
    await expect(page.locator("#walletpay")).toBeHidden();

    await account(page, { stripe: false, wallet: true });
    await expect(page.locator("#topup")).toBeHidden();
    await page.route("**/api/billing/wallet/quote", (route) => route.fulfill({ json: quote }));
    let payments = 0;
    await page.route("**/api/billing/wallet/check", (route) =>
      route.fulfill({ json: { ...quote, payments } }),
    );
    await page.locator('[data-wallet-pack="5"]').click();
    await expect(page.locator("#wallet-amount")).toHaveText("4.994213");
    await expect(page.locator("#wallet-address")).toHaveText(quote.address);
    await expect(page.locator("#wallet-send")).toBeHidden(); // no wallet in this browser

    await page.clock.runFor(16_000);
    await expect(page.locator("#wallet-status")).toContainText("Waiting");
    payments = 1;
    await page.clock.runFor(16_000);
    await expect(page.locator("#wallet-status")).toContainText("Payment received");
  });

  test("a browser wallet is handed the exact transfer and nothing else", async ({ page }) => {
    await page.addInitScript(() => {
      const calls: unknown[] = [];
      let refuse = true;
      Object.assign(window, {
        calls,
        okxwallet: {
          request: async (call: { method: string }) => {
            calls.push(call);
            if (call.method === "eth_requestAccounts") return [`0x${"11".repeat(20)}`];
            if (call.method === "eth_chainId") return "0xc4";
            if (call.method !== "eth_sendTransaction") return null;
            if (refuse) {
              refuse = false;
              throw Object.assign(new Error("rejected"), { code: 4001 });
            }
            return `0x${"22".repeat(32)}`;
          },
        },
      });
    });
    await account(page, { wallet: true });
    await page.route("**/api/billing/wallet/quote", (route) => route.fulfill({ json: quote }));
    await page.locator('[data-wallet-pack="5"]').click();
    await page.locator("#wallet-send").click();
    await expect(page.locator("#wallet-error")).toContainText("Nothing was sent");
    await page.locator("#wallet-send").click();
    await expect(page.locator("#wallet-status")).toContainText("Payment sent");
    await expect(page.locator("#wallet-send")).toBeDisabled(); // a second click would pay twice
    const calls = await page.evaluate(
      () => (window as unknown as { calls: Array<{ method: string; params?: unknown[] }> }).calls,
    );
    const sent = calls.filter((c) => c.method === "eth_sendTransaction");
    expect(sent).toHaveLength(2);
    expect(sent[1]!.params).toEqual([
      {
        from: `0x${"11".repeat(20)}`,
        to: quote.tokens[0]!.contract,
        value: "0x0",
        data: `0xa9059cbb${"0".repeat(24)}${"ab".repeat(20)}${(4994213).toString(16).padStart(64, "0")}`,
      },
    ]);
    expect(calls.find((c) => c.method === "wallet_switchEthereumChain")?.params).toEqual([
      { chainId: "0xc4" },
    ]);
  });

  for (const [what, answer] of [
    ["changes", { json: { ...quote, address: `0x${"ef".repeat(20)}` } }],
    ["is switched off", { status: 404, json: { error: "wallet_not_configured" } }],
  ] as const)
    test(`an open page drops the old address when it ${what}`, async ({ page }) => {
      await page.clock.install();
      await account(page, { wallet: true });
      await page.route("**/api/billing/wallet/quote", (route) => route.fulfill({ json: quote }));
      await page.route("**/api/billing/wallet/check", (route) => route.fulfill(answer));
      await page.locator('[data-wallet-pack="5"]').click();
      await expect(page.locator("#wallet-panel")).toBeVisible();
      await page.clock.runFor(16_000);
      await expect(page.locator("#wallet-panel")).toBeHidden();
      await expect(page.locator("#wallet-error")).toContainText("no longer valid");
    });

  test("an unconfirmed account is told to confirm its address", async ({ page }) => {
    await account(page, { wallet: true });
    await page.route("**/api/billing/wallet/quote", (route) =>
      route.fulfill({ status: 403, json: { error: "verified_account_required" } }),
    );
    await page.locator('[data-wallet-pack="5"]').click();
    await expect(page.locator("#wallet-error")).toContainText("Confirm your email");
  });

  test("no amount is shown when wallet payments are down", async ({ page }) => {
    await account(page, { wallet: true });
    await page.route("**/api/billing/wallet/quote", (route) =>
      route.fulfill({ status: 503, json: { error: "wallet_unavailable" } }),
    );
    await page.locator('[data-wallet-pack="10"]').click();
    await expect(page.locator("#wallet-error")).toContainText("Nothing has been charged");
    await expect(page.locator("#wallet-panel")).toBeHidden();
  });
});
