/**
 * LISA Room Wardrobe Skin Catalog (docs/PLAN_ROOM_SKINS_AND_DESKTOP_2026-12-30.md).
 *
 * Single source of truth for Lisa's inaugural 7 outfits (1 canonical Soft Ink
 * default + 6 new designs adapted from the model-girl archetype archive).
 * All outfits preserve Lisa's canonical identity (chin-length teal bob, blue
 * eyes, Soft Ink 2D linework) without third-party trademarks or logos.
 */
import fs from "node:fs";

export const ROOM_SKIN_IDS = [
  "classic-hoodie",
  "winter-knit",
  "sunlit-academy",
  "moonlit-stargazer",
  "scholar-cloak",
  "celadon-atelier",
  "cyber-street",
] as const;

export type RoomSkinId = (typeof ROOM_SKIN_IDS)[number];

export const DEFAULT_ROOM_SKIN: RoomSkinId = "classic-hoodie";

export function isRoomSkinId(v: unknown): v is RoomSkinId {
  return typeof v === "string" && (ROOM_SKIN_IDS as readonly string[]).includes(v);
}

export interface RoomSkinPoseSpec {
  src: string;
  aspect: number;
  width: number;
  contact: [number, number];
  feet?: [number, number];
}

export interface RoomSkinManifestEntry {
  preview?: string;
  poses?: Record<string, RoomSkinPoseSpec>;
}

interface RoomSkinManifestFile {
  version: string;
  skins: Record<string, RoomSkinManifestEntry>;
}

export interface RoomSkinMetadata {
  id: RoomSkinId;
  name: { en: string; zh: string };
  tagline: { en: string; zh: string };
  inspiration: { en: string; zh: string };
  palette: [string, string, string];
  recommendedBackdrop: "room" | "room2";
  isDefault: boolean;
}

export interface RoomSkinCatalogEntry extends RoomSkinMetadata {
  preview: string;
  poses: Record<string, RoomSkinPoseSpec>;
  available: boolean;
}

