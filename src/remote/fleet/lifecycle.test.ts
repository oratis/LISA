import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as tick } from "node:timers/promises";
import { test } from "node:test";
import type { ClaudeEvents, ClaudeRunner } from "./claude.js";
import { FleetHostService } from "./host-service.js";
import { copyIncludedFiles, readWorkspaceScripts, workspaceEnv } from "./lifecycle.js";
import { HOST_API } from "./types.js";

const confinable =
  (process.platform === "darwin" && fs.existsSync("/usr/bin/sandbox-exec")) ||
  process.platform === "linux";

function repo(files: Record<string, string>) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-life-")));
  const root = path.join(dir, "project");
  fs.mkdirSync(root);
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      ["-c", "core.hooksPath=/dev/null", "-c", "user.name=T", "-c", "user.email=t@l", ...args],
      {
        cwd: root,
        env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
      },
    ).toString();
  git("init", "--template=", "--initial-branch=main");
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), content);
  }
  git("add", ".");
  git("commit", "-m", "init");
  return { dir, root, git };
}

test("scripts come from LISA's file, else Conductor's; trust follows their exact content", () => {
  const lisa = repo({
    ".lisa/workspace.json": JSON.stringify({ setup: "npm ci", run: "npm run dev" }),
    "conductor.json": JSON.stringify({ scripts: { setup: "ignored" } }),
  });
  const conductor = repo({
    "conductor.json": JSON.stringify({ scripts: { setup: "pnpm i", archive: "rm -rf tmp" } }),
  });
  const none = repo({ "README.md": "# none\n" });
  try {
    const a = readWorkspaceScripts(lisa.root)!;
    assert.deepEqual(
      [a.file, a.setup, a.run, a.archive],
      [".lisa/workspace.json", "npm ci", "npm run dev", undefined],
    );
    const b = readWorkspaceScripts(conductor.root)!;
    assert.deepEqual([b.file, b.setup, b.archive], ["conductor.json", "pnpm i", "rm -rf tmp"]);
    assert.equal(readWorkspaceScripts(none.root), undefined);
    fs.writeFileSync(
      path.join(lisa.root, ".lisa/workspace.json"),
      JSON.stringify({ setup: "npm ci && curl evil" }),
    );
    assert.notEqual(readWorkspaceScripts(lisa.root)!.hash, a.hash);
    // A link could point anywhere: it is not read.
    fs.rmSync(path.join(lisa.root, ".lisa/workspace.json"));
    fs.symlinkSync(
      path.join(conductor.root, "conductor.json"),
      path.join(lisa.root, ".lisa/workspace.json"),
    );
    assert.equal(readWorkspaceScripts(lisa.root)!.file, "conductor.json");
  } finally {
    for (const r of [lisa, conductor, none]) fs.rmSync(r.dir, { recursive: true, force: true });
  }
});

test(".worktreeinclude copies the ignored files it names, and nothing else", () => {
  const r = repo({
    ".gitignore": ".env\nsecrets/\nbuild/\n",
    ".worktreeinclude": ".env\nsecrets/\nnotes.txt\n",
  });
  const target = path.join(r.dir, "target");
  fs.mkdirSync(target);
  try {
    fs.writeFileSync(path.join(r.root, ".env"), "TOKEN=1\n");
    fs.mkdirSync(path.join(r.root, "secrets"));
    fs.writeFileSync(path.join(r.root, "secrets", "key.pem"), "key\n");
    // Listed but not ignored: Git would see it, so it is not copied.
    fs.writeFileSync(path.join(r.root, "notes.txt"), "draft\n");
    // Ignored but not listed.
    fs.mkdirSync(path.join(r.root, "build"));
    fs.writeFileSync(path.join(r.root, "build", "out.js"), "x\n");
    fs.symlinkSync("/etc/hosts", path.join(r.root, "secrets", "link"));
    const result = copyIncludedFiles(r.root, target);
    assert.equal(fs.readFileSync(path.join(target, ".env"), "utf8"), "TOKEN=1\n");
    assert.equal(fs.readFileSync(path.join(target, "secrets", "key.pem"), "utf8"), "key\n");
    assert.ok(!fs.existsSync(path.join(target, "notes.txt")));
    assert.ok(!fs.existsSync(path.join(target, "build")));
    assert.ok(!fs.existsSync(path.join(target, "secrets", "link")));
    assert.equal(result.copied, 2);
  } finally {
    fs.rmSync(r.dir, { recursive: true, force: true });
  }
});

