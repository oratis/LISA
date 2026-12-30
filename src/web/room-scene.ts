import { readFileSync } from "node:fs";
import { DEFAULT_ROOM_SKIN, getRoomSkinCatalog } from "../room/skins.js";

const seated = JSON.parse(
  readFileSync(new URL("./assets/visuals/soft-ink-room-v2/manifest.json", import.meta.url), "utf8"),
);
const motion = JSON.parse(
  readFileSync(
    new URL("./assets/visuals/soft-ink-motion-v1/manifest.json", import.meta.url),
    "utf8",
  ),
);
for (const pose of ["work", "read", "tea"]) {
  const clip = `room-${pose}-natural`;
  seated.poses[pose] = {
    src: motion.clips[clip].poster,
    aspect: 1,
    contact: [75, 70],
    feet: [50, 94],
    clip,
  };
}

/** Scale around the pose's contact point so smaller figures stay on furniture. */
export const ROOM_CHARACTER_SCALE = 0.86;

/** Room-space anchors refer to the unscaled background, never the viewport.
 * A character's contact point (hips or soles) is pinned to one of these.
 * The same background pixels are reused as foreground furniture masks.
 */
export const ROOM_GEOMETRY = {
  room: {
    seat: [71.3, 61.8],
    feetFloor: 72,
    floor: [49.5, 87],
    window: [51, 72.5],
    chairFront:
      "polygon(69.6% 64%,70.7% 61.9%,76.5% 59.4%,80.2% 59.8%,82.7% 62.5%,81.9% 69.8%,79.7% 72.3%,72% 73%,69.6% 68.3%)",
    plantFront:
      "polygon(75.1% 61%,79.9% 56.8%,85% 56.2%,89.8% 58.8%,91.1% 63%,95.8% 65.4%,95.8% 76.6%,89.2% 82.2%,79.4% 82%,75.9% 75.9%,76% 68.1%)",
  },
  room2: {
    seat: [79.7, 68.2],
    feetFloor: 78.4,
    floor: [49.5, 87.5],
    window: [49, 72],
    chairFront:
      "polygon(86.8% 48.4%,89% 57%,88.8% 65.8%,85.8% 74.7%,83.8% 79.2%,82.9% 78.3%,86% 66%,87% 57.4%)",
    plantFront:
      "polygon(86.1% 86%,87.2% 80%,91.2% 80.1%,96.5% 83.9%,96% 93.8%,85.7% 94.3%,83.2% 90.2%)",
  },
} as const;

export type RoomPose =
  "stand" | "pjs" | "sleep" | "work" | "read" | "tea" | "listen" | "stretch" | "window";

/** Only actual activity signals select working/sleeping. Ambient activities
 * fill idle time and yield immediately to a real turn or dream. */
export function roomPose(state: {
  mood: string;
  dreaming: boolean;
  thinking: boolean;
  activity: string | null;
  tod: string | null;
}): RoomPose {
  if (state.dreaming) return "sleep";
  if (state.thinking) return "work";
  if (/sleep|nap/.test(state.mood)) return "sleep";
  if (/reading/.test(state.mood)) return "read";
  if (/working|studying|research|typing|writing|gaming|watching/.test(state.mood)) return "work";
  if (/drinking|tea|coffee/.test(state.mood)) return "tea";
  if (state.mood === "stretching") return "stretch";
  if (state.mood === "listening-music") return "listen";
  if (state.activity && ["read", "tea", "listen", "stretch", "window"].includes(state.activity)) {
    return state.activity as RoomPose;
  }
  return state.tod === "night" ? "pjs" : "stand";
}

/**
 * When wearing a non-default wardrobe skin, keep the chosen outfit visible on
 * plain night idle rather than silently reverting to the classic navy pajamas.
 * Sleeping/dreaming still uses the curled sleep pose in the chosen outfit.
 */
export function effectiveRoomPose(
  state: {
    mood: string;
    dreaming: boolean;
    thinking: boolean;
    activity: string | null;
    tod: string | null;
  },
  skin?: string | null,
): RoomPose {
  const pose = roomPose(state);
  if (pose === "pjs" && skin && skin !== "classic-hoodie") return "stand";
  return pose;
}

export function buildRoomSceneJs(): string {
  const skins = getRoomSkinCatalog();
  return [
    `var ROOM_CHARACTER_SCALE = ${ROOM_CHARACTER_SCALE};`,
    `var ROOM_GEOMETRY = ${JSON.stringify(ROOM_GEOMETRY)};`,
    `var ROOM_SEATED = ${JSON.stringify(seated)};`,
    `var ROOM_DEFAULT_SKIN = ${JSON.stringify(DEFAULT_ROOM_SKIN)};`,
    `var ROOM_SKINS = ${JSON.stringify(skins)};`,
    `var roomPose = ${roomPose.toString()};`,
    `var effectiveRoomPose = ${effectiveRoomPose.toString()};`,
  ].join("\n");
}

export const ROOM_SCENE_JS = buildRoomSceneJs();
