import { expect, test, type Route } from "@playwright/test";
import { startLisa, type LisaInstance } from "./helpers/lisa-server.js";

let lisa: LisaInstance;
test.use({ locale: "zh-CN", serviceWorkers: "block" });

test.beforeAll(async () => {
  lisa = await startLisa({
    label: "web-ux",
    env: {
      LISA_GOOGLE_CLIENT_ID: "fixture.apps.googleusercontent.com",
      LISA_GOOGLE_CLIENT_SECRET: "fixture",
    },
  });
});
test.afterAll(async () => {
  await lisa?.stop();
});

test("openers only append to the current draft and respect actual Calendar availability", async ({
  page,
}) => {
  const calls = lisa.stub!.requestCount;
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(lisa.baseURL);
  await expect(page.locator(".ce-starter")).toHaveCount(3);
  await expect(page.locator('[data-starter="calendar"]')).toBeInViewport({ ratio: 1 });
  await page.locator("#input").fill("先处理场地");
  await page.locator('[data-starter="today"]').click();
  await expect(page.locator("#input")).toBeFocused();
  await expect(page.locator("#input")).toHaveValue(/^先处理场地\n帮我理清/);
  expect(lisa.stub!.requestCount).toBe(calls);

  await page.route("**/api/connectors?*", (route) =>
    route.fulfill({
      json: { connectors: [{ id: "google-calendar", available: false }], requests: [] },
    }),
  );
  const catalog = page.waitForResponse(/\/api\/connectors\?sessionId=/);
  await page.reload();
  await catalog;
  await expect(page.locator(".ce-starter")).toHaveCount(2);
  await expect(page.locator('[data-starter="calendar"]')).toHaveCount(0);
});

test("a failed history read cannot welcome or send, and A → B → A drops stale results without unlocking the last load", async ({
  page,
}) => {
  const calls = lisa.stub!.requestCount;
  const pending: Route[] = [];
  await page.route("**/api/history?*", (route) => {
    pending.push(route);
  });
  await page.goto(lisa.baseURL);
  await expect.poll(() => pending.length).toBe(1);
  const first = new URL(pending[0]!.request().url()).searchParams.get("sessionId");
  expect(first).toBeTruthy();
  await pending[0]!.fulfill({ status: 500, json: { error: "offline" } });
  await expect(page.locator("#historyRetry")).toBeVisible();
  await expect(page.locator("#chatEmpty")).toHaveCount(0);
  await expect(page.locator("#sendBtn")).toBeDisabled();
  await page.locator("#input").fill("A 草稿");
  await page.locator("#input").press("Enter");
  await expect(page.locator("#input")).toHaveValue("A 草稿");
  await page.locator("#historyRetry").click();
  await expect.poll(() => pending.length).toBe(2);
  await page.locator("#sbNewSession").click();
  await expect.poll(() => pending.length).toBe(3);
  await pending[2]!.fulfill({
    json: { messages: [{ role: "user", content: "B 的记录" }], hasMore: false },
  });
  await expect(page.locator("#log")).toContainText("B 的记录");
  await expect(page.locator("#input")).toHaveValue("");
  await page.locator("#input").fill("B 草稿");
  await page.locator('.tleaf[data-lisa-id="' + first + '"]').click();
  await expect.poll(() => pending.length).toBe(4);
  await expect(page.locator("#input")).toHaveValue("A 草稿");
  await pending[1]!.fulfill({
    headers: { "x-lisa-account-scope": "stale" },
    json: { messages: [{ role: "user", content: "过期的 A" }], hasMore: true, page: 0 },
  });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await expect(page.locator("#sendBtn")).toBeDisabled();
  await expect(page.locator("#log")).not.toContainText("过期的 A");
  await pending[3]!.fulfill({ json: { messages: "malformed" } });
  await expect(page.locator("#historyRetry")).toBeEnabled();
  await expect(page.locator("#chatEmpty")).toHaveCount(0);
  await page.locator("#historyRetry").click();
  await expect.poll(() => pending.length).toBe(5);
  expect(new URL(pending[4]!.request().url()).searchParams.get("page")).toBe("0");
  await pending[4]!.fulfill({
    json: { messages: [{ role: "user", content: "最新的 A" }], hasMore: false, page: 0 },
  });
  await expect(page.locator("#log .msg")).toHaveText("最新的 A");
  await expect(page.locator("#sendBtn")).toBeEnabled();
  await expect(page.locator("#input")).toHaveValue("A 草稿");
  expect(lisa.stub!.requestCount).toBe(calls);
});

