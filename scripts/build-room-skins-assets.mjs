#!/usr/bin/env node
/**
 * Build production WebP pose cutouts and wardrobe thumbnails for LISA Room skins.
 *
 * Input masters:
 *   docs/design/2026-12-30-room-skins-desktop/masters/<skinId>/standing-master.png (3x2 grid)
 *   docs/design/2026-12-30-room-skins-desktop/masters/<skinId>/seated-master.png   (2x2 grid)
 *
 * Output delivery:
 *   src/web/assets/visuals/soft-ink-skins-v1/<skinId>/{stand,blink,lookup,stretch,listen,window,sleep,read,work,tea,preview}.webp
 *   src/web/assets/visuals/soft-ink-skins-v1/manifest.json
 *
 * Keying: supports both native RGBA transparent masters and flat solid chroma-key
 * (magenta #FF00FF or green #00FF00) backgrounds with edge-connected flood fill,
 * interior key-hole cleanup, and 2px spill suppression for clean edges on dark rooms.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mastersRoot = path.join(root, "docs/design/2026-12-30-room-skins-desktop/masters");
const targetRoot = path.join(root, "src/web/assets/visuals/soft-ink-skins-v1");

const SKINS = [
  { id: "winter-knit", bg: [34, 44, 68] },
  { id: "sunlit-academy", bg: [54, 38, 32] },
  { id: "moonlit-stargazer", bg: [22, 30, 58] },
  { id: "scholar-cloak", bg: [20, 52, 58] },
  { id: "celadon-atelier", bg: [26, 40, 72] },
  { id: "cyber-street", bg: [24, 30, 42] },
];

const STANDING_CELLS = [
  { name: "stand", col: 0, row: 0, targetHeight: 38.5, contact: [50, 98] },
  { name: "blink", col: 1, row: 0, targetHeight: 38.5, contact: [50, 98] },
  { name: "lookup", col: 2, row: 0, targetHeight: 38.5, contact: [50, 98] },
  { name: "stretch", col: 0, row: 1, targetHeight: 41.5, contact: [50, 98] },
  { name: "listen", col: 1, row: 1, targetHeight: 38.5, contact: [50, 98] },
  { name: "window", col: 2, row: 1, targetHeight: 31.5, contact: [50, 98] },
];

const SEATED_CELLS = [
  { name: "sleep", col: 0, row: 0, targetHeight: 26.8, contact: [79, 82] },
  { name: "read", col: 1, row: 0, targetHeight: 34.2, contact: [69, 68], feet: [42, 96] },
  { name: "work", col: 0, row: 1, targetHeight: 35.0, contact: [76, 67], feet: [42, 96] },
  { name: "tea", col: 1, row: 1, targetHeight: 34.2, contact: [68, 69], feet: [42, 96] },
];

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** Detect background mode from the four corners of a cell. */
function detectKey(data, width, height) {
  const sampleCoords = [
    [2, 2],
    [width - 3, 2],
    [2, height - 3],
    [width - 3, height - 3],
    [Math.floor(width / 2), 2],
    [2, Math.floor(height / 2)],
  ];
  let transparentCorners = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const [x, y] of sampleCoords) {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 20) transparentCorners++;
    sumR += data[idx];
    sumG += data[idx + 1];
    sumB += data[idx + 2];
  }
  if (transparentCorners >= 4) {
    return { mode: "alpha" };
  }
  const r = Math.round(sumR / sampleCoords.length);
  const g = Math.round(sumG / sampleCoords.length);
  const b = Math.round(sumB / sampleCoords.length);
  const isMagenta = r > 170 && b > 170 && g < 110 && Math.min(r, b) - g > 80;
  const isGreen = g > 170 && r < 110 && b < 110 && g - Math.max(r, b) > 80;
  return { mode: isMagenta ? "magenta" : isGreen ? "green" : "flat", r, g, b };
}

