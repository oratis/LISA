import assert from "node:assert/strict";
import { test } from "node:test";
import { collectNeedsMe } from "./needs-me.js";
import { fleetNotice } from "../reachout/senders.js";

test("the queue puts what needs the person first, then failures, finished work, running work", () => {
  const now = 1_000_000_000;
  const items = collectNeedsMe({
    now,
    fleet: [
      { id: "r1", workspaceId: "w", state: "running", agent: "claude-code", updatedAt: now - 10 },
      {
        id: "r2",
        workspaceId: "w",
        state: "approval",
        agent: "claude-code",
        updatedAt: now - 50,
        approval: { tool: "Bash" },
        title: "Fix login",
      },
      { id: "r3", workspaceId: "w", state: "completed", agent: "codex", updatedAt: now - 5 },
      {
        id: "r4",
        workspaceId: "w",
        state: "failed",
        agent: "codex",
        updatedAt: now - 2 * 86_400_000,
      },
      { id: "r5", workspaceId: "w", state: "draft", agent: "claude-code", updatedAt: now - 60 },
    ],
    warden: [
      { id: "a1", tool: "send_email", preview: "To: pat", at: new Date(now - 20).toISOString() },
    ],
    tasks: [{ id: "t1", title: "Weekly patrol", state: "failed", updatedAt: now - 30 }],
    sessions: [
      {
        agent: "claude-code",
        sessionId: "s1",
        project: "app",
        state: "waiting",
        lastMtime: now - 40,
      },
    ],
  });
  assert.deepEqual(
    items.map((i) => [i.source, i.id, i.rank]),
    [
      ["warden", "a1", "needs-me"],
      ["session", "claude-code/s1", "needs-me"],
      ["fleet", "r2", "needs-me"],
      ["fleet", "r5", "needs-me"],
      ["task", "t1", "failed"],
      ["fleet", "r3", "done"],
      ["fleet", "r1", "running"],
    ],
  );
  assert.deepEqual(
    items.map((i) => i.link),
    [
      "/#warden/a1",
      "/#control/session/claude-code/s1",
      "/fleet#run=r2",
      "/fleet#run=r5",
      "/#tasks/t1",
      "/fleet#run=r3",
      "/fleet#run=r1",
    ],
  );
  assert.equal(items[2]!.detail, "approval · Bash");
  assert.equal(items[2]!.title, "Fix login");
});

test("a fleet notice names the agent, workspace and tool, and nothing else", () => {
  const n = fleetNotice({
    runId: "r",
    kind: "approval",
    agent: "claude-code",
    workspace: "Demo",
    tool: "Bash",
  });
  assert.equal(n.source, "approval");
  assert.equal(n.priority, "high");
  assert.deepEqual(n.push, { title: "claude-code needs your approval", body: "Bash · Demo" });
  const done = fleetNotice({ runId: "r", kind: "finished", agent: "codex", workspace: "" });
  assert.equal(done.source, "task");
  assert.equal(done.body, "Open Fleet to review");
});
