import { expect, test, type Page, type Route } from "@playwright/test";
import { startLisa, type LisaInstance } from "./helpers/lisa-server.js";

// Classic clips are padded squares, while wardrobe poses are tightly cropped.
// Measure the painted pixels at their rendered scale, not just the CSS box.
async function paintedHeightPercent(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const actor = document.querySelector<HTMLElement>("#lisa")!;
    const motion = actor.querySelector<HTMLImageElement>("#lisa-motion")!;
    const hasClip = actor.classList.contains("motion-ready");
    const image = hasClip ? motion : new Image();
    if (!hasClip) {
      const source = getComputedStyle(actor).backgroundImage.match(/^url\(["']?(.+?)["']?\)$/);
      if (!source) throw new Error("Room has no visible pose");
      image.src = source[1]!;
    }
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let top = canvas.height,
      bottom = -1;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        if (data[4 * (y * canvas.width + x) + 3]! < 64) continue;
        top = Math.min(y, top);
        bottom = y;
        break;
      }
    }
    const box = (hasClip ? motion : actor).getBoundingClientRect();
    const scale = hasClip
      ? Math.min(box.width / canvas.width, box.height / canvas.height)
      : box.height / canvas.height;
    const stageHeight = document.querySelector("#stage")!.getBoundingClientRect().height;
    return (100 * (bottom - top + 1) * scale) / stageHeight;
  });
}

