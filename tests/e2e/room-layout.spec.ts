import { expect, test } from "@playwright/test";
import { startLisa, type LisaInstance } from "./helpers/lisa-server.js";

test.describe("Room framing", () => {
  let lisa: LisaInstance;

  test.beforeAll(async () => {
    lisa = await startLisa({ label: "room-layout" });
  });

  test.afterAll(async () => {
    await lisa?.stop();
  });

  test.use({ serviceWorkers: "block", reducedMotion: "reduce" });

  test("Fill covers the display and keeps standing and seated poses in frame", async ({ page }) => {
    // Keep the fixture server's initial neutral SSE from racing each ping.
    await page.route("**/events", () => {});
    let mood = "neutral";
    await page.route("**/api/island/ping", (route) =>
      route.fulfill({ json: { online: true, mood } }),
    );
    for (const [theme, skin, pose] of [
      ["room2", "winter-knit", "stand"],
      ["room", "classic-hoodie", "work"],
      ["room2", "classic-hoodie", "work"],
    ] as const) {
      mood = pose === "work" ? "working-coding" : "neutral";
      await page.goto(lisa.baseURL + `/room?mode=wallpaper&fit=fill&theme=${theme}&skin=${skin}`);
      const actor = page.locator("#lisa-wrap");
      await expect(actor).toHaveAttribute("data-pose", pose);
      await expect(actor).toHaveAttribute("data-skin", skin);
      await expect(actor).toHaveClass(/ready/);
      for (const [width, height] of [
        [1440, 900],
        [1920, 1080],
        [1080, 1920],
        [1000, 1000],
      ] as const) {
        await page.setViewportSize({ width, height });
        await expect(actor).toBeInViewport({ ratio: 0.99999 });
        const stage = await page.locator("#stage").boundingBox();
        expect(stage!.x).toBeLessThanOrEqual(0);
        expect(stage!.y).toBeLessThanOrEqual(0);
        expect(stage!.x + stage!.width).toBeGreaterThanOrEqual(width);
        expect(stage!.y + stage!.height).toBeGreaterThanOrEqual(height);
      }
    }
  });

  test("Wardrobe leaves the full outfit visible at the Mac default and minimum sizes", async ({
    page,
  }) => {
    await page.goto(lisa.baseURL + "/room?skin=winter-knit");
    await page.locator("#chip-wardrobe").click();
    for (const size of [560, 360]) {
      await page.setViewportSize({ width: size, height: size });
      const card = page.locator(".skin-card").first();
      await expect(card).toBeInViewport({ ratio: 0.99999 });
      await expect(page.locator("#wardrobe-desktop-btn")).toBeInViewport({ ratio: 0.99999 });
      await expect(page.locator("#wardrobe-room-btn")).toBeInViewport({ ratio: 0.99999 });
      for (const pose of ["Stand", "Work"]) {
        await page.getByRole("button", { name: pose, exact: true }).click();
        const actor = page.locator("#lisa-wrap");
        await expect(actor).toHaveAttribute("data-pose", pose.toLowerCase());
        await expect(actor).toBeInViewport({ ratio: 0.99999 });
        const outfit = await actor.boundingBox();
        const drawer = await page.locator("#wardrobe .wcard").boundingBox();
        expect(outfit!.y + outfit!.height).toBeLessThan(drawer!.y);
      }
    }
  });
});
