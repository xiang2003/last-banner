import type { SynergyId } from "./army";

/** One row per line, one character per pixel; `.` is transparent. */
export interface PixelArt {
  rows: readonly string[];
  palette: Readonly<Record<string, number>>;
}

const OUTLINE = 0x140d08;

/** A flame: the demon legion's banner, and the burning status next to the hero's HP. */
export const FLAME_ICON: PixelArt = {
  rows: [
    ".....k.....",
    "....kok....",
    "...koook...",
    "..kooyook..",
    ".kooyyyook.",
    ".koyyyyyok.",
    "koyyywyyyok",
    "koyywwwyyok",
    "koyywwwyyok",
    ".koyywyyok.",
    "..koooook..",
    "...kkkkk...",
  ],
  palette: { k: OUTLINE, o: 0xd83a1a, y: 0xffa030, w: 0xffe680 },
};

/**
 * Synergy icons, 11 pixels wide, drawn crisp at an integer scale in the HUD and on recruit cards.
 * Factions use their banner colour; classes say what the soldier does.
 */
export const SYNERGY_ICONS: Record<SynergyId, PixelArt> = {
  // A blue shield with a gold cross.
  kingdom: {
    rows: [
      ".kkkkkkkkk.",
      "kbbbbybbbbk",
      "kbbbbybbbbk",
      "kbbbbybbbbk",
      "kyyyyyyyyyk",
      "kbbbbybbbbk",
      "kbbbbybbbbk",
      ".kbbbybbbk.",
      ".kbbbybbbk.",
      "..kbbybbk..",
      "...kbybk...",
      "....kkk....",
    ],
    palette: { k: OUTLINE, b: 0x3f74d0, y: 0xf2c84a },
  },
  // A green double-bladed war axe.
  horde: {
    rows: [
      ".kk.....kk.",
      "kggk.k.kggk",
      "kgggkwkgggk",
      "kggggwggggk",
      "kgggkwkgggk",
      "kggk.w.kggk",
      ".kk..w..kk.",
      ".....w.....",
      "....kwk....",
      "....kwk....",
      ".....k.....",
    ],
    palette: { k: OUTLINE, g: 0x86c84e, w: 0x9a6a36 },
  },
  // An orange forge hammer.
  dwarf: {
    rows: [
      "kkkkkkkkkkk",
      "khhhhhhhhhk",
      "koooooooook",
      "koooooooook",
      "kkkkkwkkkkk",
      "....kwk....",
      "....kwk....",
      "....kwk....",
      "....kwk....",
      "....kok....",
      "....kkk....",
    ],
    palette: { k: OUTLINE, h: 0xffcf86, o: 0xd8862e, w: 0x9a6a36 },
  },
  // A hellfire flame with a white-hot core.
  demon: FLAME_ICON,
  // A green venom drop with a pale glint.
  lizard: {
    rows: [
      ".....k.....",
      "....kgk....",
      "....kgk....",
      "...kgggk...",
      "..kgggggk..",
      ".kgwggggdk.",
      ".kgwggggdk.",
      "kggwgggggdk",
      "kgggggggddk",
      ".kgggggddk.",
      "..kkdddkk..",
      "....kkk....",
    ],
    palette: { k: OUTLINE, g: 0x6ac83a, w: 0xd8ffb0, d: 0x3a8a24 },
  },
  // A golden halo over a white wing.
  heaven: {
    rows: [
      "..kkkkkkk..",
      ".kyyyyyyyk.",
      "kyk.....kyk",
      ".kyyyyyyyk.",
      "..kkkkkkk..",
      "...........",
      "....kwk....",
      "...kwwwk...",
      "..kwwwwwk..",
      ".kwwwgwwwk.",
      "kwwwgggwwwk",
      ".kkkkkkkkk.",
    ],
    palette: { k: OUTLINE, y: 0xffd040, w: 0xfff8e8, g: 0xd8c8a0 },
  },
  // A teal leaf with a pale vein.
  sylvan: {
    rows: [
      ".....k.....",
      "....kgk....",
      "...kglgk...",
      "..kgglggk..",
      ".kggglgggk.",
      ".kggglgggk.",
      ".kggglgggk.",
      "..kgglggk..",
      "...kglgk...",
      "....klk....",
      ".....l.....",
      ".....l.....",
    ],
    palette: { k: OUTLINE, g: 0x3fbf96, l: 0xbfffe0 },
  },
  // A steel helm with a dark visor and nose guard.
  guardian: {
    rows: [
      "....kkk....",
      "..kkssskk..",
      ".ksssssssk.",
      "ksssssssssk",
      "ksssssssssk",
      "kdddddddddk",
      "ksssskssssk",
      "ksssskssssk",
      ".ksssksssk.",
      "..kkkkkkk..",
    ],
    palette: { k: OUTLINE, s: 0xc4cad4, d: 0x2a2e36 },
  },
  // A target: the marksman's mark.
  marksman: {
    rows: [
      "...kkkkk...",
      ".kkwwwwwkk.",
      ".kwrrrrrwk.",
      "kwrwwwwwrwk",
      "kwrwrrrwrwk",
      "kwrwryrwrwk",
      "kwrwrrrwrwk",
      "kwrwwwwwrwk",
      ".kwrrrrrwk.",
      ".kkwwwwwkk.",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, w: 0xf0e8d8, r: 0xe07040, y: 0xffe060 },
  },
  // A violet four-pointed spark.
  caster: {
    rows: [
      ".....k.....",
      "....kpk....",
      "....kpk....",
      "...kpppk...",
      ".kkpppppkk.",
      "kppppwppppk",
      ".kkpppppkk.",
      "...kpppk...",
      "....kpk....",
      "....kpk....",
      ".....k.....",
    ],
    palette: { k: OUTLINE, p: 0xb07aff, w: 0xffffff },
  },
  // Two crossed blades with gold guards.
  brawler: {
    rows: [
      "s.........s",
      ".s.......s.",
      "..s.....s..",
      "...s...s...",
      "....s.s....",
      ".....s.....",
      "....s.s....",
      ".hhs...shh.",
      "..h.....h..",
      ".w.......w.",
      "w.........w",
    ],
    palette: { s: 0xe8e8f0, h: 0xd4a030, w: 0x9a6a36 },
  },
  // A gold cross of healing light.
  mystic: {
    rows: [
      "...kkkkk...",
      "...kyyyk...",
      "...kyyyk...",
      "kkkkyyykkkk",
      "kyyyywyyyyk",
      "kyyywwwyyyk",
      "kyyyywyyyyk",
      "kkkkyyykkkk",
      "...kyyyk...",
      "...kyyyk...",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, y: 0xffd65a, w: 0xfff6c8 },
  },
};

