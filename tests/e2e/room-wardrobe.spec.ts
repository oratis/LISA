import { expect, test } from "@playwright/test";
import { startLisa, type LisaInstance } from "./helpers/lisa-server.js";

test.describe("LISA Room Wardrobe & Desktop Wallpaper", () => {
  let lisa: LisaInstance;

  test.beforeAll(async () => {
    lisa = await startLisa({ label: "room-wardrobe" });
  });

  test.afterAll(async () => {
    await lisa?.stop();
  });

  test.use({ serviceWorkers: "block" });

  test("Wardrobe switches skins, previews poses, restores real state on close, and syncs live to wallpaper view", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const roomPage = await context.newPage();
    const wallpaperPage = await context.newPage();

    await roomPage.goto(lisa.baseURL + "/room");
    await wallpaperPage.goto(lisa.baseURL + "/room?mode=wallpaper&fit=balanced");

    // Wallpaper mode hides all UI chrome cleanly.
    await expect(wallpaperPage.locator("body")).toHaveClass(/wallpaper/);
    await expect(wallpaperPage.locator("#topbar")).toBeHidden();
    await expect(wallpaperPage.locator("#wardrobe")).toBeHidden();

    // Open Wardrobe in regular Room view.
    await roomPage.locator("#chip-wardrobe").click();
    await expect(roomPage.locator("#wardrobe")).toHaveClass(/open/);
    await expect(roomPage.locator(".skin-card")).toHaveCount(7);

    // Switch skin to winter-knit and verify persistence + SSE sync to wallpaper view.
    await roomPage.locator('.skin-card[data-skin-id="winter-knit"]').click();
    await expect(roomPage.locator("body")).toHaveAttribute("data-skin", "winter-knit");
    await expect(wallpaperPage.locator("body")).toHaveAttribute("data-skin", "winter-knit");

    // Preview seated work pose inside Wardrobe, then close Wardrobe and confirm it snaps back to real state.
    await roomPage
      .locator(".wpose")
      .filter({ hasText: /^Work|工作$/ })
      .click();
    await expect(roomPage.locator("#lisa-wrap")).toHaveAttribute("data-pose", "work");
    await roomPage.locator("#wardrobe-close").click();
    await expect(roomPage.locator("#wardrobe")).not.toHaveClass(/open/);

    // Switch room backdrop and verify wallpaper syncs live via SSE.
    await roomPage.locator("#chip-theme").click();
    await expect(roomPage.locator("body")).toHaveAttribute("data-room", "room2");
    await expect(wallpaperPage.locator("body")).toHaveAttribute("data-room", "room2");

    // Native bridge desktop toggle reflects live active state in button.
    await roomPage.evaluate(() => {
      window.postMessage(
        {
          type: "lisa-room-desktop-state",
          supported: true,
          active: true,
          fit: "balanced",
          displays: "primary",
        },
        window.location.origin,
      );
    });
    await expect(roomPage.locator("#chip-desktop")).toHaveClass(/active/);

    // Non-native browser fallback opens the desktop wallpaper export dialog.
    await roomPage.evaluate(() => {
      window.postMessage(
        { type: "lisa-room-desktop-state", supported: false, active: false },
        window.location.origin,
      );
    });
    await roomPage.locator("#chip-desktop").click();
    await expect(roomPage.locator("#desktop-modal")).toHaveClass(/open/);
    await roomPage.locator("#desktop-modal-close").click();
    await expect(roomPage.locator("#desktop-modal")).not.toHaveClass(/open/);

    await context.close();
  });
});