// Inject the authenticated document scope while using the loopback test server.
async function scopedShell(page: import("@playwright/test").Page, scope: string) {
  await page.route(
    lisa.baseURL + "/",
    async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        "<head>",
        `<head><meta name="lisa-account-scope" content="${scope}">`,
      );
      await route.fulfill({ response, body });
    },
    { times: 1 },
  );
}

test("an account switch after the first session read failed discards the old draft and files", async ({
  page,
}) => {
  await scopedShell(page, "old-account");
  await page.route("**/session", (route) => route.abort(), { times: 1 });
  await page.goto(lisa.baseURL);
  await expect(page.locator("#historyRetry")).toBeVisible();
  await page.locator("#input").fill("A 账号草稿");
  await page.locator("#fileInput").setInputFiles({
    name: "A.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("A"),
  });
  await expect(page.locator(".attach-chip")).toHaveCount(1);
  const reload = page.waitForEvent("domcontentloaded");
  await page.locator("#historyRetry").click();
  await reload;
  await expect(page.locator("#sendBtn")).toBeEnabled();
  await expect(page.locator("#input")).toHaveValue("");
  await expect(page.locator("#attachPreview")).toBeEmpty();
});

test("an account change during recovery clears drafts and opens a fresh authenticated page", async ({
  page,
}) => {
  await scopedShell(page, "old");
  let documents = 0;
  page.on("request", (req) => {
    if (req.isNavigationRequest() && req.frame() === page.mainFrame()) documents++;
  });
  await page.route("**/session", (route) => {
    return route.fulfill({
      headers: documents === 1 ? { "x-lisa-account-scope": "old" } : {},
      json: { id: "fixture" },
    });
  });
  let reads = 0;
  await page.route("**/api/history?*", (route) => {
    reads++;
    if (reads === 1) return route.abort();
    return route.fulfill({
      json: { messages: [{ role: "user", content: "新账号" }], hasMore: false },
    });
  });
  await page.goto(lisa.baseURL);
  await page.locator("#input").fill("旧草稿");
  await page.locator("#historyRetry").click();
  await expect(page.locator("#log .msg")).toHaveText("新账号");
  expect(documents).toBe(2);
  await expect(page.locator("#input")).toHaveValue("");
});

test("a cookie change after successful history rejects a stale draft and files before processing", async ({
  page,
}) => {
  const calls = lisa.stub!.requestCount;
  await scopedShell(page, "old-account");
  // The first document sees a signed-in account. For the POST and the reload
  // the real test server sees its normal, unscoped local session.
  for (const route of ["**/session", "**/api/history?*"]) {
    await page.route(
      route,
      async (request) => {
        const response = await request.fetch();
        await request.fulfill({
          response,
          headers: { ...response.headers(), "x-lisa-account-scope": "old-account" },
        });
      },
      { times: 1 },
    );
  }
  await page.goto(lisa.baseURL);
  await expect(page.locator('[data-starter="calendar"]')).toBeVisible();
  await page.locator("#input").fill("旧账号的草稿");
  await page.locator("#fileInput").setInputFiles({
    name: "private.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("old account"),
  });
  await expect(page.locator(".attach-chip")).toHaveCount(1);
  const post = page.waitForResponse((res) => res.url().endsWith("/chat"));
  const reload = page.waitForEvent("domcontentloaded");
  await page.locator("#sendBtn").click();
  const res = await post;
  expect(res.request().headers()["x-lisa-account-scope"]).toBe("old-account");
  expect(res.status()).toBe(409);
  await reload;
  await expect(page.locator("#sendBtn")).toBeEnabled();
  await expect(page.locator("#input")).toHaveValue("");
  await expect(page.locator("#attachPreview")).toBeEmpty();
  await expect(page.locator("#log")).not.toContainText("旧账号的草稿");
  await expect(page.locator(".err-retry")).toHaveCount(0);
  expect(lisa.stub!.requestCount).toBe(calls);
});

