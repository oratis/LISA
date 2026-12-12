import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { ClaudeEvents, ClaudeRunner } from "./claude.js";
import { FleetHostService } from "./host-service.js";
import { composeReviewMessage, summarizeChecks, validComments } from "./review.js";
import { fleetRoute, HOST_API } from "./types.js";

function setup() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-review-")));
  const root = path.join(dir, "project"),
    remote = path.join(dir, "remote.git"),
    bin = path.join(dir, "bin");
  fs.mkdirSync(root);
  fs.mkdirSync(bin);
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: path.join(dir, "gitconfig"),
    GIT_CONFIG_NOSYSTEM: "1",
  };
  fs.writeFileSync(env.GIT_CONFIG_GLOBAL, "[user]\n  name = Pat\n  email = pat@example.com\n");
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, env }).toString().trim();
  git(dir, "init", "--bare", "--initial-branch=main", remote);
  git(root, "init", "--template=", "--initial-branch=main");
  fs.writeFileSync(path.join(root, "file.txt"), "one\ntwo\nthree\n");
  git(root, "add", ".");
  git(root, "commit", "-m", "init");
  git(root, "remote", "add", "origin", remote);
  git(root, "push", "-u", "origin", "main");
  // A stand-in for the GitHub CLI: no PR exists yet; creating one prints its URL.
  fs.writeFileSync(
    path.join(bin, "gh"),
    [
      "#!/bin/sh",
      'echo "$@" >> "' + path.join(dir, "gh.log") + '"',
      'if [ "$1 $2" = "pr view" ]; then exit 1; fi',
      'if [ "$1 $2" = "pr create" ]; then echo https://github.com/example/project/pull/7; exit 0; fi',
      "exit 2",
    ].join("\n"),
    { mode: 0o755 },
  );
  const events: ClaudeEvents[] = [];
  const sent: string[] = [];
  const runner: ClaudeRunner = {
    reason: () => null,
    start(_cwd, e) {
      events.push(e);
      return { send: (t) => void sent.push(t), decide() {}, cancel: () => e.exit("") };
    },
  };
  const svc = new FleetHostService(path.join(dir, "home"), runner);
  const ws = svc.register("Project", root);
  const peer = {
    hostId: "a".repeat(32),
    deviceId: "b".repeat(32),
    workspaces: [ws.id],
    control: true,
  };
  const op = () => crypto.randomUUID();
  const id = op();
  svc.mutate(peer, HOST_API + "/runs", {
    operationId: id,
    hostId: peer.hostId,
    workspaceId: ws.id,
    text: "Make file.txt shout\nMore detail here",
    isolation: "worktree",
  });
  const run = () =>
    (svc.read(peer, HOST_API + "/runs/" + id) as { run: { workspaceId: string; state: string } })
      .run;
  const tree = svc.workspaces().find((w) => w.id === run().workspaceId)!;
  return { dir, root, remote, bin, env, git, svc, peer, id, run, tree, events, sent, op };
}

test("review comments are validated and composed into one anchored message", () => {
  const root = fs.realpathSync(os.tmpdir());
  assert.throws(
    () => validComments([{ path: "../etc/passwd", line: 1, body: "x" }], root),
    /invalid_path/,
  );
  assert.throws(
    () => validComments([{ path: ".git/config", line: 1, body: "x" }], root),
    /invalid_path/,
  );
  assert.throws(
    () => validComments([{ path: "a.ts", line: 1, body: " " }], root),
    /invalid_comments/,
  );
  const text = composeReviewMessage(
    validComments(
      [
        { path: "src/a.ts", line: 12, body: "Use a constant\nhere" },
        { path: "README.md", line: 0, body: "Mention the flag" },
      ],
      root,
    ),
    "Keep the diff small.",
  );
  assert.match(text, /^Review comments on your changes/);
  assert.match(text, /- src\/a\.ts:12 — Use a constant here/);
  assert.match(text, /- README\.md — Mention the flag/);
  assert.match(text, /Keep the diff small\.$/);
});

