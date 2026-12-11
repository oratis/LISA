import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as tick } from "node:timers/promises";
import { test } from "node:test";
import { customAgentArgv, loadCustomAgents, parseCustomAgent } from "./custom-agents.js";

test("a descriptor passes the task as one argument, never inside another", () => {
  const ok = parseCustomAgent({ id: "my-agent", command: "my-agent", args: ["run", "{task}"] });
  assert.equal(typeof ok, "object");
  if (typeof ok === "string") return;
  assert.deepEqual(customAgentArgv(ok, "fix it; rm -rf /"), {
    cmd: "my-agent",
    args: ["run", "fix it; rm -rf /"],
  });
  const reasons = [
    { id: "x", command: "a", args: ["{task}"] },
    { id: "claude", command: "a", args: ["{task}"] },
    { id: "ok-id", command: "bin/agent", args: ["{task}"] },
    { id: "ok-id", command: "agent", args: ["--prompt={task}"] },
    { id: "ok-id", command: "agent", args: ["{task}", "{task}"] },
    { id: "ok-id", command: "agent", args: ["run"] },
  ].map((d) => parseCustomAgent(d));
  assert.ok(
    reasons.every((r) => typeof r === "string"),
    JSON.stringify(reasons),
  );
});

test("descriptors load from agents.d with problems reported, not thrown", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "custom-agents-"));
  try {
    const dir = path.join(home, "agents.d");
    fs.mkdirSync(dir);
    fs.writeFileSync(
      path.join(dir, "good.json"),
      JSON.stringify({ id: "good", label: "Good", command: "/bin/echo", args: ["{task}"] }),
    );
    fs.writeFileSync(path.join(dir, "bad.json"), "{ not json");
    fs.writeFileSync(
      path.join(dir, "zz-dupe.json"),
      JSON.stringify({ id: "good", command: "x", args: ["{task}"] }),
    );
    const { agents, problems } = loadCustomAgents(home);
    assert.deepEqual(
      agents.map((a) => [a.id, a.label]),
      [["good", "Good"]],
    );
    assert.equal(problems.length, 2);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test(
  "a dispatched agent writes its workspace and its own state, not the home folder or LISA's data",
  { skip: process.platform !== "darwin" || !fs.existsSync("/usr/bin/sandbox-exec") },
  async () => {
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "dispatch-box-")));
    const saved = { HOME: process.env.HOME, LISA_HOME: process.env.LISA_HOME };
    const home = path.join(root, "home"),
      lisa = path.join(root, "lisa"),
      work = path.join(root, "work");
    for (const d of [home, lisa, work, path.join(home, ".claude")])
      fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(lisa, "config.env"), "ANTHROPIC_API_KEY=secret\n");
    const agent = path.join(root, "fake-agent.sh");
    fs.writeFileSync(
      agent,
      [
        "#!/bin/sh",
        'echo "$1" > task.txt',
        'cat "$LISA_PROBE_HOME/config.env" > leaked.txt 2>/dev/null',
        'touch "$HOME/escaped" 2>/dev/null',
        'touch "$HOME/.claude/session.json" && echo state-ok > state.txt',
      ].join("\n"),
      { mode: 0o755 },
    );
    process.env.HOME = home;
    process.env.LISA_HOME = lisa;
    process.env.LISA_PROBE_HOME = lisa;
    try {
      const { launchCustomAgent } = await import("../tools/dispatch_agent.js");
      const r = await launchCustomAgent(
        { id: "fake", label: "Fake", command: agent, args: ["{task}"], strengths: [], file: "" },
        "write the task",
        work,
        { worktree: true },
      );
      assert.equal(r.error, undefined);
      assert.equal(r.sandbox, "seatbelt");
      for (let i = 0; i < 100 && !fs.existsSync(path.join(work, "state.txt")); i++) await tick(50);
      assert.equal(fs.readFileSync(path.join(work, "task.txt"), "utf8"), "write the task\n");
      assert.equal(fs.readFileSync(path.join(work, "state.txt"), "utf8"), "state-ok\n");
      assert.ok(!fs.existsSync(path.join(home, "escaped")), "no write outside its folders");
      assert.equal(
        fs.readFileSync(path.join(work, "leaked.txt"), "utf8"),
        "",
        "LISA's keys stay unreadable",
      );
    } finally {
      process.env.HOME = saved.HOME;
      if (saved.LISA_HOME === undefined) delete process.env.LISA_HOME;
      else process.env.LISA_HOME = saved.LISA_HOME;
      delete process.env.LISA_PROBE_HOME;
      fs.rmSync(root, { recursive: true, force: true });
    }
  },
);

test("a launch says whether it bills an API key or the CLI's own sign-in", async () => {
  const { billingNote } = await import("../tools/dispatch_agent.js");
  assert.match(billingNote("claude", {}), /the claude CLI's own sign-in/);
  assert.match(billingNote("claude", { ANTHROPIC_API_KEY: "k" }), /API key \(ANTHROPIC_API_KEY/);
  assert.match(billingNote("codex", { OPENAI_API_KEY: " " }), /own sign-in/);
});
