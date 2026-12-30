import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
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
    await expect(roomPage.locator("#lisa-wrap")).not.toHaveAttribute("data-pose", "work");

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
    const downloading = roomPage.waitForEvent("download");
    await roomPage.locator("#desktop-export-btn").click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe("lisa-room-winter-knit-room2.png");
    const png = await readFile(await download.path());
    expect(png.toString("ascii", 1, 4)).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2880, 1800]);
    await roomPage.locator("#desktop-modal-close").click();
    await expect(roomPage.locator("#desktop-modal")).not.toHaveClass(/open/);

    await context.close();
  });

  test("a saved studio beats an old local sunroom and the last selection survives reload", async ({
    page,
    request,
  }) => {
    await request.post(lisa.baseURL + "/api/room/backdrop", { data: { backdrop: "room" } });
    await page.addInitScript(() => localStorage.setItem("lisa-room-theme", "room2"));
    await page.goto(lisa.baseURL + "/room");
    await expect(page.locator("body")).toHaveAttribute("data-room", "room");
    await page.locator("#chip-wardrobe").click();
    const saved = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/room/skin") &&
        r.request().postData()?.includes("cyber-street") === true,
    );
    await page.evaluate(() => {
      for (const id of ["sunlit-academy", "scholar-cloak", "cyber-street"]) {
        document.querySelector<HTMLButtonElement>('[data-skin-id="' + id + '"]')!.click();
      }
    });
    expect((await saved).ok()).toBe(true);
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-room", "room");
    await expect(page.locator("#lisa-wrap")).toHaveAttribute("data-skin", "cyber-street");
    const response = await request.get(lisa.baseURL + "/api/room/decor");
    expect(await response.json()).toMatchObject({ skin: "cyber-street", backdrop: "room" });

    await page.route("**/api/room/skin", (route) => route.fulfill({ status: 503 }));
    await page.locator("#chip-wardrobe").click();
    await page.locator('[data-skin-id="winter-knit"]').click();
    await expect(page.locator("#room-notice")).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute("data-skin", "cyber-street");
  });

  test("wallpaper catches up on a missed change when the event stream reopens", async ({
    page,
    request,
  }) => {
    await request.post(lisa.baseURL + "/api/room/skin", { data: { skin: "winter-knit" } });
    let connects = 0;
    await page.route("**/events", async (route) => {
      if (++connects === 1) {
        await route.fulfill({ contentType: "text/event-stream", body: "retry: 300\n\n" });
      } else {
        await request.post(lisa.baseURL + "/api/room/skin", {
          data: { skin: "moonlit-stargazer" },
        });
        await route.continue();
      }
    });
    await page.goto(lisa.baseURL + "/room?mode=wallpaper");
    await expect(page.locator("body")).toHaveAttribute("data-skin", "moonlit-stargazer");
    expect(connects).toBeGreaterThanOrEqual(2);
  });
});