test.describe("Room pose continuity", () => {
  let lisa: LisaInstance;
  test.beforeAll(async () => {
    lisa = await startLisa({ label: "room-continuity" });
  });
  test.afterAll(async () => {
    await lisa?.stop();
  });
  test.use({ serviceWorkers: "block", locale: "en-US" });

  for (const theme of ["room", "room2"]) {
    test(`the figure keeps its scale across outfits and poses in ${theme}`, async ({ page }) => {
      // Use the real static posters so the measurements do not depend on the
      // current animation frame, pointer position or time of day.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(lisa.baseURL + `/room?theme=${theme}&skin=classic-hoodie`);
      await expect(page.locator("body")).toHaveAttribute("data-room", theme);
      await page.locator("#chip-wardrobe").click();
      const actor = page.locator("#lisa-wrap");
      const cards = page.locator(".skin-card");
      await expect(cards).toHaveCount(7);
      const heights = { Stand: [] as number[], Work: [] as number[], Tea: [] as number[] };
      for (const card of await cards.all()) {
        const skin = (await card.getAttribute("data-skin-id"))!;
        await card.click();
        await expect(actor).toHaveAttribute("data-skin", skin);
        for (const pose of ["Stand", "Work", "Tea"] as const) {
          await page.getByRole("button", { name: pose, exact: true }).click();
          await expect(actor).toHaveAttribute("data-pose", pose.toLowerCase());
          await expect(actor).toHaveClass(/\bready\b/);
          await expect(actor).toHaveCSS("opacity", "1");
          const height = await paintedHeightPercent(page);
          const label = `${theme} ${skin} ${pose} painted height (% of stage)`;
          expect(height, label).toBeGreaterThanOrEqual(pose === "Stand" ? 38 : 27);
          expect(height, label).toBeLessThanOrEqual(pose === "Stand" ? 42 : 31);
          heights[pose].push(height);
        }
      }
      for (const [pose, values] of Object.entries(heights)) {
        expect(Math.max(...values) - Math.min(...values), pose).toBeLessThan(2);
      }
    });
  }

  test("reselecting the current pose and rapid previews keep Lisa on screen", async ({ page }) => {
    await page.goto(lisa.baseURL + "/room?theme=room&skin=winter-knit");
    await page.locator("#chip-wardrobe").click();
    const actor = page.locator("#lisa-wrap");
    const pose = (name: string) => page.getByRole("button", { name, exact: true });
    await pose("Work").click();
    await expect(actor).toHaveAttribute("data-pose", "work");
    await expect(actor).toHaveCSS("opacity", "1");

    // A final-state assertion alone misses the former 220ms disappearance.
    // Sample each painted frame, including the async wait for new pose assets.
    const probe = await actor.evaluateHandle((el) => {
      const samples = { missing: 0, frame: 0, minOpacity: 1 };
      const sample = () => {
        if (!el.isConnected || !el.classList.contains("ready")) samples.missing++;
        samples.minOpacity = Math.min(samples.minOpacity, Number(getComputedStyle(el).opacity));
        samples.frame = requestAnimationFrame(sample);
      };
      sample();
      return samples;
    });
    await pose("Work").click();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await expect(actor).toHaveAttribute("data-pose", "work");
    expect(await probe.evaluate((s) => s.missing), "identical pose").toBe(0);
    expect(await probe.evaluate((s) => s.minOpacity), "identical pose must not fade").toBe(1);
    await page.evaluate(async () => {
      for (const name of ["Stand", "Read", "Work", "Tea"]) {
        const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".wpose"));
        buttons.find((button) => button.textContent === name)!.click();
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    });
    await expect(actor).toHaveAttribute("data-pose", "tea");
    await expect(actor).toHaveCSS("opacity", "1");
    expect(
      await probe.evaluate((s) => {
        cancelAnimationFrame(s.frame);
        return s.missing;
      }),
      "rapid pose changes",
    ).toBe(0);
    await probe.dispose();
  });

  test("a late pose image cannot replace a newer choice or blank the previous pose", async ({
    page,
  }) => {
    const held: Route[] = [];
    await page.route("**/winter-knit/work.webp", (route) => {
      held.push(route);
    });
    await page.goto(lisa.baseURL + "/room?theme=room&skin=winter-knit");
    const actor = page.locator("#lisa-wrap");
    const image = page.locator("#lisa");
    await expect(actor).toHaveAttribute("data-pose", "stand");
    await page.locator("#chip-wardrobe").click();

    // Observe the real decode promise. A network response alone doesn't mean
    // that the late image has been decoded and its render callback has run.
    const probe = await page.evaluateHandle(() => {
      const result = { work: null as Promise<void> | null };
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = function () {
        const decoded = decode.call(this);
        if (this.src.endsWith("/winter-knit/work.webp")) {
          result.work = decoded;
          HTMLImageElement.prototype.decode = decode;
        }
        return decoded;
      };
      return result;
    });
    await page.getByRole("button", { name: "Work", exact: true }).click();
    await expect.poll(() => held.length).toBe(1);
    await expect(actor).toHaveAttribute("data-pose", "stand");
    await expect(image).toHaveCSS("background-image", /winter-knit\/stand\.webp/);
    await expect(page.locator("#cast")).toHaveCSS("opacity", "1");
    await expect(page.locator(".outgoing")).toHaveCount(0);

    await page.getByRole("button", { name: "Tea", exact: true }).click();
    await expect(actor).toHaveAttribute("data-pose", "tea");
    await held[0]!.continue();
    await probe.evaluate(async ({ work }) => {
      if (!work) throw new Error("Work pose was not decoded");
      await work;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    await probe.dispose();
    await expect(page.locator(".outgoing")).toHaveCount(0);
    await expect(actor).toHaveAttribute("data-pose", "tea");
    await expect(image).toHaveCSS("background-image", /winter-knit\/tea\.webp/);
  });

  test("reduced motion cancels an in-flight dissolve and prevents new ones", async ({ page }) => {
    await page.goto(lisa.baseURL + "/room?theme=room2&skin=cyber-street");
    await expect(page.locator("#lisa-wrap")).toHaveAttribute("data-pose", "stand");
    await page.locator("#chip-wardrobe").click();
    // Freeze both real Web Animations halfway through the fade. This makes
    // cancellation distinguishable from normal completion even on slow CI.
    await page.evaluate(() => {
      const observer = new MutationObserver(() => {
        const outgoing = document.querySelector(".outgoing");
        if (!outgoing) return;
        observer.disconnect();
        for (const layer of [outgoing, document.querySelector("#cast")!]) {
          for (const animation of layer.getAnimations()) {
            animation.pause();
            animation.currentTime = Number(animation.effect!.getComputedTiming().duration) / 2;
          }
        }
      });
      observer.observe(document.querySelector("#scene")!, { childList: true });
    });
    await page.getByRole("button", { name: "Work", exact: true }).click();
    const outgoing = page.locator(".outgoing");
    const cast = page.locator("#cast");
    await expect(outgoing).toHaveCount(1);
    const opacity = await cast.evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThan(1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator("body")).toHaveClass(/art-paused/);
    await expect(outgoing).toHaveCount(0);
    await expect(cast).toHaveCSS("opacity", "1");
    await expect(page.locator("#lisa-wrap")).toHaveAttribute("data-pose", "work");
    await page.getByRole("button", { name: "Read", exact: true }).click();
    await expect(page.locator("#lisa-wrap")).toHaveAttribute("data-pose", "read");
    expect(await outgoing.count()).toBe(0);
    expect(await cast.evaluate((el) => el.getAnimations().length)).toBe(0);
  });

  test("the first blink paints only the eyes and leaves the standing artwork in place", async ({
    page,
  }) => {
    // Wallpaper suppresses the focus/hover greeting. Freeze the JS clock to
    // sample the short blink reliably without sleeping through its lifetime.
    await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
    await page.clock.pauseAt(new Date("2026-01-01T12:01:00Z"));
    await page.goto(lisa.baseURL + "/room?mode=wallpaper&theme=room&skin=cyber-street");
    const image = page.locator("#lisa");
    await expect(image).toHaveCSS("background-image", /cyber-street\/stand\.webp/);
    const stand = await image.evaluate((el) => getComputedStyle(el).backgroundImage);
    await page.clock.fastForward(6100);
    const patch = image.locator(".room-expression").first();
    await expect(patch).toHaveAttribute("data-expression", "blink");
    const sample = await patch.evaluate((el: HTMLCanvasElement) => {
      const ctx = el.getContext("2d")!;
      const parent = el.parentElement!;
      return {
        background: getComputedStyle(parent).backgroundImage,
        height: el.getBoundingClientRect().height / parent.getBoundingClientRect().height,
        centerAlpha: ctx.getImageData(el.width / 2, el.height / 2, 1, 1).data[3],
      };
    });
    expect(sample.background).toBe(stand);
    expect(sample.height).toBeGreaterThan(0);
    expect(sample.height).toBeLessThan(0.15);
    expect(sample.centerAlpha).toBeGreaterThan(200);
    await page.clock.fastForward(250);
    await expect(patch).toHaveCount(0);
    await expect(image).toHaveCSS("background-image", stand);
  });

  test("time changes repaint the glass without replacing a steady rain or the outfit", async ({
    page,
  }) => {
    await page.clock.install({ time: new Date(2026, 5, 17, 12, 0) });
    await page.route("**/events", () => {});
    await page.route("**/api/island/ping", (route) =>
      route.fulfill({ json: { online: true, mood: "rain" } }),
    );
    await page.goto(lisa.baseURL + "/room?skin=scholar-cloak&theme=room2");
    const sky = page.locator("#sky canvas").first();
    const actor = page.locator("#lisa-wrap");
    const drops = page.locator("#weather .drop");
    await expect(actor).toHaveAttribute("data-pose", "stand");
    await expect(drops.first()).toBeAttached();
    await expect(page.locator("body")).toHaveAttribute("data-time", "day");
    const initial = await drops.first().elementHandle();
    const glass = await page.locator("#weather").evaluate((el) => {
      const sky = document.getElementById("sky")!;
      const bounds = el.getBoundingClientRect();
      return {
        aligned: Math.abs(bounds.width - sky.offsetWidth) < 1,
        coverage: bounds.width / document.getElementById("stage")!.offsetWidth,
        masked: getComputedStyle(el).maskImage !== "none",
      };
    });
    expect(glass.masked && glass.aligned).toBe(true);
    expect(glass.coverage).toBeCloseTo(0.41, 2);
    const alpha = () =>
      sky.evaluate((el: HTMLCanvasElement) => {
        const ctx = el.getContext("2d")!;
        return ctx.getImageData(el.width * 0.31, el.height * 0.15, 1, 1).data[3]!;
      });
    const day = await alpha();
    await page.clock.fastForward(9 * 3600 * 1000);
    await expect(page.locator("body")).toHaveAttribute("data-time", "night");
    expect(await alpha()).toBeGreaterThan(day + 100);
    await expect(actor).toHaveAttribute("data-skin", "scholar-cloak");
    expect(await initial.evaluate((el) => el.isConnected)).toBe(true);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(drops.first()).toBeHidden();
    await expect(page.locator(".retiring")).toHaveCount(0);
  });

  test("the native wallpaper can attach at load before artwork decoding finishes", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = async function () {
        await new Promise((resolve) =>
          window.addEventListener("test-release-art", resolve, { once: true }),
        );
        return decode.call(this);
      };
    });
    await page.goto(lisa.baseURL + "/room?mode=wallpaper&theme=room2&skin=winter-knit");
    expect(
      await page.evaluate(() => [document.body.dataset.room, document.body.dataset.skin]),
    ).toEqual(["room2", "winter-knit"]);
    expect(await page.locator("#cast.ready").count()).toBe(0);
    await page.evaluate(() => window.dispatchEvent(new Event("test-release-art")));
    await expect(page.locator("#cast.ready")).toBeVisible();
  });

  test("missing classic motion assets fall back to the matching chair stills", async ({ page }) => {
    await page.route("**/soft-ink-motion-v1/*", (route) => route.abort());
    await page.goto(lisa.baseURL + "/room?theme=room&skin=classic-hoodie");
    await page.locator("#chip-wardrobe").click();
    for (const pose of ["Work", "Read", "Tea"]) {
      await page.getByRole("button", { name: pose, exact: true }).click();
      await expect(page.locator("#lisa-wrap")).toHaveAttribute("data-pose", pose.toLowerCase());
      await expect(page.locator("#lisa")).toHaveCSS(
        "background-image",
        new RegExp("soft-ink-room-v2/" + pose.toLowerCase() + "[.]webp"),
      );
      await expect(page.locator("#cast")).toBeVisible();
    }
  });
});
