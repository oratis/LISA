import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { startLisa, type LisaInstance } from "./helpers/lisa-server.js";

let lisa: LisaInstance;
test.use({ locale: "zh-CN", colorScheme: "light", serviceWorkers: "block" });
test.beforeAll(async () => {
  lisa = await startLisa({ label: "fleet-ux", stub: "none" });
});
test.afterAll(async () => {
  await lisa?.stop();
});

const runId = "5c4d291a-a32d-4203-a0d9-917b2f042fdb";
const local = { id: "mac", name: "MacBook Pro", local: true, paired: true, online: true };
const other = { id: "studio", name: "Mac Studio", local: false, paired: true, online: false };
const edit = {
  file_path: "src/nav.ts",
  old_string: "const gap = 8;",
  new_string: "const gap = 12;",
};
async function fixture(page: Page) {
  const state = {
    scope: "owner",
    deadline: Date.now() + 120000,
    append: false,
    control: true,
    older: false,
    found: true,
    input: edit as Record<string, unknown>,
    approvalId: "A",
    partial: false,
    fail: false,
    closed: false,
    posted: [] as { path: string; payload: Record<string, unknown> }[],
  };
  await page.route("**/api/fleet/hosts", (r) =>
    r.fulfill({ json: { scope: state.scope, hosts: [other, local] } }),
  );
  await page.route("**/api/fleet/request", (r) => {
    const { hostId, path, method, payload } = r.request().postDataJSON();
    expect(hostId).toBe(local.id);
    const run = {
      id: runId,
      agent: "claude-code",
      workspaceId: "tree",
      sourceWorkspaceId: "lisa",
      hostId,
      createdAt: Date.now(),
      state: state.append ? "waiting" : "approval",
      capabilities: {
        append: state.append && state.control,
        approve: !state.append && state.control,
      },
      approval: state.append
        ? null
        : { id: state.approvalId, tool: "Edit", input: state.input, expiresAt: state.deadline },
    };
    if (path === "/capabilities")
      return r.fulfill({
        json: {
          control: state.control,
          agents: [{ id: "claude-code", start: true, plan: true }],
          features: ["session-capabilities", "task-worktrees", "run-queue"],
          workspaces: [
            { id: "lisa", name: "LISA" },
            { id: "atlas", name: "Atlas" },
            { id: "tree", name: "LISA", sourceId: "lisa", branch: "ux/navigation" },
          ],
        },
      });
    if (method === "POST") {
      state.posted.push({ path, payload });
      return r.fulfill({ json: { status: "accepted", run } });
    }
    if (path === "/runs")
      return r.fulfill({
        json: {
          control: state.control,
          runs: state.older
            ? [{ ...run, id: "different", state: "completed", approval: null, capabilities: {} }]
            : [run],
        },
      });
    if (path === "/runs/" + runId && state.found) return r.fulfill({ json: { run } });
    return r.fulfill({ status: 404, json: { error: "not_found" } });
  });
  const item = {
    source: "warden",
    id: "weekly",
    title: "周报",
    detail: "发送给团队",
    rank: "needs-me",
    at: Date.now(),
  };
  await page.route("**/api/needs-me", (r) =>
    state.fail
      ? r.fulfill({ status: 503, json: { error: "timeout" } })
      : r.fulfill({
          json: {
            unavailableSources: state.partial ? ["task"] : [],
            items: [
              ...(state.closed ? [] : [item]),
              {
                ...item,
                source: "fleet",
                id: runId,
                title: "修复移动端导航",
                detail: "Edit · src/nav.ts",
              },
              ...Array.from({ length: 12 }, (_, i) => ({
                ...item,
                id: "other-" + i,
                title: "请求 " + (i + 1),
              })),
              { ...item, id: "done", source: "fleet", rank: "done", title: "完成的工作" },
            ],
          },
        }),
  );
  await page.route("**/api/approvals/weekly", (r) =>
    state.closed
      ? r.fulfill({ status: 404, json: {} })
      : r.fulfill({
          json: {
            approval: {
              id: "weekly",
              kind: "approval",
              tool: "send_mail",
              scopes: ["once"],
              digest: "weekly-digest",
              expiresAt: new Date(state.deadline).toISOString(),
            },
            fields: [{ key: "body", value: "<script>full weekly update</script>" }],
          },
        }),
  );
  return state;
}