test("a late screenshot, dictation and voice summary stay with the original draft", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: async () => ({ getTracks: () => [] }) },
    });
    class Recorder extends EventTarget {
      static isTypeSupported() {
        return true;
      }
      state = "inactive";
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.dispatchEvent(
          Object.assign(new Event("dataavailable"), { data: new Blob(["audio"]) }),
        );
        this.dispatchEvent(new Event("stop"));
      }
    }
    Object.defineProperty(window, "MediaRecorder", { value: Recorder });
  });
  const speech: Route[] = [];
  const shots: Route[] = [];
  let sends = 0;
  await page.route("**/api/voice/transcribe", (route) => {
    speech.push(route);
  });
  await page.route("**/api/vision/capture", (route) => {
    shots.push(route);
  });
  page.on("request", (req) => {
    if (req.url().endsWith("/chat")) sends++;
  });
  await page.goto(lisa.baseURL);
  await expect(page.locator("#sendBtn")).toBeEnabled();
  const first = await page.locator(".tleaf.active").getAttribute("data-lisa-id");
  const mic = page.locator("#recordBtn");
  for (const delay of [0, 600]) {
    await mic.click({ delay });
    await expect(mic).toHaveClass(/recording/);
    await mic.click();
  }
  await expect.poll(() => speech.length).toBe(2);
  expect(speech.map((route) => route.request().postDataJSON().mode)).toEqual([
    "dictation",
    "summary",
  ]);
  await page.locator("#plusBtn").click();
  await page.locator("#pmShot").click();
  await expect.poll(() => shots.length).toBe(1);

  await page.locator("#sbNewSession").click();
  await expect(page.locator(".tleaf.active")).not.toHaveAttribute("data-lisa-id", first!);
  await expect(page.locator("#sendBtn")).toBeEnabled();
  await page.locator("#input").fill("B 的草稿");
  await page.locator("#fileInput").setInputFiles({
    name: "B.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("B"),
  });
  await expect(page.locator(".attach-chip")).toHaveCount(1);
  await speech[0]!.fulfill({ json: { text: "A 的听写" } });
  await speech[1]!.fulfill({ json: { transcript: "A 的录音" } });
  await shots[0]!.fulfill({ json: { file: { name: "A.png", data: "YQ==" } } });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await expect(page.locator("#input")).toHaveValue("B 的草稿");
  await expect(page.locator(".attach-chip")).toHaveCount(1);
  await expect(page.locator(".attach-chip")).toContainText("B.txt");
  await page.locator('.tleaf[data-lisa-id="' + first + '"]').click();
  await expect(page.locator("#input")).toHaveValue(/A 的听写/);
  await expect(page.locator("#input")).toHaveValue(/A 的录音/);
  await expect(page.locator(".attach-chip")).toHaveCount(1);
  await expect(page.locator(".attach-chip")).toContainText("A.png");
  expect(sends).toBe(0);
});