/** Edge-connected chroma key + interior key hole cleanup + soft spill suppression. */
function keyCellRgba(buf, width, height) {
  const data = Buffer.from(buf);
  const key = detectKey(data, width, height);
  if (key.mode === "alpha") return data;

  const total = width * height;
  const removed = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    if (a < 15) return true;
    const dist = colorDist(r, g, b, key.r, key.g, key.b);
    if (key.mode === "magenta") {
      const magentaDom = Math.min(r, b) - g;
      return dist < 96 || (magentaDom > 58 && r > 140 && b > 140 && g < 145);
    }
    if (key.mode === "green") {
      const greenDom = g - Math.max(r, b);
      return dist < 96 || (greenDom > 58 && g > 140);
    }
    return dist < 42;
  };

  const enqueue = (x, y) => {
    const p = y * width + x;
    if (visited[p]) return;
    visited[p] = 1;
    if (isBgPixel(p * 4)) {
      removed[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) enqueue(x - 1, y);
    if (x + 1 < width) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y + 1 < height) enqueue(x, y + 1);
  }

  // Interior enclosed holes (between arms/legs) for chroma keys.
  if (key.mode === "magenta" || key.mode === "green") {
    for (let p = 0; p < total; p++) {
      if (removed[p]) continue;
      const idx = p * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (key.mode === "magenta") {
        const dom = Math.min(r, b) - g;
        if (dom > 64 && r > 145 && b > 145 && g < 135) {
          removed[p] = 1;
        }
      } else if (key.mode === "green") {
        const dom = g - Math.max(r, b);
        if (dom > 64 && g > 145 && r < 135 && b < 135) {
          removed[p] = 1;
        }
      }
    }
  }

  // Apply alpha=0 for removed pixels.
  for (let p = 0; p < total; p++) {
    if (removed[p]) {
      data[p * 4 + 3] = 0;
    }
  }

  // Keep only the largest foreground connected component(s) (> 0.15% of cell area)
  // to strip stray border/gutter speckles without dropping detached props or hair strands.
  const compVisited = new Uint8Array(total);
  const compQueue = new Int32Array(total);
  const minIsland = Math.max(36, Math.floor(total * 0.0004));
  for (let p = 0; p < total; p++) {
    if (compVisited[p] || data[p * 4 + 3] === 0) continue;
    let cHead = 0;
    let cTail = 0;
    compVisited[p] = 1;
    compQueue[cTail++] = p;
    while (cHead < cTail) {
      const cur = compQueue[cHead++];
      const cx = cur % width;
      const cy = (cur - cx) / width;
      const neighbors = [
        cx > 0 ? cur - 1 : -1,
        cx + 1 < width ? cur + 1 : -1,
        cy > 0 ? cur - width : -1,
        cy + 1 < height ? cur + width : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && !compVisited[n] && data[n * 4 + 3] > 0) {
          compVisited[n] = 1;
          compQueue[cTail++] = n;
        }
      }
    }
    if (cTail < minIsland) {
      for (let i = 0; i < cTail; i++) {
        const idx = compQueue[i];
        data[idx * 4 + 3] = 0;
        removed[idx] = 1;
      }
    }
  }

  // 3px edge spill suppression & soft alpha feathering against key color.
  // Eliminates JPEG chroma-subsampling purple/green fringe around ink contours.
  if (key.mode === "magenta" || key.mode === "green") {
    // Compute Manhattan-like distance (1, 2, or 3) from removed background.
    const distMap = new Uint8Array(total);
    for (let ring = 1; ring <= 3; ring++) {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const p = y * width + x;
          if (data[p * 4 + 3] === 0 || distMap[p] !== 0) continue;
          const touches =
            (x > 0 && (ring === 1 ? data[(p - 1) * 4 + 3] === 0 : distMap[p - 1] === ring - 1)) ||
            (x + 1 < width &&
              (ring === 1 ? data[(p + 1) * 4 + 3] === 0 : distMap[p + 1] === ring - 1)) ||
            (y > 0 &&
              (ring === 1 ? data[(p - width) * 4 + 3] === 0 : distMap[p - width] === ring - 1)) ||
            (y + 1 < height &&
              (ring === 1 ? data[(p + width) * 4 + 3] === 0 : distMap[p + width] === ring - 1));
          if (touches) distMap[p] = ring;
        }
      }
    }
    for (let p = 0; p < total; p++) {
      const ring = distMap[p];
      if (!ring) continue;
      const idx = p * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (key.mode === "magenta") {
        const spill = Math.min(r, b) - g;
        if (ring === 1 && spill > 18) {
          // Outer JPEG chroma-bleed pixel: fade smoothly and desaturate magenta completely.
          const keep = Math.max(0, 1 - (spill - 14) / 48);
          data[idx + 3] = Math.round(data[idx + 3] * keep);
          data[idx] = Math.max(0, r - spill);
          data[idx + 2] = Math.max(0, b - spill);
        } else if (spill > 6) {
          const factor = ring === 1 ? 1.0 : ring === 2 ? 0.92 : 0.6;
          const cut = Math.round(spill * factor);
          data[idx] = Math.max(0, r - cut);
          data[idx + 2] = Math.max(0, b - cut);
          if (ring === 2 && spill > 36) {
            const keep = Math.max(0.25, 1 - (spill - 32) / 70);
            data[idx + 3] = Math.round(data[idx + 3] * keep);
          }
        }
      } else if (key.mode === "green") {
        const spill = g - Math.max(r, b);
        if (ring === 1 && spill > 18) {
          const keep = Math.max(0, 1 - (spill - 14) / 48);
          data[idx + 3] = Math.round(data[idx + 3] * keep);
          data[idx + 1] = Math.max(0, g - spill);
        } else if (spill > 6) {
          const factor = ring === 1 ? 1.0 : ring === 2 ? 0.92 : 0.6;
          data[idx + 1] = Math.max(0, g - Math.round(spill * factor));
        }
      }
    }
  }

  return data;
}