test("comments go back as a follow-up turn; resolved ones are not sent again; retries do not duplicate", async () => {
  const f = setup();
  try {
    f.events[0]!.result("Done", false);
    const body = (extra: object) => ({
      operationId: f.op(),
      hostId: f.peer.hostId,
      workspaceId: f.tree.id,
      ...extra,
    });
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
    const first = body({
      comments: [
        { path: "file.txt", line: 2, body: "Capitalise this" },
        { path: "file.txt", line: 3, body: "And this" },
      ],
      commentIds: [a, b],
    });
    f.svc.review(f.peer, f.id, first);
    assert.match(f.sent.at(-1)!, /file\.txt:2 — Capitalise this[\s\S]*file\.txt:3 — And this/);
    f.svc.review(f.peer, f.id, first); // the same request again
    const listed = f.svc.comments(f.peer, f.id).comments as { id: string; state: string }[];
    assert.equal(listed.length, 2);
    assert.ok(listed.every((c) => c.state === "sent"));
    f.events[0]!.result("Fixed both", false);
    f.svc.resolveComments(f.peer, f.id, body({ ids: [a] }));
    f.svc.review(f.peer, f.id, body({ comments: [], commentIds: [], note: "Also run the tests" }));
    const last = f.sent.at(-1)!;
    assert.doesNotMatch(last, /Capitalise this/);
    assert.match(last, /And this/);
    assert.match(last, /Also run the tests/);
  } finally {
    await f.svc.shutdown();
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});

test("a finished task is committed on its branch, pushed and opened as a pull request, as previewed", async () => {
  const f = setup();
  const savedPath = process.env.PATH,
    savedGlobal = process.env.GIT_CONFIG_GLOBAL;
  process.env.PATH = f.bin + ":" + savedPath;
  process.env.GIT_CONFIG_GLOBAL = f.env.GIT_CONFIG_GLOBAL;
  try {
    fs.writeFileSync(path.join(f.tree.root, "file.txt"), "ONE\nTWO\nTHREE\n");
    f.events[0]!.result("Shouted", false);
    const base = { hostId: f.peer.hostId, workspaceId: f.tree.id };
    assert.throws(
      () => f.svc.previewPullRequest(f.peer, f.id, base),
      /finish_source_first/,
      "a live session must finish first",
    );
    f.svc.mutate(f.peer, HOST_API + "/runs/" + f.id + "/cancel", { ...base, operationId: f.op() });
    const preview = f.svc.previewPullRequest(f.peer, f.id, base);
    assert.equal(preview.title, "Make file.txt shout");
    assert.deepEqual(preview.files, ["file.txt"]);
    assert.equal(preview.base, "main");
    assert.equal(preview.branch, f.tree.taskBranch);
    assert.equal(
      f.git(f.tree.root, "status", "--porcelain").length > 0,
      true,
      "nothing is committed by a preview",
    );
    assert.throws(
      () =>
        f.svc.pullRequest(f.peer, f.id, {
          ...base,
          operationId: f.op(),
          previewToken: "x",
          expiresAt: preview.expiresAt,
        }),
      /pr_preview_expired/,
    );
    const done = f.svc.pullRequest(f.peer, f.id, {
      ...base,
      operationId: f.op(),
      previewToken: preview.previewToken,
      expiresAt: preview.expiresAt,
    });
    assert.equal(done.url, "https://github.com/example/project/pull/7");
    assert.equal(f.git(f.remote, "rev-parse", "refs/heads/" + f.tree.taskBranch), done.commit);
    assert.equal(
      f.git(f.tree.root, "log", "-1", "--format=%an <%ae>|%s"),
      "Pat <pat@example.com>|Make file.txt shout",
    );
    const log = fs.readFileSync(path.join(f.dir, "gh.log"), "utf8");
    assert.match(
      log,
      new RegExp("pr create --head " + f.tree.taskBranch!.replace(/[/]/g, "\\/") + " --base main"),
    );
    const page = f.svc.read(f.peer, HOST_API + "/runs/" + f.id + "/events") as {
      events: { type: string; url?: string }[];
    };
    assert.equal(page.events.at(-1)!.type, "pr_opened");
  } finally {
    process.env.PATH = savedPath;
    if (savedGlobal === undefined) delete process.env.GIT_CONFIG_GLOBAL;
    else process.env.GIT_CONFIG_GLOBAL = savedGlobal;
    await f.svc.shutdown();
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});

test("files can be listed, read, searched and edited by hand when no agent is at work", async () => {
  const f = setup();
  try {
    const base = { hostId: f.peer.hostId, workspaceId: f.tree.id };
    const q = (s: string) => new URLSearchParams(s);
    assert.deepEqual(
      (f.svc.browse(f.peer, f.id, "files", q("")) as { entries: { name: string }[] }).entries.map(
        (e) => e.name,
      ),
      ["file.txt"],
    );
    assert.equal(
      (f.svc.browse(f.peer, f.id, "file", q("path=file.txt")) as { content: string }).content,
      "one\ntwo\nthree\n",
    );
    assert.throws(
      () => f.svc.browse(f.peer, f.id, "file", q("path=../project/file.txt")),
      /invalid_path/,
    );
    const found = f.svc.browse(f.peer, f.id, "search", q("q=two")) as {
      matches: { path: string; line: number }[];
    };
    assert.deepEqual(
      found.matches.map((m) => [m.path, m.line]),
      [["file.txt", 2]],
    );
    assert.throws(
      () => f.svc.saveFile(f.peer, f.id, { ...base, path: "notes.md", content: "x" }),
      /host_busy/,
      "the agent is still working there",
    );
    f.events[0]!.exit("");
    f.svc.saveFile(f.peer, f.id, { ...base, path: "notes.md", content: "# Notes\n" });
    assert.equal(fs.readFileSync(path.join(f.tree.root, "notes.md"), "utf8"), "# Notes\n");
    assert.throws(
      () => f.svc.saveFile(f.peer, f.id, { ...base, path: ".env", content: "x" }),
      /invalid_path/,
    );
  } finally {
    await f.svc.shutdown();
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});

test("new routes are on the allow-list with exact shapes", () => {
  const id = crypto.randomUUID();
  const r = HOST_API + "/runs/" + id;
  for (const ok of [
    ["GET", r + "/comments"],
    ["GET", r + "/pr"],
    ["GET", r + "/files?path=src%2Fa"],
    ["GET", r + "/search?q=hello"],
    ["POST", r + "/review"],
    ["POST", r + "/pr-preview"],
    ["POST", r + "/pr"],
    ["POST", r + "/file-save"],
  ])
    assert.ok(fleetRoute(ok[0]!, ok[1]!), ok.join(" "));
  for (const bad of [
    ["GET", r + "/files?cmd=rm"],
    ["POST", r + "/files"],
    ["GET", r + "/review"],
  ])
    assert.ok(!fleetRoute(bad[0]!, bad[1]!), bad.join(" "));
});

test("check rollups count passing, failing and pending checks", () => {
  assert.deepEqual(
    summarizeChecks([
      { name: "test", conclusion: "SUCCESS" },
      { name: "lint", conclusion: "FAILURE" },
      { context: "deploy", state: "PENDING" },
      { name: "docs", conclusion: "SKIPPED" },
    ]),
    { passing: 2, failing: 1, pending: 1, failed: ["lint"] },
  );
});

test("a task can start from a GitHub issue: its branch is named after it and the PR closes it", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-issue-")));
  const root = path.join(dir, "project"),
    bin = path.join(dir, "bin");
  fs.mkdirSync(root);
  fs.mkdirSync(bin);
  const git = (...a: string[]) =>
    execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@l", ...a], {
      cwd: root,
      env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
    });
  git("init", "--template=", "--initial-branch=main");
  fs.writeFileSync(path.join(root, "a.txt"), "a\n");
  git("add", ".");
  git("commit", "-m", "init");
  const issue = {
    number: 7,
    title: "Login button is grey",
    url: "https://github.com/example/project/issues/7",
    labels: [{ name: "bug" }],
    body: "Steps to reproduce…",
  };
  fs.writeFileSync(
    path.join(bin, "gh"),
    `#!/bin/sh\nif [ "$1 $2" = "issue list" ]; then echo '${JSON.stringify([issue])}'; exit 0; fi\nexit 1\n`,
    { mode: 0o755 },
  );
  const saved = process.env.PATH;
  process.env.PATH = bin + ":" + saved;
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
    const ws = svc.register("Project", root);
    const peer = {
      hostId: "a".repeat(32),
      deviceId: "b".repeat(32),
      workspaces: [ws.id],
      control: true,
    };
    const { issues } = svc.issues(peer, ws.id);
    assert.deepEqual(
      issues.map((i) => [i.number, i.title, i.labels]),
      [[7, "Login button is grey", ["bug"]]],
    );
    assert.throws(
      () =>
        svc.mutate(peer, HOST_API + "/runs", {
          operationId: crypto.randomUUID(),
          hostId: peer.hostId,
          workspaceId: ws.id,
          text: "x",
          isolation: "worktree",
          issue: { number: 7, url: "https://evil.example/7" },
        }),
      /invalid_issue/,
    );
    const id = crypto.randomUUID();
    svc.mutate(peer, HOST_API + "/runs", {
      operationId: id,
      hostId: peer.hostId,
      workspaceId: ws.id,
      text: "Resolve GitHub issue #7: Login button is grey",
      isolation: "worktree",
      issue: { number: 7, url: issue.url },
    });
    const run = (svc.read(peer, HOST_API + "/runs/" + id) as { run: { workspaceId: string } }).run;
    const tree = svc.workspaces().find((w) => w.id === run.workspaceId)!;
    assert.match(tree.taskBranch!, /^lisa\/issue-7-[0-9a-f]{6}$/);
    events!.exit("");
    const text = (
      svc as unknown as { pullRequestText(r: unknown): { body: string } }
    ).pullRequestText({ id, agent: "claude-code", result: "Fixed" });
    assert.match(text.body, /Closes #7$/);
  } finally {
    process.env.PATH = saved;
    await svc.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a failed check on a pull request becomes a fix draft, once per commit and at most three times", async () => {
  const f = setup();
  const savedPath = process.env.PATH,
    savedGlobal = process.env.GIT_CONFIG_GLOBAL;
  // This gh has a pull request whose "test" check failed.
  fs.writeFileSync(
    path.join(f.bin, "gh"),
    [
      "#!/bin/sh",
      'case "$1 $2 $3" in',
      '  "pr view https"*) echo \'{"url":"https://github.com/example/project/pull/7","number":7,"state":"OPEN","isDraft":false,"reviewDecision":null,"mergeStateStatus":"BLOCKED","statusCheckRollup":[{"name":"test","conclusion":"FAILURE"}]}\'; exit 0;;',
      "esac",
      'if [ "$1 $2" = "pr view" ]; then exit 1; fi',
      'if [ "$1 $2" = "pr create" ]; then echo https://github.com/example/project/pull/7; exit 0; fi',
      'if [ "$1 $2" = "pr merge" ]; then echo "$@" >> "' +
        path.join(f.dir, "merge.log") +
        '"; exit 0; fi',
      "exit 2",
    ].join("\n"),
    { mode: 0o755 },
  );
  process.env.PATH = f.bin + ":" + savedPath;
  process.env.GIT_CONFIG_GLOBAL = f.env.GIT_CONFIG_GLOBAL;
  try {
    fs.writeFileSync(path.join(f.tree.root, "file.txt"), "changed\n");
    f.events[0]!.result("Done", false);
    const base = { hostId: f.peer.hostId, workspaceId: f.tree.id };
    f.svc.mutate(f.peer, HOST_API + "/runs/" + f.id + "/cancel", { ...base, operationId: f.op() });
    const preview = f.svc.previewPullRequest(f.peer, f.id, base);
    f.svc.pullRequest(f.peer, f.id, {
      ...base,
      operationId: f.op(),
      previewToken: preview.previewToken,
      expiresAt: preview.expiresAt,
    });
    assert.deepEqual(f.svc.prSettingsOf(f.id), { autoFix: "off", autoMerge: false, fixes: 0 });
    f.svc.prSettings(f.peer, f.id, { ...base, autoFix: "draft", autoMerge: true });
    assert.match(
      fs.readFileSync(path.join(f.dir, "merge.log"), "utf8"),
      /pr merge https:\/\/github.com\/example\/project\/pull\/7 --auto --squash/,
    );
    const before = (f.svc.read(f.peer, HOST_API + "/runs") as { runs: unknown[] }).runs.length;
    f.svc.patrolPullRequests(Date.now() + 200_000);
    const runs = (
      f.svc.read(f.peer, HOST_API + "/runs") as {
        runs: { id: string; state: string; workspaceId: string }[];
      }
    ).runs;
    assert.equal(runs.length, before + 1, "one fix task");
    const fix = runs[0]!;
    assert.equal(fix.state, "draft");
    assert.equal(fix.workspaceId, f.tree.id, "the fix works in the same worktree");
    const text = f.svc.read(f.peer, HOST_API + "/runs/" + fix.id + "/events") as {
      events: { prompt?: string; type: string }[];
    };
    assert.equal(
      text.events.some((e) => e.type === "run_drafted"),
      true,
    );
    // The same commit is not fixed twice.
    f.svc.mutate(f.peer, HOST_API + "/runs/" + fix.id + "/cancel", {
      ...base,
      operationId: f.op(),
    });
    f.svc.patrolPullRequests(Date.now() + 400_000);
    assert.equal(
      (f.svc.read(f.peer, HOST_API + "/runs") as { runs: unknown[] }).runs.length,
      before + 1,
    );
    assert.equal(f.svc.prSettingsOf(f.id).fixes, 1);
  } finally {
    process.env.PATH = savedPath;
    if (savedGlobal === undefined) delete process.env.GIT_CONFIG_GLOBAL;
    else process.env.GIT_CONFIG_GLOBAL = savedGlobal;
    await f.svc.shutdown();
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});

test("discarding a losing variant removes its worktree and branch, and needs confirmation", async () => {
  const f = setup();
  try {
    f.events[0]!.exit("");
    const base = { hostId: f.peer.hostId, workspaceId: f.tree.id };
    assert.throws(() => f.svc.discard(f.peer, f.id, base), /discard_needs_confirmation/);
    f.svc.discard(f.peer, f.id, { ...base, confirmed: true });
    assert.ok(!fs.existsSync(f.tree.root));
    assert.equal(f.git(f.root, "branch", "--list", f.tree.taskBranch!), "");
  } finally {
    await f.svc.shutdown();
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});

test("comments from earlier reviews in a repository become lessons for its next task", async () => {
  const f = setup();
  try {
    f.events[0]!.result("Done", false);
    f.svc.review(f.peer, f.id, {
      operationId: f.op(),
      hostId: f.peer.hostId,
      workspaceId: f.tree.id,
      comments: [{ path: "file.txt", line: 1, body: "Use the logger, not console.log" }],
      commentIds: [crypto.randomUUID()],
    });
    const source = f.svc.workspaces().find((w) => w.id === f.tree.taskSource)!;
    assert.deepEqual(f.svc.reviewLessons(source.id), [
      "Earlier review on file.txt: Use the logger, not console.log",
    ]);
  } finally {
    await f.svc.shutdown();
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