test("an unresolved catalog and a partial refresh after a reply both require confirmation", async ({
  page,
}) => {
  const pending: Route[] = [];
  const posts: string[] = [];
  await page.route("**/api/connectors?sessionId=*", (route) => {
    pending.push(route);
  });
  await page.route("**/chat", async (route) => {
    posts.push(route.request().postDataJSON().message);
    await route.fulfill({
      contentType: "text/event-stream",
      body: 'data: {"type":"done"}\n\n',
    });
  });
  await page.goto(lisa.baseURL);
  await expect.poll(() => pending.length).toBe(1);
  const composer = page.locator("#input");
  const unknown = page.getByRole("dialog", { name: "暂时无法确认连接状态" });
  await composer.fill("草稿");
  await composer.press("Enter");
  await expect(unknown).toContainText("取消这段对话中尚未完成的连接请求");
  await page.keyboard.press("Escape");
  await expect(composer).toHaveValue("草稿");
  expect(posts).toEqual([]);

  await pending[0]!.fulfill({ status: 503, json: { error: "offline" } });
  await expect.poll(() => pending.length).toBe(2);
  await page.locator("#sendBtn").click();
  await unknown.getByRole("button", { name: "仍然发送" }).click();
  await expect.poll(() => posts).toEqual(["草稿"]);
  await expect(page.locator("#sendBtn")).toBeEnabled();
  // The retry already in flight predates this turn and cannot clear the
  // confirmation requirement while the queued, post-turn read is pending.
  await pending[1]!.fulfill({ json: { connectors: [], requests: [] } });
  await expect.poll(() => pending.length).toBe(3);
  await pending[2]!.fulfill({
    json: { connectors: [], requests: [], unavailableProviders: ["google-calendar"] },
  });
  await composer.fill("第二条");
  await composer.press("Enter");
  await expect(unknown).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(composer).toHaveValue("第二条");
  expect(posts).toEqual(["草稿"]);
});

test("connector preview is reversible, a waiting request requires confirmation before replacing it", async ({
  page,
}) => {
  const calls = lisa.stub!.requestCount;
  let sends = 0;
  page.on("request", (req) => {
    if (req.url().endsWith("/chat")) sends++;
  });
  await page.goto(lisa.baseURL);
  await page.locator("#input").fill("今天");
  await page.locator('#navList [data-view="dashboard"]').click();
  const preview = page.locator('.dc-card[data-provider="google-calendar"] button');
  await preview.click();
  const modal = page.getByRole("dialog", { name: "预览提问" });
  await expect(modal).toContainText("主日历忙闲");
  await page.keyboard.press("Escape");
  await expect(page.locator("#input")).toHaveValue("今天");
  await preview.click();
  await modal.getByRole("button", { name: "插入聊天草稿" }).click();
  await expect(page.locator("#input")).toHaveValue(/^今天\n.*Google 日历/);
  expect(sends).toBe(0);
  expect(lisa.stub!.requestCount).toBe(calls);
  // A lost initial catalog response must not strand the first request
  // without a card or send the user’s question twice.
  let interrupted = false;
  await page.route("**/api/connectors?sessionId=*", async (route) => {
    const response = await route.fetch();
    if (!interrupted && (await response.json()).requests?.length) {
      interrupted = true;
      return route.fulfill({ status: 503, json: { error: "offline" } });
    }
    return route.fulfill({ response });
  });
  await page.locator("#sendBtn").click();
  const card = page.getByRole("region", { name: "Google Calendar 只读连接" });
  await expect(card).toContainText("连接主日历，只看忙闲");
  expect(interrupted).toBe(true);
  await expect(card).toContainText("连接日历，读取日程详情");
  await page.locator("#expressionPickerBtn").click();
  await page.locator('[data-asset-id="sticker-hug"]').click();
  await page.locator("#input").fill("/connectors");
  await page.locator("#sendBtn").click();
  await page.getByRole("button", { name: "继续连接" }).click();
  await expect(page.locator("#expressionDraft")).toBeVisible();
  expect(sends).toBe(1);
  await page.locator("#expressionDraft button").click();
  await page.locator("#input").fill("换一个问题");
  await page.locator("#sendBtn").click();
  await page.getByRole("button", { name: "继续连接" }).click();
  await expect(page.locator("#input")).toHaveValue("换一个问题");
  expect(sends).toBe(1);
  await page.locator("#sendBtn").click();
  await page.getByRole("button", { name: "取消请求并发送" }).click();
  await expect.poll(() => sends).toBe(2);
  await expect(card.getByRole("button", { name: "连接主日历，只看忙闲" })).toHaveCount(0);
});