/** Find tight non-transparent bounding box with small transparent padding. */
function findAlphaBbox(data, width, height, pad = 2) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const right = Math.min(width - 1, maxX + pad);
  const bottom = Math.min(height - 1, maxY + pad);
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

async function processSheet(masterPath, cols, rows, cells, outDir, skinId, maxDim) {
  const meta = await sharp(masterPath).metadata();
  const sheetW = meta.width;
  const sheetH = meta.height;
  const results = {};

  for (const cell of cells) {
    const left = Math.round((cell.col * sheetW) / cols);
    const top = Math.round((cell.row * sheetH) / rows);
    const right = Math.round(((cell.col + 1) * sheetW) / cols);
    const bottom = Math.round(((cell.row + 1) * sheetH) / rows);
    const cw = right - left;
    const ch = bottom - top;

    // Inset 1% on interior cell boundaries to avoid neighboring-cell edge artifacts.
    const insetX = Math.max(2, Math.round(cw * 0.01));
    const insetY = Math.max(2, Math.round(ch * 0.01));
    const raw = await sharp(masterPath)
      .extract({
        left: left + insetX,
        top: top + insetY,
        width: cw - insetX * 2,
        height: ch - insetY * 2,
      })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const keyed = keyCellRgba(raw.data, raw.info.width, raw.info.height);
    const bbox = findAlphaBbox(keyed, raw.info.width, raw.info.height, 3);
    if (!bbox) {
      throw new Error(`${skinId}/${cell.name}: extracted empty transparent cell`);
    }

    let pipeline = sharp(keyed, {
      raw: { width: raw.info.width, height: raw.info.height, channels: 4 },
    }).extract(bbox);

    if (bbox.width > maxDim || bbox.height > maxDim) {
      pipeline = pipeline.resize({
        width: maxDim,
        height: maxDim,
        fit: "inside",
        withoutEnlargement: true,
      });
    }

    const { data: webpBuf, info } = await pipeline
      .webp({ quality: 92, alphaQuality: 100, effort: 6 })
      .toBuffer({ resolveWithObject: true });

    const fileName = `${cell.name}.webp`;
    await fs.writeFile(path.join(outDir, fileName), webpBuf);

    const aspect = Number((info.width / info.height).toFixed(4));
    const roomWidth = Number((cell.targetHeight * aspect).toFixed(2));
    results[cell.name] = {
      src: `/assets/visuals/soft-ink-skins-v1/${skinId}/${fileName}`,
      aspect,
      width: roomWidth,
      contact: cell.contact,
      ...(cell.feet ? { feet: cell.feet } : {}),
    };
    console.log(
      `  ${skinId}/${fileName}: ${info.width}x${info.height} (aspect=${aspect}, width=${roomWidth}%) ${Math.round(webpBuf.length / 1024)} KiB`,
    );
  }
  return results;
}