export type HudIconId = "skull" | "crown" | "heart" | "wall" | "spread";

/** The HUD's own signs, for what used to be written out: kills, the boss to come, HP, the formations. */
export const HUD_ICONS: Record<HudIconId, PixelArt> = {
  skull: {
    rows: [
      "..kkkkkkk..",
      ".kwwwwwwwk.",
      "kwwwwwwwwwk",
      "kwkkwwwkkwk",
      "kwkkwwwkkwk",
      "kwwwwkwwwwk",
      ".kwwkkkwwk.",
      "..kwwwwwk..",
      "..kwkwkwk..",
      "..kwkwkwk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, w: 0xe8e2cf },
  },
  crown: {
    rows: [
      "k....k....k",
      "kk..kyk..kk",
      "kyk.kyk.kyk",
      "kyykyyykyyk",
      "kyyyyyyyyyk",
      "kyryyryyryk",
      "kyyyyyyyyyk",
      "koooooooook",
      "kkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, y: 0xf2c84a, r: 0xd83a3a, o: 0xa8741e },
  },
  heart: {
    rows: [
      ".kkk...kkk.",
      "krrrk.krrrk",
      "krwrrkrrrrk",
      "krwrrrrrrrk",
      "krrrrrrrrrk",
      ".krrrrrrrk.",
      "..krrrrrk..",
      "...krrrk...",
      "....krk....",
      ".....k.....",
    ],
    palette: { k: OUTLINE, r: 0xe8453c, w: 0xffc0b0 },
  },
  wall: {
    rows: [
      "kkkkkkkkkkkkk",
      "kbbbkbbbkbbbk",
      "kbybkbybkbybk",
      "kyyykyyykyyyk",
      "kbybkbybkbybk",
      "kbybkbybkbybk",
      "kbbbkbbbkbbbk",
      ".kbk.kbk.kbk.",
      "..k...k...k..",
    ],
    palette: { k: OUTLINE, b: 0x4f7fd0, y: 0xf2c84a },
  },
  spread: {
    rows: [
      "......k......",
      ".....kyk.....",
      "....kyyyk....",
      "....kkkkk....",
      "..kk.....kk..",
      ".kyk.....kyk.",
      "kyyk..k..kyyk",
      ".kyk.....kyk.",
      "..kk.....kk..",
      "....kkkkk....",
      "....kyyyk....",
      ".....kyk.....",
      "......k......",
    ],
    palette: { k: OUTLINE, y: 0xf2c84a },
  },
};