test("F1 F4 local execution, project and mode drafts, palette routing and loss of append permission", async ({
  page,
}) => {
  const state = await fixture(page);
  state.append = true;
  await page.goto(lisa.baseURL + "/#control/remote");
  const f = page.frameLocator("#controlFleet");
  await expect(f.locator("#follow")).toBeVisible();
  await expect(f.locator("#hosts > button").first()).toContainText("MacBook Pro");
  await f.locator("#prompt").fill("追加说明");
  await f.locator("#prompt").press("Control+k");
  await f.locator("#palette-list li").first().click();
  await expect(f.locator("#prompt")).toHaveValue("");
  await expect(f.locator("#start")).toBeVisible();
  await f.locator("#prompt").fill("新任务");
  await f.locator("#plan").check();
  await f.locator("#base").fill("main");
  await f.locator("#projects").getByText("Atlas").click();
  await expect(f.locator("#prompt")).toHaveValue("");
  await expect(f.locator("#base")).toHaveValue("");
  await f.locator("#projects").getByText("LISA").click();
  await expect(f.locator("#prompt")).toHaveValue("追加说明");
  await f.locator("#new-mode").click();
  await expect(f.locator("#prompt")).toHaveValue("新任务");
  await expect(f.locator("#plan")).toBeChecked();
  await expect(f.locator("#base")).toHaveValue("main");
  await f.locator("#start").click();
  await expect.poll(() => state.posted.length).toBe(1);
  expect(state.posted[0]).toMatchObject({
    path: "/runs",
    payload: { workspaceId: "lisa", text: "新任务", base: "main", plan: true },
  });
  await expect(f.locator("#prompt")).toHaveValue("追加说明");
  state.control = false;
  await f.locator("#refresh").click();
  await expect(f.locator("#follow")).toBeDisabled();
  await expect(f.locator("#start")).toBeHidden();
  await expect(f.locator("#prompt")).toHaveValue("追加说明");
  state.control = true;
  await f.locator("#refresh").click();
  await f.locator("#follow").click();
  await expect.poll(() => state.posted.length).toBe(2);
  expect(state.posted[1]).toMatchObject({
    path: "/runs/" + runId + "/messages",
    payload: { workspaceId: "tree", text: "追加说明" },
  });
  await expect(f.locator("#prompt")).toHaveValue("");
  await f.locator("#prompt").fill("账号内的指令");
  state.scope = "another-owner";
  await f.locator("#refresh").click();
  await expect(f.locator("#prompt")).toHaveValue("");
});

test("F2 pending is complete, old worktrees resolve exactly, partial failure never reports empty", async ({
  page,
}) => {
  const state = await fixture(page);
  state.older = true;
  await page.goto(lisa.baseURL + "/#control/needs-me");
  const f = page.frameLocator("#controlFleet");
  await expect(f.locator("#queue-items button")).toHaveCount(14);
  await expect(page.locator("#ctrlQueueCount")).toHaveText("14");
  await f.locator("#queue-recent").click();
  await expect(f.locator("#queue-items button")).toHaveCount(1);
  await f.locator("#queue-pending").click();
  state.partial = true;
  await f.locator("#queue-refresh").click();
  await expect(f.locator("#queue-status")).toContainText("部分来源");
  state.fail = true;
  await f.locator("#queue-refresh").click();
  await expect(f.locator("#queue-status")).toContainText("刷新失败");
  await expect(f.locator("#queue-items button")).toHaveCount(14);
  state.fail = state.partial = false;
  state.found = false;
  await f.getByText("修复移动端导航").click();
  await expect(f.locator("#notice")).toContainText("无法打开");
  await expect(f.locator("#bench")).toBeHidden();
  state.found = true;
  await f.getByText("修复移动端导航").click();
  await expect(f.locator("#runs select")).toHaveValue(runId);
  await expect(f.locator("#workspace")).toHaveValue("lisa");
  await expect(f.locator(".approval")).toBeVisible();
  await expect(page).toHaveURL(/#control\/remote$/);
  await page.goto(lisa.baseURL + "/fleet#run=" + runId);
  await expect(page.locator("#runs select")).toHaveValue(runId);
});

test("F2 Warden opens the exact full payload and removes actions when resolved elsewhere", async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto(lisa.baseURL + "/#control/needs-me");
  const f = page.frameLocator("#controlFleet");
  await f.getByText("周报").click();
  const card = page.locator(".warden-focus .warden-card");
  await expect(card).toHaveAttribute("data-approval-id", "weekly");
  await expect(card.locator("pre")).toHaveText("<script>full weekly update</script>");
  await expect(card.locator("script")).toHaveCount(0);
  await expect(card.locator(".approve")).toBeEnabled();
  state.closed = true;
  await page.getByText("重新核对请求状态").click();
  await expect(page.getByText("这项请求已过期或已在其他位置处理。")).toBeVisible();
  await expect(page.locator("#ctrlQueueCount")).toHaveText("13");
  await expect(card.locator(".approve")).toHaveCount(0);
  expect(page.url()).not.toContain("weekly update");
});