async function buildPreview(standPath, outPath, bgRgb) {
  const meta = await sharp(standPath).metadata();
  const w = meta.width;
  const h = meta.height;
  // Crop an upper-body bust portrait centered around head + shoulders.
  const cropSide = Math.min(w, Math.round(h * 0.48));
  const left = Math.max(0, Math.round((w - cropSide) / 2));
  const top = 0;
  const bust = await sharp(standPath)
    .extract({
      left,
      top,
      width: Math.min(cropSide, w - left),
      height: Math.min(cropSide, h - top),
    })
    .resize(256, 256, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const [r, g, b] = bgRgb;
  const svgBg = Buffer.from(
    `<svg width="256" height="256" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="g" cx="50%" cy="35%" r="72%">
          <stop offset="0%" stop-color="rgb(${Math.min(255, r + 34)},${Math.min(255, g + 34)},${Math.min(255, b + 38)})"/>
          <stop offset="100%" stop-color="rgb(${r},${g},${b})"/>
        </radialGradient>
      </defs>
      <rect width="256" height="256" fill="url(#g)"/>
    </svg>`,
  );

  await sharp(svgBg)
    .composite([{ input: bust, top: 8, left: 0 }])
    .webp({ quality: 90, effort: 6 })
    .toFile(outPath);
}

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

await fs.mkdir(targetRoot, { recursive: true });
const manifest = { version: "soft-ink-skins-v1", skins: {} };

for (const skin of SKINS) {
  const standingMaster = path.join(mastersRoot, skin.id, "standing-master.png");
  const seatedMaster = path.join(mastersRoot, skin.id, "seated-master.png");
  const hasStanding = await exists(standingMaster);
  const hasSeated = await exists(seatedMaster);
  if (!hasStanding && !hasSeated) {
    console.log(`skip ${skin.id}: no master sheets found yet`);
    continue;
  }
  console.log(`building ${skin.id}...`);
  const outDir = path.join(targetRoot, skin.id);
  await fs.mkdir(outDir, { recursive: true });

  const poses = {};
  if (hasStanding) {
    Object.assign(
      poses,
      await processSheet(standingMaster, 3, 2, STANDING_CELLS, outDir, skin.id, 640),
    );
  }
  if (hasSeated) {
    Object.assign(
      poses,
      await processSheet(seatedMaster, 2, 2, SEATED_CELLS, outDir, skin.id, 560),
    );
  }

  let preview;
  const standFile = path.join(outDir, "stand.webp");
  if (await exists(standFile)) {
    const previewFile = path.join(outDir, "preview.webp");
    await buildPreview(standFile, previewFile, skin.bg);
    preview = `/assets/visuals/soft-ink-skins-v1/${skin.id}/preview.webp`;
  }

  manifest.skins[skin.id] = {
    ...(preview ? { preview } : {}),
    poses,
  };
}

await fs.writeFile(
  path.join(targetRoot, "manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(`wrote manifest with ${Object.keys(manifest.skins).length} skin(s)`);
