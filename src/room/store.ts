/**
 * Room Phase 4 & 5 — Lisa's sovereign room decoration and wardrobe state
 * (`<lisaHome>/soul/room.json`).
 *
 * Keeps theme, visual backdrop (`room` | `room2`), active outfit skin, ambient
 * lighting preference, and up to 12 placed room props so Lisa (and the user via
 * the Wardrobe) can personalize her space and sync across main GUI, standalone
 * Room window, and macOS desktop wallpaper (see docs/PLAN_ROOM_v1.0.md and
 * docs/PLAN_ROOM_SKINS_AND_DESKTOP_2026-12-30.md).
 */
import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import path from "node:path";
import { isCloud } from "../edition.js";
import { pathExists } from "../fs-utils.js";
import { homeScope, lisaHome } from "../paths.js";
import { withSoulLock } from "../soul/lock.js";
import { DEFAULT_ROOM_SKIN, isRoomSkinId, ROOM_SKIN_IDS, type RoomSkinId } from "./skins.js";

export const ROOM_THEMES = ["studio", "rainy-window", "stargazer", "botanical"] as const;
export type RoomTheme = (typeof ROOM_THEMES)[number];

export const ROOM_BACKDROPS = ["room", "room2"] as const;
export type RoomBackdrop = (typeof ROOM_BACKDROPS)[number];

export const ROOM_LIGHTING = ["auto", "warm", "cool", "dim"] as const;
export type RoomLighting = (typeof ROOM_LIGHTING)[number];

export const ROOM_SLOTS = [
  "desk",
  "window",
  "shelf",
  "wall",
  "rug",
  "side-table",
  "bedside",
] as const;
export type RoomSlot = (typeof ROOM_SLOTS)[number];

export const MAX_ROOM_ITEMS = 12;
const MAX_LABEL_LEN = 64;
const MAX_NOTE_LEN = 200;
const MAX_EMOJI_LEN = 12;

export interface RoomDecorItem {
  id: string;
  slot: RoomSlot;
  label: string;
  emoji?: string;
  note?: string;
  placedAt: string;
}

export interface RoomDecorState {
  version: 1;
  theme: RoomTheme;
  backdrop: RoomBackdrop;
  /** A legacy local backdrop is used until the first explicit choice or reset. */
  backdropSaved: boolean;
  skin: RoomSkinId;
  lighting: RoomLighting;
  items: RoomDecorItem[];
  updatedAt: string;
}

/**
 * Process-wide bus emitting `change` whenever room decor/skin/backdrop updates.
 * Web server attaches a listener (just like moodBus) to broadcast live updates
 * over `/events` SSE so Room tab, RoomWindow, and Desktop Wallpaper stay in sync.
 */
export const roomDecorBus = new EventEmitter();
roomDecorBus.setMaxListeners(64);

export function defaultRoomDecorState(now = new Date()): RoomDecorState {
  return {
    version: 1,
    theme: "studio",
    backdrop: "room",
    backdropSaved: false,
    skin: DEFAULT_ROOM_SKIN,
    lighting: "auto",
    items: [],
    updatedAt: now.toISOString(),
  };
}

export function roomDecorFile(home = lisaHome()): string {
  return path.join(home, "soul", "room.json");
}

function isRoomTheme(v: unknown): v is RoomTheme {
  return typeof v === "string" && (ROOM_THEMES as readonly string[]).includes(v);
}

export function isRoomBackdrop(v: unknown): v is RoomBackdrop {
  return typeof v === "string" && (ROOM_BACKDROPS as readonly string[]).includes(v);
}

function isRoomLighting(v: unknown): v is RoomLighting {
  return typeof v === "string" && (ROOM_LIGHTING as readonly string[]).includes(v);
}

function isRoomSlot(v: unknown): v is RoomSlot {
  return typeof v === "string" && (ROOM_SLOTS as readonly string[]).includes(v);
}