test("F3 exact Edit only, sticky disclosure, expiry, receipt and next approval identity", async ({
  page,
}) => {
  const state = await fixture(page);
  await page.clock.install();
  await page.goto(lisa.baseURL + "/fleet");
  const card = page.locator(".approval");
  await expect(card).toContainText("ux/navigation");
  await expect(card.locator(".addition")).toHaveText("+ const gap = 12;");
  await card.locator("summary").click();
  await page.clock.fastForward(4100);
  await expect(card.locator("details")).toHaveAttribute("open", "");
  state.input = { ...edit, extra: "<script>another option</script>" };
  await page.locator("#refresh").click();
  await expect(card.locator(".addition")).toHaveCount(0);
  await expect(card.locator("pre")).toContainText("another option");
  await expect(card.locator("script")).toHaveCount(0);
  state.deadline = Date.now() - 1000;
  await page.locator("#refresh").click();
  await expect(card).toContainText("过期");
  await expect(card.locator("button")).toHaveCount(0);
  state.deadline = Date.now() + 120000;
  state.approvalId = "B";
  await page.locator("#refresh").click();
  await card.locator("[data-action=allow]").click();
  await expect(page.locator("#notice")).toContainText("决定已接收");
  expect(state.posted).toMatchObject([
    {
      path: "/runs/" + runId + "/decisions",
      payload: { approvalId: "B", allow: true, workspaceId: "tree" },
    },
  ]);
  await expect(card.locator("button")).toHaveCount(0);
  state.approvalId = "C";
  await page.locator("#refresh").click();
  await expect(card.locator("[data-action=allow]")).toBeEnabled();
  expect(state.posted).toHaveLength(1);
});

test("F4 a malformed receipt blocks resending and reconciliation preserves newer text", async ({
  page,
}) => {
  await fixture(page);
  let writes = 0;
  await page.route("**/api/fleet/request", async (route) => {
    const { path, method } = route.request().postDataJSON();
    if (path === "/runs" && method === "POST") {
      writes++;
      return route.fulfill({ json: { status: "accepted" } });
    }
    if (path.startsWith("/operations/"))
      return route.fulfill({ json: { status: "accepted", run: { id: runId } } });
    return route.fallback();
  });
  await page.goto(lisa.baseURL + "/fleet");
  await page.locator("#prompt").fill("原始指令");
  await page.locator("#start").click();
  await expect(page.locator("#retry")).toBeEnabled();
  await expect(page.locator("#prompt")).toHaveValue("原始指令");
  await page.locator("#prompt").fill("另一条指令");
  await expect(page.locator("#start")).toBeDisabled();
  await page.locator("#retry").click();
  await expect(page.locator("#retry")).toBeHidden();
  await expect(page.locator("#prompt")).toHaveValue("另一条指令");
  expect(writes).toBe(1);
});

