import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as tick } from "node:timers/promises";
import { test } from "node:test";
import type { ClaudeEvents, ClaudeRunner } from "../remote/fleet/claude.js";
import { FleetHostService } from "../remote/fleet/host-service.js";
import { routeLocal } from "../remote/fleet/api.js";
import type { FleetApi } from "../remote/fleet/api.js";
import { setCurrentFleet } from "../remote/fleet/current.js";
import { fleetDraftTool, fleetTool } from "./fleet.js";
import type { ToolContext } from "../types.js";

function setup() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-tool-")));
  const root = path.join(dir, "app");
  fs.mkdirSync(root);
  const git = (...a: string[]) =>
    execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@l", ...a], {
      cwd: root,
      env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
    });
  git("init", "--template=", "--initial-branch=main");
  fs.writeFileSync(path.join(root, "a.txt"), "a\n");
  git("add", ".");
  git("commit", "-m", "init");
  const sessions: { events: ClaudeEvents; sent: string[] }[] = [];
  const runner: ClaudeRunner = {
    reason: () => null,
    start(_c, events) {
      const s = { events, sent: [] as string[] };
      sessions.push(s);
      return { send: (t) => void s.sent.push(t), decide() {}, cancel: () => events.exit("") };
    },
  };
  const host = new FleetHostService(path.join(dir, "home"), runner);
  host.register("App", root);
  setCurrentFleet({
    host,
    local: (r: string, m: string, b: Record<string, unknown>) => routeLocal(host, r, m, b),
  } as unknown as FleetApi);
  const run = (input: Parameters<typeof fleetTool.execute>[0]) =>
    fleetTool.execute(input, {} as ToolContext);
  return { dir, host, sessions, run };
}

test("Lisa starts a task in its own worktree, reads it, and sends it the next instruction", async () => {
  const f = setup();
  try {
    assert.match(await f.run({ action: "workspaces" }), /^App · /);
    const started = await f.run({ action: "start", text: "Add a README section" });
    assert.match(started, /^Started [0-9a-f]{8} · claude-code · App · /);
    const id = started.slice("Started ".length, "Started ".length + 8);
    assert.match(
      await f.run({ action: "read", run: id }),
      /worktree_created .*lisa\/add-a-readme-section-/,
    );
    f.sessions[0]!.events.result("Done", false);
    const sent = await f.run({ action: "message", run: id, text: "Now add tests" });
    assert.match(sent, /running/);
    assert.equal(f.sessions[0]!.sent.at(-1), "Now add tests");
    assert.match(await f.run({ action: "list" }), new RegExp(id));
  } finally {
    setCurrentFleet(undefined);
    await f.host.shutdown();
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});

test("a draft launches nothing until the person starts it", async () => {
  const f = setup();
  try {
    const out = await fleetDraftTool.execute({ text: "Fix the flaky test" }, {} as ToolContext);
    assert.match(out, /^Drafted task [0-9a-f]{8} in App/);
    assert.equal(f.sessions.length, 0);
    const id = out.slice("Drafted task ".length, "Drafted task ".length + 8);
    assert.match(await f.run({ action: "list" }), /draft/);
    await f.run({ action: "launch", run: id });
    await tick(10);
    assert.equal(f.sessions.length, 1, "started on the person's word");
  } finally {
    setCurrentFleet(undefined);
    await f.host.shutdown();
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});

test("tasks message each other through the mailbox, with circuit breakers", async () => {
  const f = setup();
  try {
    const a = (await f.run({ action: "start", text: "Task A" })).slice(8, 16);
    const b = (await f.run({ action: "start", text: "Task B" })).slice(8, 16);
    assert.match(
      await f.run({ action: "send", run: b, from: a, text: "API changed: use v2" }),
      /queued/,
    );
    assert.match(
      await f.run({ action: "send", run: b, from: a, text: "API changed: use v2" }),
      /not sent again/,
      "a duplicate within 30 s is dropped",
    );
    f.sessions[1]!.events.result("B done", false);
    await tick(10);
    assert.match(
      f.sessions[1]!.sent.at(-1)!,
      /from claude-code task [0-9a-f]{8}: API changed: use v2/,
    );
    // Ping-pong between one pair is stopped.
    let last = "";
    for (let i = 0; i < 10; i++)
      last = await f.run({
        action: "send",
        run: i % 2 ? a : b,
        from: i % 2 ? b : a,
        text: "msg " + i,
      });
    assert.match(last, /ping_pong/);
  } finally {
    setCurrentFleet(undefined);
    await f.host.shutdown();
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
