import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { homeForUid, homeScope, scopedUid } from "../paths.js";
import {
  MAX_ROOM_ITEMS,
  placeRoomItem,
  readRoomDecor,
  removeRoomItem,
  resetRoomDecor,
  roomDecorBus,
  roomDecorFile,
  setRoomBackdrop,
  setRoomLighting,
  setRoomSkin,
  setRoomTheme,
  type RoomDecorState,
} from "./store.js";
import { DEFAULT_ROOM_SKIN, getRoomSkinCatalog, isRoomSkinId, ROOM_SKIN_IDS } from "./skins.js";
import { roomDecorateTool } from "../tools/room_decorate.js";

describe("room decor store, wardrobe skins, and tool (Phases 4 & 5)", () => {
  test("skin catalog exposes default and all curated outfits with bilingual metadata", () => {
    const catalog = getRoomSkinCatalog();
    assert.equal(catalog.length, ROOM_SKIN_IDS.length);
    assert.equal(catalog[0]?.id, DEFAULT_ROOM_SKIN);
    assert.equal(catalog[0]?.isDefault, true);
    assert.equal(catalog[0]?.available, true);
    for (const skin of catalog) {
      assert.ok(isRoomSkinId(skin.id));
      assert.ok(skin.name.en.length > 0 && skin.name.zh.length > 0);
      assert.ok(skin.tagline.en.length > 0 && skin.tagline.zh.length > 0);
      assert.equal(skin.palette.length, 3);
    }
    assert.equal(isRoomSkinId("not-a-skin"), false);
  });

  test("persists theme, backdrop, skin, lighting, and bounded props isolated per Lisa home", async () => {
    const homeA = await fs.mkdtemp(path.join(os.tmpdir(), "lisa-room-a-"));
    const homeB = await fs.mkdtemp(path.join(os.tmpdir(), "lisa-room-b-"));
    const events: RoomDecorState[] = [];
    const listener = (s: RoomDecorState) => events.push(s);
    roomDecorBus.on("change", listener);
    try {
      const initial = await readRoomDecor(homeA);
      assert.equal(initial.theme, "studio");
      assert.equal(initial.backdrop, "room");
      assert.equal(initial.backdropSaved, false);
      assert.equal(initial.skin, DEFAULT_ROOM_SKIN);
      assert.equal(initial.lighting, "auto");
      assert.deepEqual(initial.items, []);

      await setRoomTheme("stargazer", homeA);
      await setRoomBackdrop("room2", homeA);
      await setRoomSkin("moonlit-stargazer", homeA);
      await setRoomLighting("warm", homeA);
      const { item } = await placeRoomItem(
        {
          id: "brass-lamp",
          slot: "desk",
          label: "Brass desk lamp",
          emoji: "🪔",
          note: "Late-night reading",
        },
        homeA,
      );
      assert.equal(item.id, "brass-lamp");
      assert.ok(events.some((e) => e.skin === "moonlit-stargazer" && e.backdrop === "room2"));

      // Home B remains untouched.
      const stateB = await readRoomDecor(homeB);
      assert.equal(stateB.theme, "studio");
      assert.equal(stateB.backdrop, "room");
      assert.equal(stateB.skin, DEFAULT_ROOM_SKIN);
      assert.equal(stateB.items.length, 0);

      // Update in place preserves item count.
      await placeRoomItem({ id: "brass-lamp", slot: "window", label: "Warm window lamp" }, homeA);
      const afterUpdate = await readRoomDecor(homeA);
      assert.equal(afterUpdate.theme, "stargazer");
      assert.equal(afterUpdate.backdrop, "room2");
      assert.equal(afterUpdate.skin, "moonlit-stargazer");
      assert.equal(afterUpdate.lighting, "warm");
      assert.equal(afterUpdate.items.length, 1);
      assert.equal(afterUpdate.items[0]?.slot, "window");

      // Enforces item cap.
      for (let i = 1; i < MAX_ROOM_ITEMS; i++) {
        await placeRoomItem({ id: `item-${i}`, slot: "shelf", label: `Book ${i}` }, homeA);
      }
      await assert.rejects(
        () => placeRoomItem({ id: "overflow", slot: "shelf", label: "Too many" }, homeA),
        /maximum/,
      );

      const removed = await removeRoomItem("brass-lamp", homeA);
      assert.equal(removed.removed, true);
      assert.equal(removed.state.items.length, MAX_ROOM_ITEMS - 1);

      const reset = await resetRoomDecor(homeA);
      assert.equal(reset.theme, "studio");
      assert.equal(reset.backdrop, "room");
      assert.equal((await readRoomDecor(homeA)).backdropSaved, true);
      assert.equal(reset.skin, DEFAULT_ROOM_SKIN);
      assert.equal(reset.items.length, 0);
    } finally {
      roomDecorBus.off("change", listener);
      await fs.rm(homeA, { recursive: true, force: true });
      await fs.rm(homeB, { recursive: true, force: true });
    }
  });

  test("legacy or invalid backdrops stay unset until an explicit selection", async () => {
    const home = await fs.mkdtemp(path.join(os.tmpdir(), "lisa-room-legacy-"));
    try {
      const file = roomDecorFile(home);
      await fs.mkdir(path.dirname(file));
      await fs.writeFile(file, JSON.stringify({ version: 1, theme: "botanical" }));
      await setRoomSkin("winter-knit", home);
      const migrated = await readRoomDecor(home);
      assert.equal(migrated.theme, "botanical");
      assert.equal(migrated.backdropSaved, false);
      await setRoomBackdrop("room", home);
      assert.equal((await readRoomDecor(home)).backdropSaved, true);
      await fs.writeFile(file, JSON.stringify({ backdrop: "room2" }));
      assert.equal((await readRoomDecor(home)).backdropSaved, true);
      await fs.writeFile(file, JSON.stringify({ backdrop: "invalid", backdropSaved: true }));
      assert.equal((await readRoomDecor(home)).backdropSaved, false);
      await fs.writeFile(file, "{");
      assert.equal((await readRoomDecor(home)).backdropSaved, false);
    } finally {
      await fs.rm(home, { recursive: true, force: true });
    }
  });

  test("concurrent changes retain click order, props and tenant origins without hard links", async (t) => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "lisa-room-cloud-"));
    const oldHome = process.env.LISA_HOME;
    const oldEdition = process.env.LISA_EDITION;
    const events: Array<{ uid: string | null; state: RoomDecorState }> = [];
    const listener = (state: RoomDecorState) => events.push({ uid: scopedUid(), state });
    roomDecorBus.on("change", listener);
    try {
      process.env.LISA_HOME = root;
      process.env.LISA_EDITION = "cloud";
      const link = t.mock.method(fs, "link", async () => {
        throw Object.assign(new Error("hard links unsupported"), { code: "ENOSYS" });
      });
      const homeA = homeForUid("a");
      const homeB = homeForUid("b");
      await Promise.all([
        homeScope.run(homeA, () => setRoomSkin("winter-knit")),
        homeScope.run(homeB, () => setRoomSkin("sunlit-academy")),
        setRoomBackdrop("room2", homeA),
        placeRoomItem({ id: "plant", slot: "desk", label: "Fern" }, homeA),
        setRoomSkin("cyber-street", homeA),
      ]);
      assert.ok(link.mock.callCount() >= 5);
      const finalA = await readRoomDecor(homeA);
      assert.equal(finalA.skin, "cyber-street");
      assert.equal(finalA.backdrop, "room2");
      assert.equal(finalA.items[0]?.id, "plant");
      assert.deepEqual(
        events.filter((e) => e.uid === "a").map((e) => e.state.skin),
        ["winter-knit", "winter-knit", "winter-knit", "cyber-street"],
      );
      assert.deepEqual(
        events.filter((e) => e.uid === "b").map((e) => e.state),
        [await readRoomDecor(homeB)],
      );
      assert.equal(events.length, 5);
    } finally {
      roomDecorBus.off("change", listener);
      if (oldHome === undefined) delete process.env.LISA_HOME;
      else process.env.LISA_HOME = oldHome;
      if (oldEdition === undefined) delete process.env.LISA_EDITION;
      else process.env.LISA_EDITION = oldEdition;
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  test("room_decorate tool operates inside active homeScope and validates skin/backdrop inputs", async () => {
    const home = await fs.mkdtemp(path.join(os.tmpdir(), "lisa-room-tool-"));
    const ctx = { cwd: home, signal: new AbortController().signal, log: () => {} };
    try {
      await homeScope.run(home, async () => {
        const resTheme = JSON.parse(
          await roomDecorateTool.execute({ action: "set_theme", theme: "botanical" }, ctx),
        );
        assert.equal(resTheme.theme, "botanical");

        const resBackdrop = JSON.parse(
          await roomDecorateTool.execute({ action: "set_backdrop", backdrop: "room2" }, ctx),
        );
        assert.equal(resBackdrop.backdrop, "room2");

        const resSkin = JSON.parse(
          await roomDecorateTool.execute({ action: "set_skin", skin: "winter-knit" }, ctx),
        );
        assert.equal(resSkin.skin, "winter-knit");

        const resLight = JSON.parse(
          await roomDecorateTool.execute({ action: "set_lighting", lighting: "dim" }, ctx),
        );
        assert.equal(resLight.lighting, "dim");

        const resPlace = JSON.parse(
          await roomDecorateTool.execute(
            { action: "place_item", id: "fern", slot: "window", label: "Potted fern", emoji: "🌿" },
            ctx,
          ),
        );
        assert.equal(resPlace.ok, true);
        assert.equal(resPlace.count, 1);

        const state = JSON.parse(await roomDecorateTool.execute({ action: "get" }, ctx));
        assert.equal(state.theme, "botanical");
        assert.equal(state.backdrop, "room2");
        assert.equal(state.skin, "winter-knit");
        assert.equal(state.lighting, "dim");
        assert.equal(state.items[0]?.id, "fern");

        const resRm = JSON.parse(
          await roomDecorateTool.execute({ action: "remove_item", id: "fern" }, ctx),
        );
        assert.equal(resRm.removed, true);

        await assert.rejects(
          () => roomDecorateTool.execute({ action: "set_theme", theme: "invalid" }, ctx),
          /Invalid room theme/,
        );
        await assert.rejects(
          () => roomDecorateTool.execute({ action: "set_skin", skin: "invalid" }, ctx),
          /Invalid room skin/,
        );
        await assert.rejects(
          () => roomDecorateTool.execute({ action: "set_backdrop", backdrop: "invalid" }, ctx),
          /Invalid room backdrop/,
        );
      });
    } finally {
      await fs.rm(home, { recursive: true, force: true });
    }
  });
});