test("draft fields follow server capabilities, schedule previews are side effect free, and web watchers can be saved", async ({
  page,
}) => {
  const writes: Record<string, unknown>[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST" && req.url().endsWith("/api/tasks"))
      writes.push(req.postDataJSON());
  });
  await page.setViewportSize({ width: 390, height: 790 });
  await page.goto(lisa.baseURL + "/#tasks");
  await page.locator("#tasksNewToggle").click();
  await page.locator("#taskTitleInput").fill("展览时间变动");
  await page.locator("#taskInstructionInput").fill("列出更新的展览时间。");
  await page.locator("#taskRepeatInput").selectOption("weekly:mon");
  await page.locator("#taskTimeInput").fill("08:30");
  await page.locator("#taskTzInput").fill("Asia/Shanghai");
  await expect(page.locator("#taskPreview")).toContainText("08:30 · Asia/Shanghai");
  await page.locator('[data-task-kind="goal"]').click();
  await page.locator("#taskMilestonesInput").fill("这不属于观察任务");
  await page.locator('[data-task-kind="oneoff"]').click();
  await expect(page.locator("#taskPreview")).toHaveText("启用后立即排队。");
  await page.locator("#taskScheduleInput").fill("every:1h");
  await expect(page.locator("#taskPreview")).toContainText("一次性任务");
  await page.locator("#tasksCreateForm button[type=submit]").click();
  await expect(page.locator("#tasksFormErr")).toContainText("at:");
  await page.locator('[data-task-kind="routine"]').click();
  await page.locator("#taskRepeatInput").selectOption("custom");
  await page.locator("#taskScheduleInput").fill("cron:0 9 31 2 *");
  await expect(page.locator("#taskPreview")).toContainText("无法计算运行时间");
  await page.locator("#tasksCreateForm button[type=submit]").click();
  await expect(page.locator("#tasksFormErr")).toContainText("无法计算运行时间");
  expect(writes).toHaveLength(0);
  await page.locator('[data-task-kind="watcher"]').click();
  await expect(page.locator("#taskMilestonesInput")).toBeHidden();
  await expect(page.locator("#taskSchedule")).toBeHidden();
  await page.locator("#taskUrlInput").fill("https://name:secret@example.com");
  await page.locator("#tasksCreateForm button[type=submit]").click();
  await expect(page.locator("#tasksFormErr")).toContainText("账号或密码");
  expect(writes).toHaveLength(0);
  await page.locator("#taskUrlInput").fill("https://example.com/opening");
  await page.locator("#taskIntervalInput").selectOption("every:1h");
  await page.locator("#tasksCreateForm button[type=submit]").click();
  await expect(page.locator("#tasksDetailPane")).toContainText("草稿");
  await expect(page.locator("#tasksDetailPane")).toContainText("https://example.com/opening");
  expect(writes).toEqual([
    {
      kind: "watcher",
      title: "展览时间变动",
      instruction: "列出更新的展览时间。",
      trigger: {
        kind: "web",
        mode: "changed",
        url: "https://example.com/opening",
        every: "every:1h",
        onHit: "run",
      },
    },
  ]);
  await page.route("**/api/client-capabilities", (route) =>
    route.fulfill({
      json: {
        location: "cloud",
        tasks: { status: "available", supportedKinds: ["oneoff", "routine", "goal"] },
      },
    }),
  );
  await page.reload();
  await page.locator("#tasksNewToggle").click();
  await expect(page.locator("[data-task-kind]")).toHaveCount(3);
  await expect(page.locator('[data-task-kind="watcher"]')).toHaveCount(0);
});