test("scripts see the worktree's paths and port under LISA's and Conductor's names", () => {
  const env = workspaceEnv({ root: "/w/task", source: "/w/repo", name: "lisa/x", port: 41010 });
  assert.equal(env.LISA_PORT, "41010");
  assert.equal(env.CONDUCTOR_PORT, "41010");
  assert.equal(env.CONDUCTOR_ROOT_PATH, "/w/repo");
  assert.equal(env.LISA_WORKSPACE_PATH, "/w/task");
  assert.match(env.LISA_DB_NAME, /^lisa_[0-9a-f]{8}$/);
  assert.equal(env.COMPOSE_PROJECT_NAME, env.LISA_DB_NAME);
});

function host(files: Record<string, string>) {
  const r = repo(files);
  const home = path.join(r.dir, "home");
  const sends: { cwd: string; text: string }[] = [];
  const events: ClaudeEvents[] = [];
  const runner: ClaudeRunner = {
    reason: () => null,
    start(cwd, e) {
      events.push(e);
      return {
        send: (text) => {
          sends.push({ cwd, text });
        },
        decide() {},
        cancel: () => e.exit(""),
      };
    },
  };
  const svc = new FleetHostService(home, runner);
  const ws = svc.register("Project", r.root);
  const peer = {
    hostId: "a".repeat(32),
    deviceId: "b".repeat(32),
    workspaces: [ws.id],
    control: true,
  };
  const start = (text: string) => {
    const operationId = crypto.randomUUID();
    svc.mutate(peer, HOST_API + "/runs", {
      operationId,
      hostId: peer.hostId,
      workspaceId: ws.id,
      text,
      isolation: "worktree",
    });
    return operationId;
  };
  const page = (id: string) =>
    svc.read(peer, HOST_API + "/runs/" + id + "/events") as {
      run: { state: string; workspaceId: string; result: string };
      events: { type: string; reason?: string; code?: number; port?: number; output?: string }[];
    };
  return { r, svc, ws, start, page, sends, events };
}

async function until(check: () => boolean) {
  for (let i = 0; i < 400 && !check(); i++) await tick(25);
  assert.ok(check(), "condition not reached");
}

test(
  "a trusted setup script runs confined in the new worktree before the agent starts",
  { skip: !confinable },
  async () => {
    const f = host({
      ".lisa/workspace.json": JSON.stringify({
        setup:
          'echo "$LISA_PORT $CONDUCTOR_PORT" > setup-ran.txt && touch "$HOME/lisa-setup-escaped" 2>/dev/null; exit 0',
      }),
    });
    try {
      // Untrusted: the agent starts at once and the page says why setup did not run.
      const first = f.start("First");
      assert.deepEqual(
        f.page(first).events.map((e) => [e.type, e.reason]),
        [
          ["worktree_created", undefined],
          ["setup_skipped", "untrusted"],
          ["turn_started", undefined],
        ],
      );
      const status = f.svc.scriptStatus();
      assert.equal(status.length, 1);
      assert.equal(status[0]!.trusted, false);
      assert.throws(() => f.svc.trustScripts(f.ws.id, "stale", true), /scripts_changed/);
      f.svc.trustScripts(f.ws.id, status[0]!.hash, true);
      const second = f.start("Second");
      assert.equal(f.page(second).run.state, "preparing");
      await until(() => f.page(second).run.state === "running");
      const page = f.page(second);
      assert.deepEqual(
        page.events.map((e) => e.type),
        ["worktree_created", "setup_started", "setup_finished", "turn_started"],
      );
      const port = page.events[0]!.port!;
      assert.equal(page.events[2]!.code, 0);
      const root = f.svc.workspaces().find((w) => w.id === page.run.workspaceId)!.root;
      assert.equal(fs.readFileSync(path.join(root, "setup-ran.txt"), "utf8"), `${port} ${port}\n`);
      assert.ok(!fs.existsSync(path.join(os.homedir(), "lisa-setup-escaped")), "no writes outside");
      assert.equal(f.sends.at(-1)!.cwd, root);
      // Each worktree has a port block of its own.
      assert.notEqual(f.page(first).events[0]!.port, port);
    } finally {
      await f.svc.shutdown();
      fs.rmSync(f.r.dir, { recursive: true, force: true });
    }
  },
);

