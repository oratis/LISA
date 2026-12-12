import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { contextBlock, projectContext, projectNames } from "./context.js";

test("project context gathers memory lines that name the project, for the person to review", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "fleet-context-"));
  const saved = process.env.LISA_HOME;
  process.env.LISA_HOME = home;
  try {
    fs.mkdirSync(path.join(home, "memory"), { recursive: true });
    fs.writeFileSync(
      path.join(home, "memory", "MEMORY.md"),
      "- The demo-app uses pnpm, not npm\n- Prefers tea\n- Deploys of Demo App go through staging first\n",
    );
    const notes = await projectContext(projectNames("/work/demo-app", "Demo App"));
    assert.deepEqual(notes.slice(0, 2), [
      "The demo-app uses pnpm, not npm",
      "Deploys of Demo App go through staging first",
    ]);
    assert.ok(!notes.some((n) => n.includes("tea")));
    assert.match(contextBlock(notes), /^What LISA remembers about this project/);
    assert.equal(contextBlock([]), "");
  } finally {
    if (saved === undefined) delete process.env.LISA_HOME;
    else process.env.LISA_HOME = saved;
    fs.rmSync(home, { recursive: true, force: true });
  }
});
