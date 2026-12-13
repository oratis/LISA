import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as tick } from "node:timers/promises";
import { test } from "node:test";
import type { ClaudeEvents, ClaudeRunner } from "./claude.js";
import { FleetHostService, LOCAL_DEVICE, resumeDelay, type FleetNotice } from "./host-service.js";
import { HOST_API } from "./types.js";
import type { FleetActions } from "./capabilities.js";

// Several tasks on one Mac: a slot limit with a queue, one writer per
// workspace, and a worktree on its own branch for each task that asks for one.

interface RunView {
  id: string;
  state: string;
  workspaceId: string;
  capabilities: FleetActions;
}
interface Page {
  run: RunView;
  events: { type: string; branch?: string; by?: string; state?: string }[];
}

function repo(dir: string, name: string) {
  const root = path.join(dir, name);
  fs.mkdirSync(root);
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "-c",
        "core.hooksPath=/dev/null",
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@localhost",
        ...args,
      ],
      {
        cwd: root,
        env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
      },
    )
      .toString()
      .trim();
  git("init", "--template=", "--initial-branch=main");
  fs.writeFileSync(path.join(root, "file.txt"), "one\n");
  git("add", ".");
  git("commit", "-m", "first");
  const first = git("rev-parse", "HEAD");
  fs.writeFileSync(path.join(root, "file.txt"), "two\n");
  git("commit", "-am", "second");
  return { root, git, first };
}

