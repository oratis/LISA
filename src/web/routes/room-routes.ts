/**
 * Cohesive HTTP route module for Lisa's Room (`/room`, `/api/room/decor`,
 * `/api/room/skins`, `POST /api/room/skin`, `POST /api/room/backdrop`,
 * `/api/room/music`, `/api/room/music/file/:id`).
 *
 * Extracted from `src/web/server.ts` so Room HTML, sovereign room decor,
 * wardrobe skin selection, and gramophone Range streaming stay self-contained
 * without bloating the main request dispatcher.
 */
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import type http from "node:http";
import { lisaHome } from "../../paths.js";
import { getRoomSkinCatalog, isRoomSkinId } from "../../room/skins.js";
import { isRoomBackdrop, readRoomDecor, setRoomBackdrop, setRoomSkin } from "../../room/store.js";
import { ROOM_HTML } from "../room.js";
import { listRoomMusic, toPublicTrack } from "../room-music.js";

const MAX_ROOM_POST_BYTES = 4096;

export interface RoomRouteOptions {
  musicDir: string;
  home?: string;
}

async function readJsonPayload(req: http.IncomingMessage): Promise<Record<string, unknown> | null> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer);
    total += buf.length;
    if (total > MAX_ROOM_POST_BYTES) return null;
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function handleRoomRoutes(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  url: string,
  opts: RoomRouteOptions,
): Promise<boolean> {
  const pathname = url.split("?")[0] ?? url;
  const home = opts.home ?? lisaHome();

  if (req.method === "POST") {
    if (pathname === "/api/room/skin") {
      const body = await readJsonPayload(req);
      if (!body || !isRoomSkinId(body.skin)) {
        res.writeHead(400, { "content-type": "application/json", "cache-control": "no-store" });
        res.end(JSON.stringify({ error: "invalid_skin" }));
        return true;
      }
      const state = await setRoomSkin(body.skin, home);
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(
        JSON.stringify({
          ok: true,
          skin: state.skin,
          backdrop: state.backdrop,
          updatedAt: state.updatedAt,
        }),
      );
      return true;
    }

    if (pathname === "/api/room/backdrop") {
      const body = await readJsonPayload(req);
      if (!body || !isRoomBackdrop(body.backdrop)) {
        res.writeHead(400, { "content-type": "application/json", "cache-control": "no-store" });
        res.end(JSON.stringify({ error: "invalid_backdrop" }));
        return true;
      }
      const state = await setRoomBackdrop(body.backdrop, home);
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(
        JSON.stringify({
          ok: true,
          backdrop: state.backdrop,
          skin: state.skin,
          updatedAt: state.updatedAt,
        }),
      );
      return true;
    }

    return false;
  }

  if (req.method !== "GET") return false;

  if (pathname === "/room") {
    res.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    });
    res.end(ROOM_HTML);
    return true;
  }

  if (pathname === "/api/room/decor") {
    const state = await readRoomDecor(home);
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(state));
    return true;
  }

  if (pathname === "/api/room/skins") {
    const state = await readRoomDecor(home);
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(
      JSON.stringify({
        activeSkin: state.skin,
        backdrop: state.backdrop,
        skins: getRoomSkinCatalog(),
      }),
    );
    return true;
  }

  if (pathname === "/api/room/music") {
    const tracks = (await listRoomMusic(opts.musicDir)).map(toPublicTrack);
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(tracks));
    return true;
  }

  if (pathname.startsWith("/api/room/music/file/")) {
    let id: string;
    try {
      id = decodeURIComponent(pathname.slice("/api/room/music/file/".length));
    } catch {
      res.writeHead(400, { "content-type": "text/plain" });
      res.end("invalid track id");
      return true;
    }
    const track = (await listRoomMusic(opts.musicDir)).find((t) => t.id === id);
    if (!track) {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("no such track");
      return true;
    }
    try {
      const total = (await fs.stat(track.filePath)).size;
      const base = {
        "content-type": "audio/mpeg",
        "accept-ranges": "bytes",
        "cache-control": "public, max-age=86400",
      };
      const range = req.headers.range;
      const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
      if (m) {
        let start = m[1] ? parseInt(m[1], 10) : 0;
        let end = m[2] ? parseInt(m[2], 10) : total - 1;
        if (!Number.isFinite(start) || start < 0) start = 0;
        if (!Number.isFinite(end) || end >= total) end = total - 1;
        if (start > end || start >= total) {
          res.writeHead(416, { "content-range": `bytes */${total}` });
          res.end();
          return true;
        }
        res.writeHead(206, {
          ...base,
          "content-range": `bytes ${start}-${end}/${total}`,
          "content-length": String(end - start + 1),
        });
        createReadStream(track.filePath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, { ...base, "content-length": String(total) });
        createReadStream(track.filePath).pipe(res);
      }
    } catch {
      res.writeHead(404);
      res.end();
    }
    return true;
  }

  return false;
}