test("F2 a session link requires both agent and session id", async ({ page }) => {
  const sessions = ["codex", "claude-code"].map((agent) => ({
    agent,
    state: "waiting",
    stateReason: agent + "-reason",
    sessionId: "s-current",
    activity: {},
  }));
  await page.route("**/api/agents/sessions", (r) => r.fulfill({ json: { sessions } }));
  await page.goto(lisa.baseURL + "/#control/session/claude-code/s-current");
  await expect(page.locator(".sd-grid")).toContainText("claude-code-reason");
  await expect(page.locator(".sd-grid")).not.toContainText("codex-reason");
  await page.keyboard.press("Escape");
  await page.goto(lisa.baseURL + "/#control/session/codex/s-deleted");
  await expect(page.locator(".sd-note")).toBeVisible();
  await expect(page.locator(".sd-id")).toHaveCount(0);
});

test("F2 a broken existing ledger cannot report an empty Fleet queue", async () => {
  const broken = await startLisa({ label: "broken-ledger", stub: "none" });
  try {
    const queue = async () => (await fetch(broken.baseURL + "/api/needs-me")).json();
    expect((await queue()).unavailableSources).not.toContain("fleet");
    await mkdir(path.join(broken.home, "fleet"), { recursive: true });
    await writeFile(path.join(broken.home, "fleet", "runs.sqlite"), "unreadable ledger");
    expect((await queue()).unavailableSources).toContain("fleet");
  } finally {
    await broken.stop();
  }
});

test("F1 legacy draft launch unlocks only on a matching run with a post-launch state", async ({
  page,
}) => {
  await fixture(page);
  let posts = 0;
  const draft = {
    id: runId,
    workspaceId: "lisa",
    hostId: local.id,
    createdAt: Date.now(),
    state: "draft",
    capabilities: { launch: true },
  };
  await page.route("**/api/fleet/request", async (route) => {
    const { path } = route.request().postDataJSON();
    if (path === "/runs") return route.fulfill({ json: { runs: [draft] } });
    if (path === "/runs/" + runId + "/launch") {
      posts++;
      if (posts === 1)
        return route.fulfill({
          json: { run: { ...draft, workspaceId: "elsewhere", state: "running" } },
        });
      draft.state = "running";
      draft.capabilities.launch = false;
      return route.fulfill({ json: { run: draft } });
    }
    return route.fallback();
  });
  await page.goto(lisa.baseURL + "/fleet");
  await page.locator("#prompt").fill("下一项");
  await page.getByText("启动这个草稿").click();
  await expect(page.locator("#retry")).toBeEnabled();
  await expect(page.locator("#start")).toBeDisabled();
  await page.locator("#retry").click();
  await expect(page.locator("#runs article")).toHaveAttribute("data-state", "running");
  await expect(page.locator("#start")).toBeEnabled();
  await expect(page.locator("#retry")).toBeHidden();
  expect(posts).toBe(2);
});

test("F2 a poll during an explicit open cannot expose another task's actions", async ({ page }) => {
  const state = await fixture(page);
  await page.clock.install();
  const target = {
    id: runId,
    hostId: local.id,
    workspaceId: "lisa",
    createdAt: Date.now(),
    state: "running",
    capabilities: { cancel: true },
    result: "target B",
  };
  const first = { ...target, id: "previous", result: "previous A" };
  let resolveFeed!: () => void;
  const held = new Promise<void>((resolve) => {
    resolveFeed = resolve;
  });
  let opening = false,
    requests = 0;
  await page.route("**/api/fleet/request", async (route) => {
    const { path } = route.request().postDataJSON();
    if (path === "/runs/" + runId) {
      opening = true;
      return route.fulfill({ json: { run: target } });
    }
    if (path !== "/runs") return route.fallback();
    if (opening) {
      requests++;
      await held;
    }
    return route.fulfill({ json: { runs: [first, target] } });
  });
  await page.goto(lisa.baseURL + "/fleet");
  await expect(page.locator("#runs article")).toContainText("previous A");
  await page.locator("#queue-tab").click();
  await page.getByText("修复移动端导航").click();
  await expect.poll(() => requests).toBe(1);
  await page.clock.fastForward(4100);
  await expect(page.locator("#bench")).toBeHidden();
  resolveFeed();
  await expect(page.locator("#runs article")).toContainText("target B");
  await page.getByText("取消此任务").click();
  await expect.poll(() => state.posted[0]?.path).toBe("/runs/" + runId + "/cancel");
  expect(requests).toBeLessThanOrEqual(2);
});