test("task links select exactly one task. Run retry, preview, write reconciliation and deletion stay scoped", async ({
  page,
  request,
}) => {
  const tasks = lisa.baseURL + "/api/tasks";
  const create = async (title: string) => {
    const res = await request.post(tasks, {
      data: {
        kind: "routine",
        title,
        instruction: "列出每周的阅读主题。",
        schedule: { expr: "every:12h" },
        enabled: true,
      },
    });
    expect(res.status()).toBe(201);
    return (await res.json()).task.id as string;
  };
  const other = await create("不应自动选择");
  const id = await create("每周清单");
  const url = tasks + "/" + id;
  const artifact = "/api/tasks/" + id + "/runs/run_a/artifacts/file_a";
  let reads = 0,
    writes = 0,
    deletes = 0;
  await page.route(url + "/runs", (route) =>
    ++reads === 1
      ? route.fulfill({ json: { runs: [], incomplete: true } })
      : route.fulfill({
          json: {
            runs: [
              {
                id: "run_a",
                taskId: id,
                state: "succeeded",
                artifacts: [
                  {
                    id: "file_a",
                    title: "阅读清单.txt",
                    kind: "file",
                    previewUrl: artifact,
                    downloadUrl: artifact + "?download=1",
                  },
                ],
              },
            ],
          },
        }),
  );
  await page.route(
    url + "/runs",
    (route) => route.fulfill({ status: 503, json: { error: "task_runs_incomplete" } }),
    { times: 1 },
  );
  await page.route(lisa.baseURL + artifact, (route) =>
    route.fulfill({ contentType: "text/plain", body: "太湖游记 <script>" }),
  );
  await page.route(url, (route) => {
    if (route.request().method() === "DELETE") deletes++;
    if (route.request().method() === "PATCH" && ++writes === 1)
      return route.fulfill({ status: 503, json: { error: "offline" } });
    return route.continue();
  });
  await page.goto(lisa.baseURL + "/#tasks/" + id);
  const detail = page.locator("#tasksDetailPane");
  await expect(page.locator(".task-card.selected")).toHaveAttribute("data-task-select", id);
  // Neither an unavailable history nor a partial response is an empty history.
  for (let i = 0; i < 2; i++) {
    await expect(detail).toContainText("无法加载运行记录");
    await expect(detail).not.toContainText("还没有运行记录");
    await page.locator("#taskRetryRuns").click();
  }
  await page.locator("[data-art-id]").click();
  await expect(page.locator(".tasks-preview-body")).toHaveText("太湖游记 <script>");
  await expect(page.locator("#tasksPreviewModal a")).toHaveAttribute(
    "href",
    artifact + "?download=1",
  );
  await page.locator("#tasksPreviewClose").click();
  const toggle = page.locator('[data-task-action="toggle"]');
  await toggle.click();
  await expect(page.locator("#tasksRecheck")).toBeVisible();
  await expect(toggle).toBeDisabled();
  await page.locator("#tasksRecheck").click();
  await expect(toggle).toBeEnabled();
  expect(writes).toBe(1);
  await toggle.click();
  await expect(toggle).toHaveText("启用");
  expect(writes).toBe(2);
  const remove = page.locator('[data-task-action="delete"]');
  await remove.click();
  await expect(page.locator("#tasksDeleteModal")).toContainText("每周清单");
  await expect(page.locator("#tasksDeleteModal")).toContainText("任务工作目录");
  await page.keyboard.press("Escape");
  await remove.click();
  await page.locator("#taskKeep").click();
  expect(deletes).toBe(0);
  await remove.click();
  await page.locator("#taskRemove").click();
  await expect(page.locator('[data-task-select="' + id + '"]')).toHaveCount(0);
  expect(deletes).toBe(1);
  await page.goto(lisa.baseURL + "/#tasks/" + other);
  await expect(page.locator(".task-card.selected")).toHaveAttribute("data-task-select", other);
  await page.goto(lisa.baseURL + "/#tasks/missing");
  await expect(page.locator("#taskNotFound")).toContainText("找不到这项任务");
  await expect(page.locator(".task-card.selected")).toHaveCount(0);
  await expect(page.locator("[data-task-action]")).toHaveCount(0);
});

