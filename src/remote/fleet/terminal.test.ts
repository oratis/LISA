import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as tick } from "node:timers/promises";
import { test } from "node:test";
import { tmuxName, WorkspaceTerminals } from "./terminal.js";

function fakePty() {
  const spawned: { file: string; args: string[]; cwd?: string; env?: Record<string, string> }[] =
    [];
  const written: string[] = [];
  let onData: (d: string) => void = () => {};
  const module = {
    spawn(file: string, args: string[], opts: { cwd?: string; env?: Record<string, string> }) {
      spawned.push({ file, args, ...opts });
      return {
        onData: (cb: (d: string) => void) => (onData = cb),
        onExit: () => {},
        write: (d: string) => void written.push(d),
        resize: () => {},
        kill: () => {},
      };
    },
  };
  return { module, spawned, written, emit: (d: string) => onData(d) };
}

test("a workspace has one terminal; it replays what was shown and passes keys through", async () => {
  const pty = fakePty();
  const terms = new WorkspaceTerminals(
    async () => pty.module,
    () => true,
  );
  const a = await terms.open({ workspaceId: "w1", cwd: "/tmp", env: { LISA_PORT: "41000" } });
  const again = await terms.open({ workspaceId: "w1", cwd: "/tmp" });
  assert.equal(again.id, a.id, "reopening joins the live terminal");
  assert.equal(a.persistent, true);
  assert.deepEqual(pty.spawned[0]!.args, ["new-session", "-A", "-s", tmuxName("w1"), "-c", "/tmp"]);
  assert.equal(pty.spawned[0]!.env!.LISA_PORT, "41000");
  pty.emit("hello ");
  const seen: string[] = [];
  const stop = terms.subscribe(a.id, (d) => seen.push(d));
  pty.emit("world");
  stop();
  pty.emit("!");
  assert.deepEqual(seen, ["hello ", "world"]);
  terms.input(a.id, "ls\r");
  assert.deepEqual(pty.written, ["ls\r"]);
  assert.throws(() => terms.input(a.id, 5), /invalid_input/);
  assert.equal(
    tmuxName("w1"),
    tmuxName("w1"),
    "the same workspace finds the same session after a restart",
  );
});

test("without tmux the terminal is a login shell", async () => {
  const pty = fakePty();
  const terms = new WorkspaceTerminals(
    async () => pty.module,
    () => false,
  );
  const t = await terms.open({ workspaceId: "w2", cwd: "/tmp" });
  assert.equal(t.persistent, false);
  assert.deepEqual(pty.spawned[0]!.args, ["-l"]);
});

test("a real shell answers in the workspace", async (t) => {
  const terms = new WorkspaceTerminals(undefined, () => false);
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fleet-term-")));
  let opened;
  try {
    opened = await terms.open({ workspaceId: "w3", cwd: dir });
  } catch (err) {
    t.skip("node-pty cannot start here: " + (err as Error).message);
    return;
  }
  try {
    let out = "";
    terms.subscribe(opened.id, (d) => (out += d));
    terms.input(opened.id, "pwd; echo lisa-$((6*7))\r");
    for (let i = 0; i < 100 && !out.includes("lisa-42"); i++) await tick(50);
    assert.match(out, /lisa-42/);
    assert.ok(out.includes(dir), "the shell starts in the workspace");
  } finally {
    terms.closeAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
