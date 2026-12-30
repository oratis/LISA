import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { getRoomSkinCatalog } from "../room/skins.js";
import {
  effectiveRoomPose,
  roomPose,
  ROOM_SCENE_JS,
  roomActorLayout,
  ROOM_GEOMETRY,
} from "./room-scene.js";

const idle = { mood: "neutral", dreaming: false, thinking: false, activity: null, tod: "day" };

test("live work and dreaming interrupt ambient activities, including stale sleepy moods", () => {
  assert.equal(roomPose({ ...idle, activity: "tea", thinking: true }), "work");
  assert.equal(roomPose({ ...idle, mood: "sleepy", thinking: true }), "work");
  assert.equal(roomPose({ ...idle, thinking: true, dreaming: true }), "sleep");
});

test("reading and drinking use their own chair poses; only plain night idle uses pajamas", () => {
  assert.equal(roomPose({ ...idle, mood: "reading-book", tod: "night" }), "read");
  assert.equal(roomPose({ ...idle, mood: "drinking-coffee" }), "tea");
  assert.equal(roomPose({ ...idle, mood: "working-coding" }), "work");
  assert.equal(roomPose({ ...idle, mood: "napping" }), "sleep");
  assert.equal(roomPose({ ...idle, activity: "window", tod: "night" }), "window");
  assert.equal(roomPose({ ...idle, tod: "night" }), "pjs");
});

test("non-default wardrobe skins keep the chosen outfit on night idle while still sleeping when dreaming", () => {
  assert.equal(effectiveRoomPose({ ...idle, tod: "night" }, "classic-hoodie"), "pjs");
  assert.equal(effectiveRoomPose({ ...idle, tod: "night" }, "winter-knit"), "stand");
  assert.equal(
    effectiveRoomPose({ ...idle, dreaming: true, tod: "night" }, "winter-knit"),
    "sleep",
  );
  assert.equal(
    effectiveRoomPose({ ...idle, mood: "reading-book", tod: "night" }, "sunlit-academy"),
    "read",
  );
});

test("the script embedded in the room has the same state policy as the server module", () => {
  const context = vm.createContext({});
  vm.runInContext(ROOM_SCENE_JS, context);
  for (const mood of ["neutral", "reading-book", "working-research", "sleepy"]) {
    assert.equal(
      vm.runInContext(`roomPose(${JSON.stringify({ ...idle, mood })})`, context),
      roomPose({ ...idle, mood }),
    );
  }
  assert.equal(
    vm.runInContext(
      `effectiveRoomPose(${JSON.stringify({ ...idle, tod: "night" })}, "winter-knit")`,
      context,
    ),
    "stand",
  );
});

test("room placement pins each outfit to the chair and shoe line without rescaling between rooms", () => {
  const context = vm.createContext({});
  vm.runInContext(ROOM_SCENE_JS, context);
  for (const skin of getRoomSkinCatalog()) {
    for (const pose of [
      "stand",
      "stretch",
      "listen",
      "window",
      "sleep",
      "work",
      "tea",
      "read",
    ] as const) {
      const outfit = skin.poses[pose];
      const studio = roomActorLayout("room", pose, outfit);
      for (const theme of ["room", "room2"] as const) {
        const geometry = ROOM_GEOMETRY[theme];
        const a = roomActorLayout(theme, pose, outfit);
        const serialized = vm.runInContext(
          `JSON.stringify(roomActorLayout("${theme}", "${pose}", ${JSON.stringify(outfit)}))`,
          context,
        );
        assert.deepEqual(JSON.parse(serialized), a);
        assert.equal(a.height, studio.height);
        assert.equal(a.width, studio.width);
        assert.deepEqual([a.x, a.y], geometry[a.support]);
        if (pose !== "sleep") {
          const bottom = a.y + (a.height * ((outfit ? 99 : 94.25) - a.contactY)) / 100;
          assert.ok(Math.abs(bottom - (a.support === "seat" ? geometry.feetFloor : a.y)) < 0.01);
        }
        assert.equal(a.feetOpacity > 0, a.support === "seat" && pose !== "sleep");
        if (!skin.isDefault) assert.equal(a.clip, null);
        else if (a.clip) assert.ok(a.src.endsWith("/" + a.clip + "-static.webp"));
      }
    }
  }
});