export const ROOM_SKIN_METADATA: readonly RoomSkinMetadata[] = [
  {
    id: "classic-hoodie",
    name: { en: "Studio Hoodie", zh: "经典帽衫" },
    tagline: { en: "Everyday Soft Ink navy hoodie", zh: "日常 Soft Ink 海军蓝连帽衫" },
    inspiration: {
      en: "Lisa's signature studio outfit with full animated motion clips and night pajamas.",
      zh: "Lisa 经典居家造型，完整保留动态呼吸、动作循环与夜间睡衣。",
    },
    palette: ["#253356", "#4cc3d9", "#e8edf6"],
    recommendedBackdrop: "room",
    isDefault: true,
  },
  {
    id: "winter-knit",
    name: { en: "Winter Knit", zh: "冬日针织" },
    tagline: { en: "Cream cable-knit & navy plaid", zh: "奶白麻花毛衣与藏青格纹裙" },
    inspiration: {
      en: "Cozy winter sweater silhouette inspired by warm cable-knit & snowy-owl loungewear archetypes.",
      zh: "源自冬装针织毛衣与雪鸮居家原型：奶白高领麻花毛衣、藏青格纹裙与堆堆袜套。",
    },
    palette: ["#f4eee1", "#2c3d63", "#58b6c6"],
    recommendedBackdrop: "room2",
    isDefault: false,
  },
  {
    id: "sunlit-academy",
    name: { en: "Sunlit Academy", zh: "暖阳学院" },
    tagline: { en: "Cream & amber Victorian scholar dress", zh: "米白焦糖琥珀学院层叠长裙" },
    inspiration: {
      en: "Bookish Victorian academy layers in warm amber, espresso and cream with a floral brooch.",
      zh: "源自暖阳书卷学院长裙原型：米白灯笼袖衬衫、黑色收腰束带与焦糖琥珀层叠裙摆。",
    },
    palette: ["#f6efe4", "#d07a37", "#2c2426"],
    recommendedBackdrop: "room",
    isDefault: false,
  },
  {
    id: "moonlit-stargazer",
    name: { en: "Moonlit Stargazer", zh: "星月守夜" },
    tagline: { en: "Starry midnight capelet & ivory pleats", zh: "午夜星轨披肩与象牙白褶裙" },
    inspiration: {
      en: "Quiet celestial evening wear pairing a gold-constellation midnight capelet with ivory pleats.",
      zh: "源自星月守夜披风与银链礼裙原型：午夜蓝鎏金星月小披肩与非对称叠裙。",
    },
    palette: ["#1b2546", "#e4c986", "#f2f3f8"],
    recommendedBackdrop: "room",
    isDefault: false,
  },
  {
    id: "scholar-cloak",
    name: { en: "Archivist Cloak", zh: "秘境学者" },
    tagline: { en: "Deep teal scholar coat & compass belt", zh: "墨青金边学者长外套与罗盘腰带" },
    inspiration: {
      en: "Field-researcher long emerald-teal coat trimmed in gold with a leather compass belt.",
      zh: "源自联网学者大衣原型：深青墨绿滚金边长外套、米白百褶裙与焦糖皮质罗盘腰带。",
    },
    palette: ["#1c555e", "#d4b06a", "#6e462d"],
    recommendedBackdrop: "room",
    isDefault: false,
  },
  {
    id: "celadon-atelier",
    name: { en: "Porcelain Atelier", zh: "青花茶寮" },
    tagline: { en: "Neo-Chinese ivory & indigo drape", zh: "月白青花立领裙与靛蓝金边披袖" },
    inspiration: {
      en: "Modern neo-Chinese tea-room silhouette in porcelain ivory, indigo drape and silk tassels.",
      zh: "源自青花国风雅韵原型：月白立领盘扣长裙、靛蓝金边宽袖披肩与青白丝穗腰饰。",
    },
    palette: ["#f3f5fa", "#2b3f7c", "#74a8c9"],
    recommendedBackdrop: "room2",
    isDefault: false,
  },
  {
    id: "cyber-street",
    name: { en: "Neon Techwear", zh: "都市机能" },
    tagline: { en: "Cropped charcoal jacket & cyan accents", zh: "炭黑亮青撞色短款机能夹克" },
    inspiration: {
      en: "Energetic urban sprint wear combining a cropped utility jacket, pleated skirt and asymmetric socks.",
      zh: "源自赛博机能外套原型：炭黑亮青暖琥珀短款机能夹克、多袋百褶裙与不对称长袜。",
    },
    palette: ["#20252f", "#38d6e8", "#f09436"],
    recommendedBackdrop: "room",
    isDefault: false,
  },
];

const MANIFEST_URL = new URL(
  "../web/assets/visuals/soft-ink-skins-v1/manifest.json",
  import.meta.url,
);

export function loadRoomSkinManifest(): RoomSkinManifestFile {
  try {
    const raw = JSON.parse(fs.readFileSync(MANIFEST_URL, "utf8")) as Partial<RoomSkinManifestFile>;
    return {
      version: typeof raw.version === "string" ? raw.version : "soft-ink-skins-v1",
      skins: raw.skins && typeof raw.skins === "object" ? raw.skins : {},
    };
  } catch {
    return { version: "soft-ink-skins-v1", skins: {} };
  }
}

export function getRoomSkinCatalog(): RoomSkinCatalogEntry[] {
  const manifest = loadRoomSkinManifest();
  return ROOM_SKIN_METADATA.map((meta) => {
    if (meta.isDefault) {
      return {
        ...meta,
        preview: "/assets/visuals/soft-ink-motion-v1/blink-static.webp",
        poses: {},
        available: true,
      };
    }
    const entry = manifest.skins[meta.id];
    const poses = entry?.poses && typeof entry.poses === "object" ? entry.poses : {};
    const available = Boolean(poses.stand && poses.work);
    return {
      ...meta,
      preview:
        entry?.preview ||
        poses.stand?.src ||
        "/assets/visuals/soft-ink-motion-v1/blink-static.webp",
      poses,
      available,
    };
  });
}
