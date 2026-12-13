// Run with node docs/design/2026-12-13-ux/check.mjs [chromium|webkit].
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
const engine = process.argv[2] || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const failures = [];
const url = new URL("index.html", import.meta.url).href;
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  page.setDefaultTimeout(4500);
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("requestfailed", (r) => {
    if (!r.failure()?.errorText.includes("ABORT")) failures.push(r.url());
  });
  await page.route(/^https?:/, (r) => {
    failures.push(r.request().url());
    return r.abort();
  });
  const click = (selector) => page.locator(selector).click();
  const ids = ["W", "M", "I", "F"].flatMap((k) =>
    Array.from({ length: k === "F" ? 4 : 5 }, (_, i) => k + (i + 1)),
  );
  async function ready(id, mode) {
    await page.waitForFunction(
      ([id, mode]) => document.querySelector("iframe").src.endsWith("theme=" + mode + "#" + id),
      [id, mode],
    );
    const frame = page.frameLocator("iframe");
    await frame.locator("body").waitFor();
    const f = page.frames().find((f) => f.url().endsWith("theme=" + mode + "#" + id));
    assert(f, id);
    await f.waitForLoadState("load");
    const status = await f.evaluate(() => ({
      width: document.documentElement.scrollWidth - innerWidth,
      content: document.body.innerText.length,
      bad: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src),
    }));
    assert(status.content > 15, id);
    assert(status.width <= 2, id + " width " + status.width);
    assert.deepEqual(status.bad, [], id);
  }
  await page.goto(url + "#W1");
  for (const id of ids) {
    await page.goto(url + "#" + id);
    await ready(id, "light");
    await click("#implemented");
    await page.waitForFunction((id) => {
      const image = document.querySelector("#baseline");
      return (
        image.src.endsWith("/implemented/" + id + ".webp") &&
        image.complete &&
        image.naturalWidth > 0
      );
    }, id);
    await click("#current");
    await page.waitForFunction(() => document.querySelector("#baseline").naturalWidth > 0);
    await click("#proposal");
    await click("#theme");
    await ready(id, "dark");
    await click("#theme");
    await ready(id, "light");
  }
  const f = page.frameLocator("iframe");
  const go = (cmd) => f.locator(`[data-go="${cmd}"]:visible`).first().click();
  const draft = f.locator("textarea");
  await draft.fill("继续当前任务");
  await draft.press("Control+k");
  await f.locator("dialog [data-go=new]").click();
  assert.equal(await draft.inputValue(), "");
  await draft.fill("独立任务");
  await go("follow");
  assert.equal(await draft.inputValue(), "继续当前任务");
  await go("send");
  await go("new");
  assert.equal(await draft.inputValue(), "独立任务");
  await go("send");
  await go("home");
  await go("remote");
  await go("local");
  await go("approve");
  await f.locator("summary").click();
  await go("allow");
  assert.equal(await f.locator('[data-go="allow"]').count(), 0);
  await go("queue");
  await go("request");
  await go("resolve");
  await go("queue");
  await go("recent");
  await go("failed");
  await page.goto(url + "#F2");
  await ready("F2", "light");
  await go("refresh");
  await go("approve");
  assert.equal(await f.locator('[data-go="allow"]').count(), 0);
  await click('[data-v="确认"]');
  await click("#next");
  await ready("F3", "light");
  await click('[data-v="需调整"]');
  await page.fill("#comment", "保留完整输入");
  await click('#note button[value="save"]');
  await page.reload();
  await click("#summary");
  const md = await page.locator("#report").inputValue();
  assert(md.includes("保留完整输入") && md.includes("[确认] F2") && md.includes("[需调整] F3"), md);
  const download = page.waitForEvent("download");
  await click("#save");
  const file = await download;
  assert.equal(file.suggestedFilename(), "LISA-UX-review.md");
  await page.keyboard.press("Escape");
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(url + "#W1");
    await ready("W1", "light");
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1));
    await click("#info");
    await page.keyboard.press("Escape");
    await click("#expand");
    await click("#exit");
  }
  assert.deepEqual(failures, []);
  console.log(
    engine,
    ids.length,
    "scenes, both themes, baselines, implementation captures, Fleet flows, review export and narrow layouts passed",
  );
} finally {
  await browser.close();
}
