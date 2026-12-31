import type { PixelArt } from "./icons";
import type { RiftId } from "./rifts";

const OUTLINE = 0x140d08;

/** 異界裂縫 itself: a torn oval of light (the pointer toward it). */
export const RIFT_ICON: PixelArt = {
  rows: [
    "....kkk....",
    "...kwwwk...",
    "..kwvvvwk..",
    ".kwvddvvwk.",
    ".kwvdvdvwk.",
    ".kwvdvdvwk.",
    ".kwvvddvwk.",
    ".kwvddvvwk.",
    "..kwvvvwk..",
    "...kwwwk...",
    "....kkk....",
  ],
  palette: { k: OUTLINE, w: 0xffffff, v: 0xa864ff, d: 0x3a1a70 },
};

/** 心火: a flame of the sleeper's heart. */
export const HEART_FLAME: PixelArt = {
  rows: [
    "....k....",
    "...kvk...",
    "..kvvk...",
    "..kvpvk..",
    ".kvppvvk.",
    ".kvpwpvk.",
    "kvppwwpvk",
    "kvpwwwpvk",
    "kvppwppvk",
    ".kvpppvk.",
    "..kkkkk..",
  ],
  palette: { k: OUTLINE, v: 0x8a3cff, p: 0xd28cff, w: 0xffffff },
};

/** Over the ones of gold. */
export const RIFT_COIN: PixelArt = {
  rows: [
    "..kkkkk..",
    ".kyyyyok.",
    "kywwyyyok",
    "kywyoyyok",
    "kyyyoyyok",
    "kyyyoyyok",
    "kyyyyyook",
    ".koyyook.",
    "..kkkkk..",
  ],
  palette: { k: OUTLINE, y: 0xffd23a, o: 0xc8841c, w: 0xfff6c8 },
};

/** A fire in the snow. */
export const CAMP_FIRE: PixelArt = {
  rows: [
    "....k....",
    "...kok...",
    "..kookk..",
    ".kooyook.",
    ".koyyyok.",
    "koyywyyok",
    "koywwwyok",
    ".koywyok.",
    "kbkkkkkbk",
    ".kbbbbbk.",
    "kbkkkkkbk",
  ],
  palette: { k: OUTLINE, o: 0xe04a1a, y: 0xffa030, w: 0xfff0a0, b: 0x8a5a34 },
};