function sanitizeText(raw: string, maxLen: number): string {
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function normalizeItem(raw: unknown): RoomDecorItem | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || !/^[a-zA-Z0-9_-]{2,48}$/.test(r.id)) return null;
  if (!isRoomSlot(r.slot)) return null;
  if (typeof r.label !== "string") return null;
  const label = sanitizeText(r.label, MAX_LABEL_LEN);
  if (!label) return null;
  const item: RoomDecorItem = {
    id: r.id,
    slot: r.slot,
    label,
    placedAt: typeof r.placedAt === "string" ? r.placedAt : new Date().toISOString(),
  };
  if (typeof r.emoji === "string") {
    const emoji = sanitizeText(r.emoji, MAX_EMOJI_LEN);
    if (emoji) item.emoji = emoji;
  }
  if (typeof r.note === "string") {
    const note = sanitizeText(r.note, MAX_NOTE_LEN);
    if (note) item.note = note;
  }
  return item;
}

export async function readRoomDecor(home = lisaHome()): Promise<RoomDecorState> {
  const file = roomDecorFile(home);
  if (!(await pathExists(file))) return defaultRoomDecorState();
  try {
    const raw = JSON.parse(await fs.readFile(file, "utf8")) as Record<string, unknown>;
    const theme = isRoomTheme(raw.theme) ? raw.theme : "studio";
    const backdrop = isRoomBackdrop(raw.backdrop) ? raw.backdrop : "room";
    const skin = isRoomSkinId(raw.skin) ? raw.skin : DEFAULT_ROOM_SKIN;
    const lighting = isRoomLighting(raw.lighting) ? raw.lighting : "auto";
    const items: RoomDecorItem[] = [];
    if (Array.isArray(raw.items)) {
      for (const entry of raw.items) {
        const normalized = normalizeItem(entry);
        if (normalized && !items.some((x) => x.id === normalized.id)) {
          items.push(normalized);
        }
        if (items.length >= MAX_ROOM_ITEMS) break;
      }
    }
    return {
      version: 1,
      theme,
      backdrop,
      backdropSaved: isRoomBackdrop(raw.backdrop) && raw.backdropSaved !== false,
      skin,
      lighting,
      items,
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
    };
  } catch {
    return defaultRoomDecorState();
  }
}

// Preserve click order within a process (also on gcsfuse without hard links).
// The shared soul file lock protects the entire read-modify-write against
// other processes. Scope both the lock and the SSE emission to the same home.
const pendingWrites = new Map<string, Promise<void>>();

async function withRoomWrite<T>(home: string, fn: () => Promise<T>): Promise<T> {
  const previous = pendingWrites.get(home) ?? Promise.resolve();
  const run = previous.then(() =>
    homeScope.run(home, async () => {
      await fs.mkdir(path.dirname(roomDecorFile(home)), { recursive: true, mode: 0o700 });
      return withSoulLock(fn, { createDir: false, pidLiveness: !isCloud() });
    }),
  );
  const tail = run.then(
    () => {},
    () => {},
  );
  pendingWrites.set(home, tail);
  try {
    return await run;
  } finally {
    if (pendingWrites.get(home) === tail) pendingWrites.delete(home);
  }
}

async function writeRoomDecor(state: RoomDecorState, home: string): Promise<void> {
  const file = roomDecorFile(home);
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
  await fs.rename(tmp, file);
  roomDecorBus.emit("change", state);
}

function updateRoomDecor(
  home: string,
  changes: Partial<Pick<RoomDecorState, "theme" | "backdrop" | "skin" | "lighting">>,
): Promise<RoomDecorState> {
  return withRoomWrite(home, async () => {
    const state = await readRoomDecor(home);
    Object.assign(state, changes);
    if (changes.backdrop) state.backdropSaved = true;
    state.updatedAt = new Date().toISOString();
    await writeRoomDecor(state, home);
    return state;
  });
}

