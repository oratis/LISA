import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { homeScope } from "../../paths.js";
import { setRoomTheme } from "../../room/store.js";
import { handleRoomRoutes } from "./room-routes.js";

describe("handleRoomRoutes", () => {
  test("serves /room HTML, /api/room/decor, wardrobe skins API, and music Range streaming", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lisa-room-routes-"));
    const musicDir = path.join(tmp, "bundled-music");
    await fs.mkdir(musicDir, { recursive: true });
    await fs.writeFile(path.join(musicDir, "01-lofi-rain.mp3"), Buffer.from("0123456789ABCDEF"));
    await fs.writeFile(
      path.join(musicDir, "manifest.json"),
      JSON.stringify([
        {
          id: "lofi-rain",
          title: "Lo-fi Rain",
          mood: "light",
          file: "01-lofi-rain.mp3",
          license: "CC0",
        },
      ]),
    );
    await setRoomTheme("rainy-window", tmp);

    const server = http.createServer((req, res) => {
      void homeScope.run(tmp, () =>
        handleRoomRoutes(req, res, req.url ?? "/", { musicDir, home: tmp }).then((handled) => {
          if (!handled) {
            res.writeHead(404);
            res.end();
          }
        }),
      );
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr !== "string");
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const roomRes = await fetch(`${base}/room`);
      assert.equal(roomRes.status, 200);
      assert.match(roomRes.headers.get("content-type") ?? "", /text\/html/);
      assert.ok((await roomRes.text()).includes("Lisa · room"));

      const wallpaperRoomRes = await fetch(`${base}/room?mode=wallpaper&fit=balanced`);
      assert.equal(wallpaperRoomRes.status, 200);

      const decorRes = await fetch(`${base}/api/room/decor`);
      assert.equal(decorRes.status, 200);
      const decor = (await decorRes.json()) as {
        theme: string;
        backdrop: string;
        skin: string;
        items: unknown[];
      };
      assert.equal(decor.theme, "rainy-window");
      assert.equal(decor.backdrop, "room");
      assert.equal(decor.skin, "classic-hoodie");
      assert.deepEqual(decor.items, []);

      // Wardrobe skins catalog + POST persistence
      const skinsRes = await fetch(`${base}/api/room/skins`);
      assert.equal(skinsRes.status, 200);
      const skinsBody = (await skinsRes.json()) as {
        activeSkin: string;
        backdropSaved: boolean;
        updatedAt: string;
        backdrop: string;
        skins: Array<{ id: string }>;
      };
      assert.equal(skinsBody.activeSkin, "classic-hoodie");
      assert.equal(skinsBody.backdropSaved, false);
      assert.ok(Number.isFinite(Date.parse(skinsBody.updatedAt)));
      assert.ok(skinsBody.skins.some((s) => s.id === "winter-knit"));

      const setSkinRes = await fetch(`${base}/api/room/skin`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ skin: "sunlit-academy" }),
      });
      assert.equal(setSkinRes.status, 200);
      const setSkinBody = (await setSkinRes.json()) as { ok: boolean; skin: string };
      assert.equal(setSkinBody.ok, true);
      assert.equal(setSkinBody.skin, "sunlit-academy");

      const wrongMediaType = await fetch(`${base}/api/room/skin`, {
        method: "POST",
        body: JSON.stringify({ skin: "winter-knit" }),
      });
      assert.equal(wrongMediaType.status, 415);
      const tooLarge = await fetch(`${base}/api/room/backdrop`, {
        method: "POST",
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify({ backdrop: "room2", padding: "x".repeat(4096) }),
      });
      assert.equal(tooLarge.status, 413);
      assert.equal(
        ((await (await fetch(`${base}/api/room/skins`)).json()) as { backdropSaved: boolean })
          .backdropSaved,
        false,
      );

      const badSkinRes = await fetch(`${base}/api/room/skin`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ skin: "unknown-skin" }),
      });
      assert.equal(badSkinRes.status, 400);

      const setBackdropRes = await fetch(`${base}/api/room/backdrop`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ backdrop: "room2" }),
      });
      assert.equal(setBackdropRes.status, 200);
      const setBackdropBody = (await setBackdropRes.json()) as { ok: boolean; backdrop: string };
      assert.equal(setBackdropBody.backdrop, "room2");
      const savedSkins = (await (await fetch(`${base}/api/room/skins`)).json()) as typeof skinsBody;
      assert.equal(savedSkins.backdropSaved, true);
      assert.equal(savedSkins.backdrop, "room2");

      const badBackdropRes = await fetch(`${base}/api/room/backdrop`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ backdrop: "moon" }),
      });
      assert.equal(badBackdropRes.status, 400);

      const updatedDecor = (await (await fetch(`${base}/api/room/decor`)).json()) as {
        skin: string;
        backdrop: string;
      };
      assert.equal(updatedDecor.skin, "sunlit-academy");
      assert.equal(updatedDecor.backdrop, "room2");

      const listRes = await fetch(`${base}/api/room/music`);
      assert.equal(listRes.status, 200);
      const tracks = (await listRes.json()) as Array<{ id: string }>;
      assert.equal(tracks.length, 1);

      const rangeRes = await fetch(
        `${base}/api/room/music/file/${encodeURIComponent(tracks[0]!.id)}`,
        {
          headers: { range: "bytes=2-5" },
        },
      );
      assert.equal(rangeRes.status, 206);
      assert.equal(await rangeRes.text(), "2345");

      const badRange = await fetch(
        `${base}/api/room/music/file/${encodeURIComponent(tracks[0]!.id)}`,
        {
          headers: { range: "bytes=999-1000" },
        },
      );
      assert.equal(badRange.status, 416);

      const missing = await fetch(`${base}/api/room/music/file/no-such-id`);
      assert.equal(missing.status, 404);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
