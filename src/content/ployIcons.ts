import type { PixelArt } from "./icons";
import { recoloured } from "./menuIcons";
import type { BagId, PloyId } from "./ploys";

const OUTLINE = 0x140d08;

/** The strategist's feather fan: 三十六計 as a whole. */
export const FAN_ICON: PixelArt = {
  rows: [
    "....kkkkk....",
    "..kkwwkwwkk..",
    ".kwwkwkwkwwk.",
    "kwwwkwkwkwwwk",
    "kkwwwkwkwwwkk",
    "kwkkwkwkwkkwk",
    ".kwwkgwgkwwk.",
    "..kkgkgkgkk..",
    "....kgrgk....",
    ".....kbk.....",
    ".....kbk.....",
    ".....kbk.....",
    "......k......",
  ],
  palette: { k: OUTLINE, w: 0xf4f2e8, g: 0xb0b8c8, b: 0x9a6a3a, r: 0xc8343c },
};

/** A sealed bag. */
export const BAG_ICON: PixelArt = {
  rows: [
    "...k...k...",
    "..kgk.kgk..",
    "...kgkgk...",
    "..krrrrrk..",
    "...kyyyk...",
    "..krrrrrk..",
    ".krrhrrrrk.",
    "krrhryrrrsk",
    "krrryyyrrsk",
    "krrrryrrssk",
    ".kkkkkkkkk.",
  ],
  palette: { k: OUTLINE, g: 0xf0c860, y: 0xffd98a, r: 0xb8343c, h: 0xe87070, s: 0x7a1c2c },
};

