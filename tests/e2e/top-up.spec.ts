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
});