export async function setRoomTheme(theme: RoomTheme, home = lisaHome()): Promise<RoomDecorState> {
  if (!isRoomTheme(theme)) {
    throw new Error(`Invalid room theme "${String(theme)}". Valid: ${ROOM_THEMES.join(", ")}`);
  }
  return updateRoomDecor(home, { theme });
}

export async function setRoomBackdrop(
  backdrop: RoomBackdrop,
  home = lisaHome(),
): Promise<RoomDecorState> {
  if (!isRoomBackdrop(backdrop)) {
    throw new Error(
      `Invalid room backdrop "${String(backdrop)}". Valid: ${ROOM_BACKDROPS.join(", ")}`,
    );
  }
  return updateRoomDecor(home, { backdrop });
}

export async function setRoomSkin(skin: RoomSkinId, home = lisaHome()): Promise<RoomDecorState> {
  if (!isRoomSkinId(skin)) {
    throw new Error(`Invalid room skin "${String(skin)}". Valid: ${ROOM_SKIN_IDS.join(", ")}`);
  }
  return updateRoomDecor(home, { skin });
}

export async function setRoomLighting(
  lighting: RoomLighting,
  home = lisaHome(),
): Promise<RoomDecorState> {
  if (!isRoomLighting(lighting)) {
    throw new Error(
      `Invalid room lighting "${String(lighting)}". Valid: ${ROOM_LIGHTING.join(", ")}`,
    );
  }
  return updateRoomDecor(home, { lighting });
}

export async function placeRoomItem(
  input: { id?: string; slot: RoomSlot; label: string; emoji?: string; note?: string },
  home = lisaHome(),
): Promise<{ state: RoomDecorState; item: RoomDecorItem }> {
  if (!isRoomSlot(input.slot)) {
    throw new Error(`Invalid room slot "${String(input.slot)}". Valid: ${ROOM_SLOTS.join(", ")}`);
  }
  const label = sanitizeText(input.label ?? "", MAX_LABEL_LEN);
  if (!label) throw new Error("Room item label is required.");
  return withRoomWrite(home, async () => {
    const state = await readRoomDecor(home);
    const id =
      input.id && /^[a-zA-Z0-9_-]{2,48}$/.test(input.id)
        ? input.id
        : `prop-${crypto.randomBytes(4).toString("hex")}`;
    const existingIndex = state.items.findIndex((x) => x.id === id);
    if (existingIndex === -1 && state.items.length >= MAX_ROOM_ITEMS) {
      throw new Error(`Room already has the maximum of ${MAX_ROOM_ITEMS} items. Remove one first.`);
    }
    const nowIso = new Date().toISOString();
    const item: RoomDecorItem = {
      id,
      slot: input.slot,
      label,
      ...(input.emoji ? { emoji: sanitizeText(input.emoji, MAX_EMOJI_LEN) } : {}),
      ...(input.note ? { note: sanitizeText(input.note, MAX_NOTE_LEN) } : {}),
      placedAt: nowIso,
    };
    if (existingIndex >= 0) {
      state.items[existingIndex] = item;
    } else {
      state.items.push(item);
    }
    state.updatedAt = nowIso;
    await writeRoomDecor(state, home);
    return { state, item };
  });
}

export async function removeRoomItem(
  id: string,
  home = lisaHome(),
): Promise<{ state: RoomDecorState; removed: boolean }> {
  return withRoomWrite(home, async () => {
    const state = await readRoomDecor(home);
    const before = state.items.length;
    state.items = state.items.filter((x) => x.id !== id);
    const removed = state.items.length < before;
    if (removed) {
      state.updatedAt = new Date().toISOString();
      await writeRoomDecor(state, home);
    }
    return { state, removed };
  });
}

export async function resetRoomDecor(home = lisaHome()): Promise<RoomDecorState> {
  return withRoomWrite(home, async () => {
    const state = defaultRoomDecorState();
    state.backdropSaved = true;
    await writeRoomDecor(state, home);
    return state;
  });
}