/** Each world's sign. */
export const RIFT_ICONS: Readonly<Record<RiftId, PixelArt>> = {
  // A boot over tiny people.
  lilliput: {
    rows: [
      "...kkkkk...",
      "...kbbbk...",
      "...kbbbk...",
      "...kbbbkk..",
      "...kbbbbbk.",
      "...kbbbbbbk",
      "...kssssssk",
      "...kkkkkkkk",
      ".r...r...r.",
      "rrr.rrr.rrr",
      ".r...r...r.",
    ],
    palette: { k: OUTLINE, b: 0xa8743c, s: 0x5c3a1a, r: 0xff6a4a },
  },
  // A hand that grabs.
  hunt: {
    rows: [
      "...kk.kk...",
      "..khkkhkkk.",
      "..khkkhkkhk",
      "..khkkhkkhk",
      "kkkhhhhhhhk",
      "khkhhhhhhhk",
      "khhhhhhhhhk",
      ".khhhhhhhk.",
      "..khhhhhk..",
      "..kggggggk.",
      "..kkkkkkkk.",
    ],
    palette: { k: OUTLINE, h: 0xf0c08a, g: 0xffc23a },
  },
  dream: HEART_FLAME,
  // A ball of snow, and the feet of someone in it.
  snowball: {
    rows: [
      "...kkkkk.r.",
      "..kwwwwwkrr",
      ".kwwwwwwwkr",
      "kwwwwwswwwk",
      "kwwswwwwwwk",
      "kwwwwwwwssk",
      "kwwwwwwsssk",
      "kswwwwsssbk",
      ".ksswsssbk.",
      "..ksssbbk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, w: 0xffffff, s: 0xbcd4ea, b: 0x86a4c8, r: 0xd8502e },
  },
  // A pawn on a square of the board.
  chess: {
    rows: [
      "...........",
      "....kkk....",
      "...kwwsk...",
      "...kwwsk...",
      "....kkk....",
      "...kwwsk...",
      "....kwk....",
      "...kwwsk...",
      "..kwwwssk..",
      "bbkkkkkkkbb",
      "bbbblllbbbb",
    ],
    palette: { k: OUTLINE, w: 0xffffff, s: 0xb4bcd8, b: 0x4a5c8c, l: 0xd8dcec },
  },
  // A ghost, all eyes.
  maze: {
    rows: [
      "...kkkkk...",
      "..kccccck..",
      ".kccccccck.",
      ".kcwwcwwck.",
      ".kcwbcwbck.",
      ".kcwwcwwck.",
      ".kccccccsk.",
      ".kcccccssk.",
      ".kcccccssk.",
      ".kckccksck.",
      "..k.kk.kk..",
    ],
    palette: { k: OUTLINE, c: 0x7ae0ff, s: 0x3a9cdc, w: 0xffffff, b: 0x1c2a7a },
  },
  // A crown on a head with red eyes.
  overlord: {
    rows: [
      "k....k....k",
      "yk..kyk..ky",
      "kyk.kyk.kyk",
      "kyykyyykyyk",
      "kyyyyryyyyk",
      ".kkkkkkkkk.",
      ".kvddvddvk.",
      ".kvdrdrdvk.",
      ".kvdddddvk.",
      "..kvdddvk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, y: 0xf0c040, r: 0xff4a3a, v: 0x8a5ad8, d: 0x3a2660 },
  },
  // A gate of stone with light in it.
  gates: {
    rows: [
      "k.........k",
      "kkkkkkkkkkk",
      "kjjjjjjjjjk",
      ".kkkkkkkkk.",
      ".ksssssssk.",
      ".kskkkkksk.",
      ".kskgwgksk.",
      ".kskgwgksk.",
      ".kskgwgksk.",
      ".kskgwgksk.",
      ".kkkkkkkkk.",
    ],
    palette: { k: OUTLINE, j: 0x3fae94, s: 0xb8c4c0, g: 0x58e08a, w: 0xf4fff0 },
  },
  // A lit cloth, and a puppet on its stick that leaps before it.
  puppets: {
    rows: [
      "kkkkkkkkkkk",
      "krrrrrrrrrk",
      "kryyyyyyyrk",
      "kryyykkyyrk",
      "krykykkyyrk",
      "kryykkkkyrk",
      "kryyykkyyrk",
      "krykkyykyrk",
      "kryyybyyyrk",
      "krrrrbrrrrk",
      "kkkkkbkkkkk",
    ],
    palette: { k: OUTLINE, r: 0xc8382c, y: 0xffd880, b: 0x7a4a24 },
  },
  // A big drum with a sun on its skin, and a stick over it.
  drums: {
    rows: [
      "........kbk",
      ".......kbk.",
      "..kkkkkbk..",
      ".kwwwwbwwk.",
      "kwwwoowwwwk",
      "kwwooooowwk",
      "kswwooowwsk",
      "krsssssssrk",
      "krygrrrgyrk",
      ".krrrrrrrk.",
      "..kkkkkkk..",
    ],
    palette: {
      k: OUTLINE,
      w: 0xf4e4c0,
      s: 0xc8a878,
      o: 0xe8641c,
      r: 0xb03a24,
      y: 0xf0c040,
      g: 0xd89a28,
      b: 0xa87040,
    },
  },
  // A sheet of paper with hills of ink and a red sun, and the brush over it.
  ink: {
    rows: [
      ".........kb",
      "kkkkkkkkbbk",
      "kwwwwwwbbwk",
      "kwrrwwsswwk",
      "kwrrwwsdwwk",
      "kwwwwddwwwk",
      "kwwddwwwdwk",
      "kwddddwdddk",
      "kdddddddddk",
      "kwssswwsswk",
      "kkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, w: 0xf6efdc, r: 0xd8402c, d: 0x2c3440, s: 0x8a97a4, b: 0xb07a44 },
  },
  pinball: {
    rows: [
      "..kkkkkkk..",
      ".kbbbbbbbk.",
      "kbttttttgbk",
      "kbtrrtttgbk",
      "kbtrrttttbk",
      "kbttttyyybk",
      "kbtttyywyyk",
      "kbtttyyyyyk",
      "kbbttyyyyyk",
      ".kssttyyybk",
      "..kssssbbk.",
      "...kkkkkk..",
    ],
    palette: {
      k: OUTLINE,
      b: 0xd8963a,
      t: 0x1f5a62,
      r: 0xe0502c,
      g: 0x6af0c8,
      y: 0xf0b840,
      w: 0xfff8d8,
      s: 0xc4d0de,
    },
  },
};

/** The signs over the gates of 八陣圖: a sprout, a skull, and what is on the back of both. */
export const LIFE_SIGN: PixelArt = {
  rows: [
    "...kkkkk...",
    "..kgggggk..",
    ".kgwgggwgk.",
    "kggwwgwwggk",
    "kgggwwwgggk",
    "kggggwggggk",
    "kggggwggggk",
    "kggggwggggk",
    ".kgwwwwwgk.",
    "..kgggggk..",
    "...kkkkk...",
  ],
  palette: { k: OUTLINE, g: 0x2fb45c, w: 0xf6fff0 },
};
export const DEATH_SIGN: PixelArt = {
  rows: [
    "...kkkkk...",
    "..krrrrrk..",
    ".krwwwwwrk.",
    "krwwwwwwwrk",
    "krwkkwkkwrk",
    "krwkkwkkwrk",
    "krwwwkwwwrk",
    "krrwwwwwrrk",
    ".krwkwkwrk.",
    "..krrrrrk..",
    "...kkkkk...",
  ],
  palette: { k: OUTLINE, r: 0x8e2434, w: 0xe8dcc8 },
};
export const TURNED_SIGN: PixelArt = {
  rows: [
    "...kkkkk...",
    "..kwwwwwk..",
    ".kwwwwwddk.",
    "kwwwdwwdddk",
    "kwwwwwwdddk",
    "kwwwwwddddk",
    "kwwwddddddk",
    "kwwdddwdddk",
    ".kwwdddddk.",
    "..kwddddk..",
    "...kkkkk...",
  ],
  palette: { k: OUTLINE, w: 0xf0ecdc, d: 0x2c3a44 },
};

/** 水墨江山: a crane with its wings up, and with them down. */
export const CRANE_UP: PixelArt = {
  rows: [
    "......kk..............",
    ".....kwwkk............",
    ".....kwwwwkk..........",
    "......kwwwwwk.........",
    "......kswwwwwk....rk..",
    ".......kswwwwwk..kwwyy",
    "kk......kswwwwwkkwk...",
    ".kkk...kkwwwwwwwwk....",
    "..kwwwwwwwwwwwwkk.....",
    "lllkkwwwwwwwkkk.......",
    "....lkkkkkkk..........",
  ],
  palette: { k: 0x1c2036, w: 0xfcfaf2, s: 0xc4ccdc, r: 0xe0522c, y: 0xe8b84a, l: 0x4a4458 },
};

/** And down. */
export const CRANE_DOWN: PixelArt = {
  rows: [
    "..................rk..",
    ".................kwwyy",
    "kk......kkkkkkk.kwk...",
    ".kkk..kkwwwwwwwkwk....",
    "..kwwwwwwwwwwwwwk.....",
    "lllkkwwwwwwwwwkk......",
    "....lkkwwwwwwk........",
    "......kswwwwwk........",
    ".....kswwwwwk.........",
    ".....kwwwwkk..........",
    "......kkkk............",
  ],
  palette: { k: 0x1c2036, w: 0xfcfaf2, s: 0xc4ccdc, r: 0xe0522c, y: 0xe8b84a, l: 0x4a4458 },
};

/** The dragon from above: its head (it looks to the right), and a stretch of its back. */
export const DRAGON_HEAD: PixelArt = {
  rows: [
    "......gg...........",
    "...ggggk...........",
    ".oookkkkkk.....g...",
    "oooobbbbbbkk..g....",
    ".oobbttbbbbbkkg....",
    "oobbtttbbwekbbkk...",
    ".obbttttbbkkbbbbkk.",
    "oobbttttbbbbbttbbwk",
    ".obbttttbbkkbbbbkk.",
    "oobbtttbbwekbbkk...",
    ".oobbttbbbbbkkg....",
    "oooobbbbbbkk..g....",
    ".oookkkkkk.....g...",
    "...ggggk...........",
    "......gg...........",
  ],
  palette: { k: 0x141a3a, b: 0x2c4c9a, t: 0x5cb4c8, g: 0xf0c050, o: 0xe07a30, w: 0xffffff, e: 0x141a3a },
};

/** A stretch of its back; it goes on and on. */
export const DRAGON_BODY: PixelArt = {
  rows: [
    "kkkkkkkkkkkkkkkk",
    "ddbkddbkddbkddbk",
    "bbtbbbtbbbtbbbtb",
    "ttttbtttbtttbttt",
    "gggogggogggogggo",
    "ttttbtttbtttbttt",
    "bbtbbbtbbbtbbbtb",
    "ddbkddbkddbkddbk",
    "kkkkkkkkkkkkkkkk",
  ],
  palette: { k: 0x141a3a, d: 0x243c80, b: 0x2c4c9a, t: 0x5cb4c8, g: 0xf0c050, o: 0xe07a30 },
};

/** One of its four claws, stretched out. */
export const DRAGON_CLAW: PixelArt = {
  rows: [
    "g..g..g..",
    "gk.gk.gk.",
    ".kbkbkbk.",
    "..kbtbk..",
    "...kbtk..",
    "....kbbk.",
    "....kbtk.",
    "...kbbk..",
  ],
  palette: { k: 0x141a3a, b: 0x2c4c9a, t: 0x5cb4c8, g: 0xf0c050 },
};
