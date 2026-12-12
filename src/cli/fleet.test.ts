import assert from "node:assert/strict";
import { test } from "node:test";
import { EXIT_WAITING, exitCodeFor, parseFleetArgs } from "./fleet.js";

test("fleet args: positional words, value flags and switches", () => {
  const p = parseFleetArgs([
    "start",
    "App",
    "Fix",
    "it",
    "--agent",
    "codex-workspace",
    "--wait",
    "90",
    "--plan",
  ]);
  assert.ok(!("error" in p));
  if ("error" in p) return;
  assert.equal(p.command, "start");
  assert.deepEqual(p.positional, ["App", "Fix", "it"]);
  assert.equal(p.flags.get("agent"), "codex-workspace");
  assert.equal(p.flags.get("wait"), "90");
  assert.equal(p.flags.get("plan"), true);
  const bare = parseFleetArgs(["start", "App", "task", "--wait"]);
  assert.ok(!("error" in bare) && bare.flags.get("wait") === true);
  assert.ok("error" in parseFleetArgs([]));
});

test("exit codes tell a script whether the task waits on a person", () => {
  assert.equal(exitCodeFor("completed"), 0);
  assert.equal(exitCodeFor("running"), 0);
  assert.equal(exitCodeFor("approval"), EXIT_WAITING);
  assert.equal(exitCodeFor("waiting"), EXIT_WAITING);
  assert.equal(exitCodeFor("failed"), 1);
});