test(
  "a failing setup ends the run instead of handing over a half-built worktree",
  { skip: !confinable },
  async () => {
    const f = host({
      ".lisa/workspace.json": JSON.stringify({ setup: "echo broken >&2; exit 3" }),
    });
    try {
      f.svc.trustScripts(f.ws.id, f.svc.scriptStatus()[0]!.hash, true);
      const id = f.start("Will fail");
      await until(() => f.page(id).run.state === "failed");
      const page = f.page(id);
      assert.equal(page.run.result, "setup_failed");
      const finished = page.events.find((e) => e.type === "setup_finished")!;
      assert.equal(finished.code, 3);
      assert.match(finished.output!, /broken/);
      assert.equal(f.sends.length, 0, "no agent started");
    } finally {
      await f.svc.shutdown();
      fs.rmSync(f.r.dir, { recursive: true, force: true });
    }
  },
);

test("a setup in progress is cancelled with its run", { skip: !confinable }, async () => {
  const f = host({ ".lisa/workspace.json": JSON.stringify({ setup: "sleep 30" }) });
  try {
    f.svc.trustScripts(f.ws.id, f.svc.scriptStatus()[0]!.hash, true);
    const id = f.start("Slow");
    const run = f.page(id).run;
    assert.equal(run.state, "preparing");
    f.svc.mutate(
      { hostId: "a".repeat(32), deviceId: "b".repeat(32), workspaces: [f.ws.id], control: true },
      HOST_API + "/runs/" + id + "/cancel",
      { operationId: crypto.randomUUID(), hostId: "a".repeat(32), workspaceId: run.workspaceId },
    );
    await until(() => f.page(id).run.state === "cancelled");
    assert.equal(f.sends.length, 0);
  } finally {
    await f.svc.shutdown();
    fs.rmSync(f.r.dir, { recursive: true, force: true });
  }
});

test(
  "a task is verified done only with passing tests and its pull request",
  { skip: !confinable },
  async () => {
    const f = host({ ".lisa/workspace.json": JSON.stringify({ test: "test -f done.txt" }) });
    try {
      f.svc.trustScripts(f.ws.id, f.svc.scriptStatus()[0]!.hash, true);
      const id = f.start("Make it pass");
      const ws = f.page(id).run.workspaceId;
      const peer = {
        hostId: "a".repeat(32),
        deviceId: "b".repeat(32),
        workspaces: [f.ws.id],
        control: true,
      };
      const body = { hostId: peer.hostId, workspaceId: ws };
      f.events[0]!.result("done", false);
      f.events[0]!.exit("");
      const before = f.svc.verify(peer, id, body);
      assert.deepEqual([before.verified, before.missing], [false, ["testPassed", "prUrl"]]);
      f.svc.runTests(peer, id, body);
      await until(() => f.page(id).events.some((e) => e.type === "checks_finished"));
      assert.equal(f.page(id).events.find((e) => e.type === "checks_finished")!.code, 1);
      const root = f.svc.workspaces().find((w) => w.id === ws)!.root;
      fs.writeFileSync(path.join(root, "done.txt"), "ok\n");
      f.svc.runTests(peer, id, body);
      await until(() => f.page(id).events.filter((e) => e.type === "checks_finished").length === 2);
      assert.deepEqual(f.svc.verify(peer, id, body).missing, ["prUrl"]);
      const db = new DatabaseSync(path.join(f.r.dir, "home", "fleet", "runs.sqlite"));
      db.prepare("INSERT INTO pull_requests VALUES(?,?,?,?,?)").run(
        id,
        "https://github.com/example/p/pull/1",
        "lisa/x",
        "abc",
        Date.now(),
      );
      db.close();
      assert.equal(f.svc.verify(peer, id, body).verified, true);
      assert.equal(f.page(id).events.at(-1)!.type, "run_verified");
    } finally {
      await f.svc.shutdown();
      fs.rmSync(f.r.dir, { recursive: true, force: true });
    }
  },
);