test("an older page failure keeps recent messages and retries the same page only on demand", async ({
  page,
}) => {
  const pages: number[] = [];
  await page.route("**/api/history?*", (route) => {
    const index = Number(new URL(route.request().url()).searchParams.get("page"));
    pages.push(index);
    if (pages.length === 2) return route.abort();
    return route.fulfill({
      json: {
        messages: index
          ? [{ role: "user", content: "更早的计划" }]
          : Array.from({ length: 20 }, (_, i) => ({ role: "user", content: "本周计划 " + i })),
        hasMore: index === 0,
        page: index,
      },
    });
  });
  await page.goto(lisa.baseURL);
  await expect(page.locator("#log .msg")).toHaveCount(20);
  await page.locator("#log").evaluate((el) => {
    el.style.scrollBehavior = "auto";
    el.scrollTop = 0;
  });
  await expect(page.locator("#historyStatus")).toContainText("更早的消息");
  await expect(page.locator("#sendBtn")).toBeEnabled();
  await expect(page.locator("#log .msg")).toHaveCount(20);
  await expect(page.locator("#historySwitch")).toBeHidden();
  expect(pages).toEqual([0, 1]);
  await page.locator("#historyRetry").click();
  await expect(page.locator("#log .msg")).toHaveCount(21);
  await expect(page.locator("#log .msg").first()).toHaveText("更早的计划");
  expect(pages).toEqual([0, 1, 1]);
});

test("a lost draft response requires a fresh list before permitting another write, even after a failed check", async ({
  page,
}) => {
  let submissions = 0;
  let checks = 0;
  await page.route(lisa.baseURL + "/api/tasks", async (route) => {
    if (route.request().method() === "POST") {
      submissions++;
      // Persist the task but drop the response. A replay creates a duplicate.
      const task = await route.fetch();
      expect(task.status()).toBe(201);
      return route.abort();
    }
    if (submissions && ++checks === 1)
      return route.fulfill({ status: 503, json: { error: "offline" } });
    if (checks === 2) return route.fulfill({ json: { tasks: [], incomplete: true } });
    return route.continue();
  });
  await page.goto(lisa.baseURL + "/#tasks");
  await page.locator("#tasksNewToggle").click();
  await page.locator("#taskTitleInput").fill("唯一的定时草稿");
  await page.locator("#taskInstructionInput").fill("列出周报内容");
  await page.locator("#taskRepeatInput").selectOption("custom");
  await page.locator("#taskScheduleInput").fill("at:2030-01-01T09:00:00Z");
  const save = page.locator("#tasksCreateForm button[type=submit]");
  await save.click();
  await expect(page.locator("#tasksFormErr")).toContainText("重复计划");
  expect(submissions).toBe(0);
  await page.locator("#taskScheduleInput").fill("every:2h");
  await save.click();
  await expect(save).toBeDisabled();
  await page.locator("#tasksRecheck").click();
  await expect(page.locator("#viewTasks")).toContainText("暂时无法加载任务");
  await expect(save).toBeDisabled();
  await expect(page.locator("#taskTitleInput")).toHaveValue("唯一的定时草稿");
  await page.locator("#tasksRecheck").click();
  await expect(page.locator("#viewTasks")).toContainText("暂时无法加载任务");
  await expect(page.locator("#viewTasks")).not.toContainText("状态已重新核对");
  await expect(save).toBeDisabled();
  await page.locator("#tasksRecheck").click();
  await expect(page.locator("#viewTasks")).toContainText("列表中同名任务数为 1");
  await expect(save).toBeEnabled();
  await page.locator("#tasksCancelCreate").click();
  await expect(page.locator(".task-card").filter({ hasText: "唯一的定时草稿" })).toHaveCount(1);
  expect(submissions).toBe(1);
});
