import { GEAR, GEAR_IDS, GEAR_SLOTS, type GearId, type GearSlot } from "./gear";
import type { PixelArt } from "./icons";

const OUTLINE = 0x140d08;
const TRIM = 0xe0ac3c;

/** The three kinds of equipment, each with a field of 5 by 5 (#) for a piece's own sign. */
const SHAPES: Readonly<Record<GearSlot, readonly string[]>> = {
  banner: [
    "kkkkkkkkkkkkk",
    "kyyyyyyyyyyyk",
    "kkkkkkkkkkkkk",
    ".kccccccccck.",
    ".kcc#####cck.",
    ".kcc#####cck.",
    ".kcc#####cck.",
    ".kcc#####cck.",
    ".kcc#####cck.",
    ".kccccccccck.",
    ".kddddkddddk.",
    ".kddkk.kkddk.",
    ".kkk.....kkk.",
  ],
  armor: [
    ".kkkk...kkkk.",
    "kyyyk...kyyyk",
    "kcccckkkcccck",
    "kkccccccccckk",
    ".kcc#####cck.",
    ".kcc#####cck.",
    ".kcc#####cck.",
    ".kcc#####cck.",
    ".kcc#####cck.",
    ".kyyyyyyyyyk.",
    "..kdddddddk..",
    "..kdddddddk..",
    "...kkkkkkk...",
  ],
  charm: [
    "....kkkkk....",
    "..kkyyyyykk..",
    ".kyycccccyyk.",
    ".kycccccccyk.",
    "kycc#####ccyk",
    "kycc#####ccyk",
    "kycc#####ccyk",
    "kycc#####ccyk",
    "kycc#####ccyk",
    ".kycccccccyk.",
    ".kyydddddyyk.",
    "..kkyyyyykk..",
    "....kkkkk....",
  ],
};

/** A piece's sign (w), and its colours: the cloth or plate (c), its shaded part (d) and the sign (w). */
const SIGNS: Readonly<Record<GearId, { sign: readonly string[]; c: number; d: number; w: number }>> = {
  // Up again.
  unyielding: { sign: ["..w..", ".www.", "wwwww", "..w..", "..w.."], c: 0x9a2a3c, d: 0x641a28, w: 0xffe6b0 },
  // Many become one.
  gather: { sign: ["w.w.w", "w.w.w", ".www.", "..w..", "..w.."], c: 0x2a4e9e, d: 0x1a3068, w: 0xa8dcff },
  // Forward.
  charge: { sign: ["w.w..", ".w.w.", "..w.w", ".w.w.", "w.w.."], c: 0xc8641e, d: 0x8a3e10, w: 0xfff0b0 },
  // The fallen.
  martyr: { sign: [".www.", "w.w.w", "wwwww", ".www.", ".w.w."], c: 0x3e3648, d: 0x262030, w: 0xff7a5a },
  // A shield.
  bulwark: { sign: ["wwwww", "ww.ww", "w...w", "ww.ww", ".www."], c: 0x8e98ac, d: 0x5e677a, w: 0x23407e },
  // Wind.
  gale: { sign: [".wwww", ".....", "wwww.", ".....", ".wwww"], c: 0x3a8e6c, d: 0x225a4a, w: 0xd8ffec },
  // In every direction.
  recoil: { sign: ["w.w.w", ".www.", "wwwww", ".www.", "w.w.w"], c: 0xa8702a, d: 0x6e4616, w: 0xfff2c8 },
  // Fire.
  phoenix: { sign: ["..w..", ".ww..", ".www.", "wwwww", ".www."], c: 0x9a2416, d: 0x62140c, w: 0xffc648 },
  // A gem.
  wisdom: { sign: ["..w..", ".www.", "wwwww", ".www.", "..w.."], c: 0x2a7c9c, d: 0x1a4e66, w: 0xc8fff4 },
  // A chest.
  fortune: { sign: [".www.", "wwwww", "w...w", "ww.ww", "wwwww"], c: 0x8c701a, d: 0x5c480e, w: 0xfff2a8 },
  // In the sights.
  hunter: { sign: ["..w..", "..w..", "ww.ww", "..w..", "..w.."], c: 0x722a6e, d: 0x481a46, w: 0xffb8c0 },
  // One after the other.
  echo: { sign: ["www..", "w.w..", "wwwww", "..w.w", "..www"], c: 0x4c3c9e, d: 0x2e2466, w: 0xdccfff },
};

function draw(slot: GearSlot, { sign, ...colours }: (typeof SIGNS)[GearId]): PixelArt {
  let line = 0;
  const rows = SHAPES[slot].map((row) =>
    row.includes("#") ? row.replace("#####", sign[line++].replaceAll(".", "c")) : row,
  );
  return { rows, palette: { k: OUTLINE, y: TRIM, ...colours } };
}

export const GEAR_ICONS = Object.fromEntries(
  GEAR_IDS.map((id) => [id, draw(GEAR[id].slot, SIGNS[id])]),
) as Readonly<Record<GearId, PixelArt>>;

const BLANK = { sign: [".....", ".....", ".....", ".....", "....."], c: 0x3a3344, d: 0x2a2432, w: 0 };

function blank(slot: GearSlot): PixelArt {
  const { rows, palette } = draw(slot, BLANK);
  return { rows, palette: { ...palette, y: 0x554a5e } };
}

/** The place of a slot nothing is worn in. */
export const SLOT_ICONS = Object.fromEntries(GEAR_SLOTS.map((slot) => [slot, blank(slot)])) as Readonly<
  Record<GearSlot, PixelArt>
>;

/** What the craftsman works with. */
export const MATERIAL_ICONS = {
  /** 天鐵: a bar of sky-blue iron. */
  iron: {
    rows: [
      "...........",
      "..kkkkkkk..",
      ".kwwwwwwlk.",
      "kwwwwwwwllk",
      "kkkkkkkkkkk",
      "klllllllssk",
      "klllllllssk",
      "kddddddddsk",
      "kkkkkkkkkkk",
      "...........",
      "...........",
    ],
    palette: { k: OUTLINE, w: 0xe6f0ff, l: 0x92b0e0, s: 0x6a86b8, d: 0x4c6496 },
  },
  /** 塔心: the glowing heart of a floor. */
  core: {
    rows: [
      ".....k.....",
      "....kwk....",
      "...kwvvk...",
      "..kwvvvdk..",
      ".kwvvpvvdk.",
      "kwvvpppvvdk",
      ".kvvvpvvdk.",
      "..kvvvvdk..",
      "...kvvdk...",
      "....kdk....",
      ".....k.....",
    ],
    palette: { k: OUTLINE, w: 0xffdcff, v: 0xb850ee, d: 0x6e22ac, p: 0xffe684 },
  },
  /** 工匠: his hammer. */
  hammer: {
    rows: [
      ".kkkkkkkkk.",
      "kwwllllllsk",
      "kwlllllllsk",
      "kdddddddddk",
      ".kkkkbkkkk.",
      "....kbk....",
      "....kbk....",
      "....kbk....",
      "....kbk....",
      "....kyk....",
      "....kkk....",
    ],
    palette: { k: OUTLINE, w: 0xf0f4fa, l: 0xa8b2c2, s: 0x7c8698, d: 0x5c6474, b: 0x9a6430, y: TRIM },
  },
} satisfies Record<string, PixelArt>;