/** 三十六計: each stratagem's own picture, on the HUD and in the codex. */
export const PLOY_ICONS: Readonly<Record<PloyId, PixelArt>> = {
  // A war drum.
  feint: {
    rows: [
      "..y.......y..",
      "...b.....b...",
      "....b...b....",
      "..kkkkkkkkk..",
      ".kwwwwwwwwwk.",
      "kwwwwhhwwwwwk",
      "krkwwwwwwwkrk",
      "kryrkkkkkryrk",
      "krrrryryrrrrk",
      "kryrrrrrrryrk",
      ".krryrryrrrk.",
      "..kkkkkkkkk..",
    ],
    palette: { k: OUTLINE, y: 0xf0c860, b: 0x9a6a3a, w: 0xf0e0b8, h: 0xfffbe8, r: 0xb8343c },
  },
  // A chest with teeth.
  knife: {
    rows: [
      "..kkkkkkkkk..",
      ".kbbbbhbbbbk.",
      "kbbkbbybbkbbk",
      "kbkekbybkekbk",
      "kbbkbbybbkbbk",
      "kkkkkkkkkkkkk",
      "kwkwkwkwkwkwk",
      "krrrrrrrrrrrk",
      "kwkwkwkwkwkwk",
      "kkkkkkkkkkkkk",
      "kbbbbkykbbbbk",
      "kddddkkkddddk",
      "kkkkkkkkkkkkk",
    ],
    palette: {
      k: OUTLINE,
      y: 0xf0c860,
      b: 0x9a6234,
      h: 0xffe6a0,
      d: 0x6a3f20,
      e: 0xff5a48,
      w: 0xf4f2e8,
      r: 0x8c1f2c,
    },
  },
  // A golden cicada.
  cicada: {
    rows: [
      "...k.....k...",
      "....k.k.k....",
      "...kkkkkkk...",
      "..krkyyykrk..",
      "..kkyyhyykk..",
      ".kwkyyhyykwk.",
      ".kwwkyhykwwk.",
      "kwwgkyyykgwwk",
      "kwgwkdddkwgwk",
      "kgwwkyyykwwgk",
      ".kkwkdddkwkk.",
      "...kkyyykk...",
      ".....kkk.....",
    ],
    palette: { k: OUTLINE, y: 0xf0b83c, h: 0xfff0b0, d: 0xb87820, w: 0xe8f4ff, g: 0x9cc0dc, r: 0xd83c3c },
  },
  // A gate, shut.
  gate: {
    rows: [
      "..kkkkkkkkk..",
      ".ksssssssssk.",
      "kssbbbkbbbssk",
      "ksbbybkbybbsk",
      "ksbbbbkbbbbsk",
      "ksbbybkbybbsk",
      "ksbbbbkbbbbsk",
      "ksbbbykybbbsk",
      "ksbbbbkbbbbsk",
      "ksbbybkbybbsk",
      "ksbbbbkbbbbsk",
      "ksbbybkbybbsk",
      "kkkkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, s: 0x9aa4b4, b: 0x8c2f34, y: 0xf0c860 },
  },
  // A gate, open, and somebody above it.
  fort: {
    rows: [
      "......k......",
      "...kkkrkkk...",
      ".kkrrrrrrrkk.",
      "..kkkkkkkkk..",
      "...kw.p.wk...",
      "...kwpppwk...",
      "kkkkwpppwkkkk",
      "kskskskskskgk",
      "ksssssssssssk",
      "ksssskkkssssk",
      "kssskoookssgk",
      "ksgskoookssss",
      "kkkkkoookkkkk",
    ],
    palette: { k: OUTLINE, r: 0x3e6a84, w: 0x8c4a30, p: 0x9a86d8, s: 0xb0a48e, g: 0x877a66, o: 0xffd98a },
  },
  // A chain on fire.
  // A chest on a hook.
  lure: {
    rows: [
      "......kkk....",
      ".....kg.gk...",
      ".....kk.gk...",
      "......kggk...",
      "......kgk....",
      ".kkkkkkgkkkk.",
      "kwwwwwwgwwwwk",
      "kwbbbbbgbbbwk",
      "kkkkkkyyykkkk",
      "kbbbbkyyykbbk",
      "kbbbbbkkkbbbk",
      "kbbbbbbbbbbbk",
      ".kkkkkkkkkkk.",
    ],
    palette: { k: OUTLINE, g: 0xd4dce8, w: 0xc08a4a, b: 0x8a5a2c, y: 0xffd36a },
  },
  // A snake that raises its head.
  snake: {
    rows: [
      "...kkkkk.....",
      "..kvvvvvk....",
      ".kvyvvvvvk...",
      "rkvvvvkvvvk..",
      ".rkkkk.kvvk..",
      ".....kkvvvk..",
      "...kkvvvvk...",
      "..kvvvvkk....",
      ".kvvvkk......",
      ".kvvk....kk..",
      ".kvvvkkkkvvk.",
      "..kvvvvvvvk..",
      "...kkkkkkk...",
    ],
    palette: { k: OUTLINE, v: 0x62b84e, y: 0xffe06a, r: 0xe0603c },
  },
  // The crack that ends in a hole.
  passage: {
    rows: [
      "......k......",
      ".....k.......",
      "......kk.....",
      ".....k..k....",
      "......k......",
      "..kkkkkkkkk..",
      ".kddddddddsk.",
      "kddoooooodssk",
      "kdoooooooodsk",
      "kdoooooooodsk",
      "kddoooooodssk",
      ".kkssssssskk.",
      "...kkkkkkk...",
    ],
    palette: { k: 0x3a2a1a, d: 0xb08c5a, s: 0x7a5e3a, o: 0x18100c },
  },
  // Fire on the other side of the water.
  shore: {
    rows: [
      "......k......",
      ".....kfk.....",
      "....kffk.....",
      "...kffyfk....",
      "...kfyyfk....",
      "...kfywyfk...",
      "....kfyfk....",
      ".....kkk.....",
      ".kk..kk...kk.",
      "kbbkkbbkkkbbk",
      "kbbbbbbbbbbbk",
      "kkbbkkbbbkkkk",
      ".kkkkkkkkkkk.",
    ],
    palette: { k: OUTLINE, f: 0xff7a2a, y: 0xffc84a, w: 0xfff2b0, b: 0x4a9ad8 },
  },
  chain: {
    rows: [
      "......f......",
      ".....ff......",
      ".....fyf.....",
      "....fyyff....",
      "....fywyf....",
      "....fywyf....",
      "kkkkkfyfkkkkk",
      "kssssk.kssssk",
      "ksddkkkkkddsk",
      "kskkssssskksk",
      "kskkdddddkksk",
      "kssssk.kssssk",
      "kkkkkk.kkkkkk",
    ],
    palette: { k: OUTLINE, s: 0xc4d0e0, d: 0x8894a8, f: 0xff7a2c, y: 0xffc84a, w: 0xfff6d0 },
  },
};

/** 錦囊, opened: its cloth is of the colour of what was in it. */
export const BAG_ICONS: Readonly<Record<BagId, PixelArt>> = {
  flee: recoloured(BAG_ICON, { r: 0x3f8a5a, h: 0x8fd8a0, s: 0x22543a }),
  king: recoloured(BAG_ICON, { r: 0xc8862c, h: 0xffd078, s: 0x7a4c14, y: 0xfff2c0 }),
  rise: recoloured(BAG_ICON, { r: 0x7a4ab8, h: 0xc0a0f0, s: 0x45246e }),
  douse: recoloured(BAG_ICON, { r: 0x3a6ab8, h: 0x90c0f8, s: 0x1e3c70 }),
};