function fixture() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-tasks-")));
  const home = path.join(dir, "home");
  const events: Record<string, ClaudeEvents> = {};
  const started: { cwd: string; text: string }[] = [];
  const runner: ClaudeRunner = {
    reason: () => null,
    start(cwd, e) {
      const slot = { cwd, text: "" };
      started.push(slot);
      return {
        send(text) {
          slot.text = text;
          // The run id is not visible to a runner; tests find a run by its request.
          events[text] = e;
        },
        decide() {},
        cancel: () => e.exit(""),
      };
    },
  };
  const svc = new FleetHostService(home, runner);
  const a = repo(dir, "alpha"),
    b = repo(dir, "beta"),
    c = repo(dir, "gamma");
  const ws = {
    a: svc.register("Alpha", a.root),
    b: svc.register("Beta", b.root),
    c: svc.register("Gamma", c.root),
  };
  const peer = {
    hostId: "a".repeat(32),
    deviceId: "b".repeat(32),
    workspaces: [ws.a.id, ws.b.id, ws.c.id],
    control: true,
  };
  const start = (workspaceId: string, text: string, extra: object = {}, as = peer) => {
    const operationId = crypto.randomUUID();
    svc.mutate(as, HOST_API + "/runs", {
      operationId,
      hostId: as.hostId,
      workspaceId,
      text,
      ...extra,
    });
    return operationId;
  };
  const page = (id: string, as = peer) =>
    svc.read(as, HOST_API + "/runs/" + id + "/events") as Page;
  return {
    dir,
    home,
    svc,
    repos: { a, b, c },
    ws,
    peer,
    start,
    page,
    started,
    events,
    finish: (text: string) => events[text]!.exit(""),
    async close() {
      await svc.shutdown();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

test("tasks in different workspaces share the slots; the rest wait and start in order", async () => {
  const f = fixture();
  try {
    assert.equal(f.svc.concurrency(), 2, "two tasks at once by default");
    const one = f.start(f.ws.a.id, "one");
    const two = f.start(f.ws.b.id, "two");
    assert.equal(f.page(one).run.state, "running");
    assert.equal(f.page(two).run.state, "running");
    // Without asking to queue, a full host still refuses.
    assert.throws(() => f.start(f.ws.c.id, "three"), /host_busy/);
    const three = f.start(f.ws.c.id, "three", { queue: true });
    const queued = f.page(three);
    assert.equal(queued.run.state, "queued");
    assert.deepEqual(
      queued.events.map((e) => e.type),
      ["run_queued"],
    );
    assert.equal(queued.run.capabilities.cancel, true, "a waiting task can be withdrawn");
    assert.equal(f.started.length, 2, "nothing starts for a queued task");
    f.finish("one");
    await tick(10);
    const after = f.page(three);
    assert.equal(after.run.state, "running");
    assert.deepEqual(
      after.events.map((e) => e.type),
      ["run_queued", "turn_started"],
    );
    assert.equal(f.started.at(-1)!.text, "three");
  } finally {
    await f.close();
  }
});

test("one workspace has one writer: a second task there waits even with a free slot", async () => {
  const f = fixture();
  try {
    f.svc.configureConcurrency(3);
    f.start(f.ws.a.id, "first");
    assert.throws(() => f.start(f.ws.a.id, "second"), /host_busy/);
    const second = f.start(f.ws.a.id, "second", { queue: true });
    const other = f.start(f.ws.b.id, "elsewhere");
    assert.equal(f.page(second).run.state, "queued");
    assert.equal(f.page(other).run.state, "running");
    f.finish("first");
    await tick(10);
    assert.equal(f.page(second).run.state, "running");
  } finally {
    await f.close();
  }
});

test("a queued task is withdrawn without a process, and a revoked grant withdraws it too", async () => {
  const f = fixture();
  try {
    f.svc.configureConcurrency(1);
    f.start(f.ws.a.id, "busy");
    const withdrawn = f.start(f.ws.b.id, "later", { queue: true });
    f.svc.mutate(f.peer, HOST_API + "/runs/" + withdrawn + "/cancel", {
      operationId: crypto.randomUUID(),
      hostId: f.peer.hostId,
      workspaceId: f.ws.b.id,
    });
    const page = f.page(withdrawn);
    assert.equal(page.run.state, "cancelled");
    assert.deepEqual(
      page.events.map((e) => [e.type, e.by ?? e.state]),
      [
        ["run_queued", undefined],
        ["cancel_requested", "controller"],
        ["run_ended", "cancelled"],
      ],
    );
    const revoked = f.start(f.ws.c.id, "revoked later", { queue: true });
    f.svc.enforceGrant(f.peer.deviceId, { workspaces: [f.ws.a.id], control: true });
    assert.equal(f.page(revoked, { ...f.peer, workspaces: [f.ws.c.id] }).run.state, "cancelled");
    f.finish("busy");
    await tick(10);
    assert.equal(f.started.length, 1, "neither withdrawn task ever starts");
  } finally {
    await f.close();
  }
});

test("a task can get its own worktree and branch, covered by the source's grant", async () => {
  const f = fixture();
  try {
    const id = f.start(f.ws.a.id, "Fix the login form!", { isolation: "worktree" });
    const page = f.page(id);
    assert.notEqual(page.run.workspaceId, f.ws.a.id);
    const made = page.events.find((e) => e.type === "worktree_created");
    assert.match(made!.branch!, /^lisa\/fix-the-login-form-[0-9a-f]{6}$/);
    const worktree = f.svc.workspaces().find((w) => w.id === page.run.workspaceId)!;
    assert.equal(worktree.taskBranch, made!.branch);
    assert.equal(worktree.taskSource, f.ws.a.id);
    assert.equal(f.started[0]!.cwd, worktree.root, "the agent works in the new worktree");
    assert.equal(
      execFileSync("git", ["symbolic-ref", "HEAD"], { cwd: worktree.root }).toString().trim(),
      "refs/heads/" + made!.branch,
    );
    // The grant names only the source; the task's worktree follows it.
    const caps = f.svc.read(f.peer, HOST_API + "/capabilities") as {
      workspaces: { id: string; branch?: string; sourceId?: string }[];
    };
    assert.deepEqual(
      caps.workspaces.find((w) => w.id === worktree.id),
      {
        id: worktree.id,
        name: worktree.name,
        checkpoints: true,
        archived: false,
        branch: made!.branch,
        sourceId: f.ws.a.id,
        port: 41000,
      },
    );
    // Another task in the same repository runs beside it in a worktree of its own.
    const second = f.start(f.ws.a.id, "Second task", { isolation: "worktree" });
    assert.equal(f.page(second).run.state, "running");
    assert.notEqual(f.page(second).run.workspaceId, page.run.workspaceId);
    // A device without the source in its grant sees neither.
    assert.throws(() => f.page(id, { ...f.peer, workspaces: [f.ws.b.id] }), /run_not_found/);
    // A worktree is not made inside another task's worktree.
    assert.throws(
      () => f.start(worktree.id, "nested", { isolation: "worktree" }),
      /worktree_in_worktree/,
    );
  } finally {
    await f.close();
  }
});

test("a task's worktree starts at the base asked for, and a bad base leaves nothing behind", async () => {
  const f = fixture();
  try {
    const id = f.start(f.ws.a.id, "From the first commit", {
      isolation: "worktree",
      base: f.repos.a.first,
    });
    const root = f.svc.workspaces().find((w) => w.id === f.page(id).run.workspaceId)!.root;
    assert.equal(fs.readFileSync(path.join(root, "file.txt"), "utf8"), "one\n");
    const before = f.repos.a.git("branch", "--list", "lisa/*").split("\n").length;
    const parent = fs.readdirSync(path.dirname(f.repos.a.root)).length;
    assert.throws(
      () => f.start(f.ws.a.id, "nowhere", { isolation: "worktree", base: "no-such-branch" }),
      /base_not_found/,
    );
    assert.throws(() => f.start(f.ws.a.id, "flat", { base: "main" }), /base_requires_worktree/);
    assert.equal(f.repos.a.git("branch", "--list", "lisa/*").split("\n").length, before);
    assert.equal(fs.readdirSync(path.dirname(f.repos.a.root)).length, parent);
  } finally {
    await f.close();
  }
});

test("this Mac's own tasks have a stable host id and survive the remote-control switch", async () => {
  const f = fixture();
  try {
    const id = f.svc.localHostId();
    assert.match(id, /^[0-9a-f]{32}$/);
    assert.equal(f.svc.localHostId(), id);
    const local = {
      hostId: id,
      deviceId: LOCAL_DEVICE,
      workspaces: [f.ws.a.id, f.ws.b.id],
      control: true,
    };
    const mine = f.start(f.ws.a.id, "local work", {}, local);
    const theirs = f.start(f.ws.b.id, "remote work");
    f.svc.stopRemoteRuns();
    assert.equal(f.page(mine, local).run.state, "running");
    const stopped = f.page(theirs);
    assert.equal(stopped.run.state, "cancelled");
    assert.ok(stopped.events.some((e) => e.type === "cancel_requested" && e.by === "policy"));
  } finally {
    await f.close();
  }
});

test("Needs me includes older local drafts beyond both history limits and excludes remote work", async () => {
  const f = fixture();
  try {
    const owner = {
      hostId: f.svc.localHostId(),
      deviceId: LOCAL_DEVICE,
      workspaces: [f.ws.a.id],
      control: true,
    };
    const ids = Array.from({ length: 53 }, (_, n) =>
      f.start(f.ws.a.id, "Draft " + n, { draft: true }, owner),
    );
    f.start(f.ws.a.id, "Other device", { draft: true });
    assert.deepEqual(new Set(f.svc.needsMeRuns().map((run) => run.id)), new Set(ids));
    assert.equal(f.page(ids[0]!, owner).run.state, "draft");
  } finally {
    await f.close();
  }
});

test("the workbench tier lets Claude run approved commands, with the worktree's port", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-bench-")));
  const seen: { commands?: boolean; env?: Record<string, string> }[] = [];
  let events: ClaudeEvents | undefined;
  const runner: ClaudeRunner = {
    reason: () => null,
    start(_cwd, e, options) {
      seen.push(options ?? {});
      events = e;
      return { send() {}, decide() {}, cancel: () => e.exit("") };
    },
  };
  const svc = new FleetHostService(path.join(dir, "home"), runner, {
    codexWorkspace: runner,
  });
  try {
    const a = repo(dir, "alpha");
    const ws = svc.register("Alpha", a.root);
    const peer = {
      hostId: "a".repeat(32),
      deviceId: "b".repeat(32),
      workspaces: [ws.id],
      control: true,
    };
    const body = (extra: object) => ({
      operationId: crypto.randomUUID(),
      hostId: peer.hostId,
      workspaceId: ws.id,
      text: "Run the tests",
      ...extra,
    });
    assert.throws(
      () => svc.mutate(peer, HOST_API + "/runs", body({ tools: "everything" })),
      /invalid_tools/,
    );
    assert.throws(
      () =>
        svc.mutate(
          peer,
          HOST_API + "/runs",
          body({ tools: "workbench", agent: "codex-workspace" }),
        ),
      /workbench_requires_claude/,
    );
    const start = body({ tools: "workbench", isolation: "worktree" });
    svc.mutate(peer, HOST_API + "/runs", start);
    assert.equal(seen[0]!.commands, true);
    assert.match(seen[0]!.env!.LISA_PORT!, /^\d+$/);
    assert.equal(seen[0]!.env!.CONDUCTOR_PORT, seen[0]!.env!.LISA_PORT);
    events!.approval({
      id: crypto.randomUUID(),
      tool: "Bash",
      input: { command: "npm test -- --watch=false" },
      expiresAt: Date.now() + 10_000,
    });
    const page = svc.read(peer, HOST_API + "/runs/" + start.operationId + "/events") as Page & {
      events: { type: string; tool?: string; target?: string }[];
    };
    const asked = page.events.find((e) => e.type === "approval_requested")!;
    assert.deepEqual([asked.tool, asked.target], ["Bash", "npm test -- --watch=false"]);
    // A run without the tier gets files only.
    const plain = body({});
    svc.configureConcurrency(2);
    svc.mutate(peer, HOST_API + "/runs", { ...plain, isolation: "worktree" });
    assert.equal(seen.length, 2);
    assert.notEqual(seen[1]?.commands, true);
  } finally {
    await svc.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("old task worktrees are pruned only when finished and clean; the branch stays", async () => {
  const f = fixture();
  try {
    f.svc.configureConcurrency(4);
    const ids = ["one", "two", "three"].map((t) =>
      f.start(f.ws.a.id, t, { isolation: "worktree" }),
    );
    const roots = ids.map(
      (id) => f.svc.workspaces().find((w) => w.id === f.page(id).run.workspaceId)!.root,
    );
    for (const t of ["one", "two", "three"]) f.finish(t);
    await tick(10);
    // "two" leaves a change behind: it is never pruned.
    fs.writeFileSync(path.join(roots[1]!, "file.txt"), "changed\n");
    const removed = f.svc.pruneTaskWorktrees(0);
    assert.equal(removed.length, 2);
    assert.ok(!fs.existsSync(roots[0]!) && !fs.existsSync(roots[2]!));
    assert.ok(fs.existsSync(roots[1]!), "a worktree with changes stays");
    const branches = f.repos.a.git("branch", "--list", "lisa/*").split("\n").filter(Boolean);
    assert.equal(branches.length, 3, "branches are kept");
  } finally {
    await f.close();
  }
});

test("this Mac's own runs notify its owner with metadata only", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-notify-")));
  const notices: FleetNotice[] = [];
  let events: ClaudeEvents | undefined;
  const runner: ClaudeRunner = {
    reason: () => null,
    start(_c, e) {
      events = e;
      return { send() {}, decide() {}, cancel: () => e.exit("") };
    },
  };
  const svc = new FleetHostService(path.join(dir, "home"), runner, {
    notify: (n) => notices.push(n),
  });
  try {
    const a = repo(dir, "alpha");
    const ws = svc.register("Alpha", a.root);
    const peer = {
      hostId: svc.localHostId(),
      deviceId: LOCAL_DEVICE,
      workspaces: [ws.id],
      control: true,
    };
    svc.mutate(peer, HOST_API + "/runs", {
      operationId: crypto.randomUUID(),
      hostId: peer.hostId,
      workspaceId: ws.id,
      text: "Secret plan",
    });
    events!.approval({
      id: crypto.randomUUID(),
      tool: "Write",
      input: { file_path: "x.txt" },
      expiresAt: Date.now() + 9000,
    });
    events!.result("Private result", false);
    await tick(10);
    assert.deepEqual(
      notices.map((n) => [n.kind, n.tool, n.workspace, n.local]),
      [
        ["approval", "Write", "Alpha", true],
        ["waiting", undefined, "Alpha", true],
      ],
    );
    assert.doesNotMatch(JSON.stringify(notices), /Secret plan|Private result|x\.txt/);
    assert.equal(svc.needsMeRuns()[0]!.state, "waiting");
  } finally {
    await svc.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("cost, plan and subagents are recorded; a usage limit pauses the run and resumes it", async (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-usage-")));
  const sent: string[] = [];
  let events: ClaudeEvents | undefined;
  const runner: ClaudeRunner = {
    reason: () => null,
    start(_c, e) {
      events = e;
      return { send: (x) => void sent.push(x), decide() {}, cancel: () => e.exit("") };
    },
  };
  const svc = new FleetHostService(path.join(dir, "home"), runner);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const a = repo(dir, "alpha");
    const ws = svc.register("Alpha", a.root);
    const peer = {
      hostId: "a".repeat(32),
      deviceId: "b".repeat(32),
      workspaces: [ws.id],
      control: true,
    };
    const id = crypto.randomUUID();
    svc.mutate(peer, HOST_API + "/runs", {
      operationId: id,
      hostId: peer.hostId,
      workspaceId: ws.id,
      text: "Big job",
    });
    const plan = [{ content: "Read the code", status: "in_progress" }];
    events!.progress!({ kind: "plan", items: plan });
    events!.progress!({ kind: "plan", items: plan }); // unchanged: not recorded twice
    events!.progress!({ kind: "subagent", description: "Search for callers" });
    events!.result("Claude usage limit reached. Your limit will reset in 20 minutes.", true, {
      costUsd: 0.25,
      inputTokens: 1000,
      outputTokens: 200,
      rateLimited: true,
    });
    const page = () =>
      svc.read(peer, HOST_API + "/runs/" + id + "/events") as {
        run: { state: string; usage?: { costUsd: number; tokens: number } };
        events: { type: string; resumeAt?: number; auto?: boolean }[];
      };
    assert.equal(page().run.state, "waiting", "a usage limit is a pause, not a failure");
    assert.deepEqual(page().run.usage, { costUsd: 0.25, tokens: 1200 });
    assert.deepEqual(
      page().events.map((e) => e.type),
      ["turn_started", "plan_updated", "subagent_started", "turn_completed", "rate_limited"],
    );
    t.mock.timers.tick(20 * 60_000);
    assert.equal(sent.length, 2);
    assert.match(sent[1]!, /usage limit has reset/);
    assert.equal(page().events.at(-1)!.auto, true);
    assert.equal(page().run.state, "running");
  } finally {
    t.mock.timers.reset();
    await svc.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("the resume time follows the limit message, else backs off", () => {
  const now = new Date(2026, 11, 11, 13, 0, 0);
  assert.equal(resumeDelay("try again in 20 minutes", 0, now), 20 * 60_000);
  assert.equal(resumeDelay("Your limit resets at 3pm", 0, now), 2 * 3600_000 + 30_000);
  assert.equal(resumeDelay("rate limited", 0, now), 15 * 60_000);
  assert.equal(resumeDelay("rate limited", 2, now), 60 * 60_000);
});

test("plan first: the agent starts in plan mode and its plan is an approval", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-plan-")));
  const options: unknown[] = [];
  let events: ClaudeEvents | undefined;
  const runner: ClaudeRunner = {
    reason: () => null,
    start(_c, e, o) {
      options.push(o);
      events = e;
      return { send() {}, decide() {}, cancel: () => e.exit("") };
    },
  };
  const svc = new FleetHostService(path.join(dir, "home"), runner, { codexWorkspace: runner });
  try {
    const a = repo(dir, "alpha");
    const ws = svc.register("Alpha", a.root);
    const peer = {
      hostId: "a".repeat(32),
      deviceId: "b".repeat(32),
      workspaces: [ws.id],
      control: true,
    };
    const id = crypto.randomUUID();
    assert.throws(
      () =>
        svc.mutate(peer, HOST_API + "/runs", {
          operationId: crypto.randomUUID(),
          hostId: peer.hostId,
          workspaceId: ws.id,
          text: "x",
          agent: "codex-workspace",
          plan: true,
        }),
      /plan_requires_claude/,
    );
    svc.mutate(peer, HOST_API + "/runs", {
      operationId: id,
      hostId: peer.hostId,
      workspaceId: ws.id,
      text: "Refactor",
      plan: true,
    });
    assert.deepEqual(options[0], { commands: false, plan: true, env: {} });
    events!.approval({
      id: crypto.randomUUID(),
      tool: "ExitPlanMode",
      input: { plan: "1. Split the module\n2. Update callers" },
      expiresAt: Date.now() + 9000,
    });
    const page = svc.read(peer, HOST_API + "/runs/" + id + "/events") as {
      events: { type: string; tool?: string; target?: string }[];
    };
    const asked = page.events.find((e) => e.type === "approval_requested")!;
    assert.deepEqual([asked.tool, asked.target], ["ExitPlanMode", "1. Split the module"]);
  } finally {
    await svc.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test(
  "keep awake while agents run; a task worktree's dev server runs confined on its port",
  { skip: process.platform !== "darwin" },
  async () => {
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-awake-")));
    let events: ClaudeEvents | undefined;
    const runner: ClaudeRunner = {
      reason: () => null,
      start(_c, e) {
        events = e;
        return { send() {}, decide() {}, cancel: () => e.exit("") };
      },
    };
    const svc = new FleetHostService(path.join(dir, "home"), runner);
    try {
      const a = repo(dir, "alpha");
      fs.mkdirSync(path.join(a.root, ".lisa"));
      fs.writeFileSync(
        path.join(a.root, ".lisa", "workspace.json"),
        JSON.stringify({ run: 'echo "serving on $LISA_PORT"; exec sleep 30' }),
      );
      a.git("add", ".");
      a.git("commit", "-m", "scripts");
      const ws = svc.register("Alpha", a.root);
      const peer = {
        hostId: "a".repeat(32),
        deviceId: "b".repeat(32),
        workspaces: [ws.id],
        control: true,
      };
      const id = crypto.randomUUID();
      svc.mutate(peer, HOST_API + "/runs", {
        operationId: id,
        hostId: peer.hostId,
        workspaceId: ws.id,
        text: "x",
        isolation: "worktree",
      });
      assert.equal(svc.keepAwake().active, true, "caffeinate holds the Mac awake");
      events!.exit("");
      await tick(10);
      assert.equal(svc.keepAwake().active, false);
      assert.throws(() => svc.devServer(id, "start"), /scripts_untrusted/);
      svc.trustScripts(ws.id, svc.scriptStatus()[0]!.hash, true);
      const status = svc.devServer(id, "start") as { running: boolean; port: number };
      assert.equal(status.running, true);
      for (
        let i = 0;
        i < 100 && !(svc.devServerStatus(id) as { output?: string }).output?.includes("serving");
        i++
      )
        await tick(30);
      assert.match(
        (svc.devServerStatus(id) as { output: string }).output,
        new RegExp("serving on " + status.port),
      );
      svc.devServer(id, "stop");
      for (let i = 0; i < 100 && svc.devServerStatus(id).running; i++) await tick(30);
      assert.equal(svc.devServerStatus(id).running, false);
    } finally {
      await svc.shutdown();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  },
);

test("the backend's host publishes this Mac's runs to the roster as metadata", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-roster-")));
  const { fleetActivity, listFleetSessions } = await import("./activity.js");
  const { fleetSession } = await import("../../integrations/fleet/observer.js");
  const seen: { state: string; pendingTool?: string }[] = [];
  const onUpdate = (v: { state: string; pendingTool?: string }) => seen.push(v);
  fleetActivity.on("update", onUpdate);
  let events: ClaudeEvents | undefined;
  const runner: ClaudeRunner = {
    reason: () => null,
    start(_c, e) {
      events = e;
      return { send() {}, decide() {}, cancel: () => e.exit("") };
    },
  };
  const svc = new FleetHostService(path.join(dir, "home"), runner, { publish: true });
  try {
    const a = repo(dir, "alpha");
    const ws = svc.register("Alpha", a.root);
    const peer = {
      hostId: svc.localHostId(),
      deviceId: LOCAL_DEVICE,
      workspaces: [ws.id],
      control: true,
    };
    svc.mutate(peer, HOST_API + "/runs", {
      operationId: crypto.randomUUID(),
      hostId: peer.hostId,
      workspaceId: ws.id,
      text: "Private",
    });
    events!.approval({
      id: crypto.randomUUID(),
      tool: "Edit",
      input: { file_path: "a.txt" },
      expiresAt: Date.now() + 9000,
    });
    await tick(10);
    const roster = listFleetSessions().map(fleetSession);
    assert.equal(roster.length, 1);
    assert.deepEqual(
      [
        roster[0]!.agent,
        roster[0]!.state,
        roster[0]!.activity?.pendingPermission,
        roster[0]!.project,
      ],
      ["fleet", "waiting", "Edit", "claude-code · Alpha"],
    );
    assert.ok(seen.some((v) => v.state === "approval" && v.pendingTool === "Edit"));
    assert.doesNotMatch(JSON.stringify(roster), /Private|a\.txt/);
  } finally {
    fleetActivity.off("update", onUpdate);
    await svc.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a goal runs nothing until its spec is confirmed, then is accepted only on evidence", async () => {
  const f = fixture();
  try {
    const body = { hostId: f.peer.hostId, workspaceId: f.ws.a.id };
    assert.throws(
      () => f.svc.createGoal(f.peer, { ...body, title: "Dark mode", spec: "x", items: [] }),
      /invalid_items/,
    );
    const goal = f.svc.createGoal(f.peer, {
      ...body,
      title: "Dark mode",
      spec: "Add a dark theme behind a toggle; keep contrast AA.",
      items: ["Theme tokens", "Toggle in settings"],
    });
    assert.equal(goal.state, "spec");
    assert.equal(f.started.length, 0, "nothing runs before confirmation");
    const confirmed = f.svc.confirmGoal(f.peer, goal.id, { hostId: f.peer.hostId });
    assert.equal(confirmed.state, "working");
    assert.ok(
      confirmed.items.every((i) => "state" in i && i.state === "draft"),
      "drafts by default",
    );
    assert.match(
      (f.svc.read(f.peer, HOST_API + "/runs") as { runs: { group?: string }[] }).runs[0]!.group!,
      new RegExp(goal.id),
    );
    assert.equal(f.svc.goals(f.peer).goals.length, 1);
    assert.equal(
      f.svc.confirmGoal(f.peer, goal.id, {}).items.length,
      2,
      "confirming twice changes nothing",
    );
  } finally {
    await f.close();
  }
});
