import assert from "node:assert/strict";
import os from "node:os";
import { test } from "node:test";
import { bubblewrapArgs } from "./claude.js";

test("on Linux the agent sees the system read-only, its workspace and scratch writable, and no home", () => {
  const args = bubblewrapArgs({
    cwd: "/srv/work/app",
    scratch: "/tmp/lisa-agent-x",
    binary: os.homedir() + "/.local/bin/claude",
    deny: [],
  });
  const joined = args.join(" ");
  assert.ok(
    joined.startsWith("--ro-bind / / --dev /dev --proc /proc --die-with-parent --new-session"),
  );
  assert.ok(joined.includes("--tmpfs " + os.homedir()), "the home folder is hidden");
  assert.ok(
    joined.includes("--ro-bind " + os.homedir() + "/.local/bin " + os.homedir() + "/.local/bin"),
  );
  assert.ok(joined.includes("--bind /srv/work/app /srv/work/app"));
  assert.ok(joined.includes("--bind /tmp/lisa-agent-x /tmp/lisa-agent-x"));
  assert.ok(joined.endsWith("--chdir /srv/work/app"));
  // The writable binds come after the hidden home, so they win.
  assert.ok(args.indexOf("--bind") > args.indexOf("--tmpfs"));
});
