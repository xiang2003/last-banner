import type { PixelArt } from "./icons";

const K = 0x140d08;

/** 旗幟工坊's own signs: who keeps it, and what its four drawers hold. */
export const BANNER_ICONS = {
  /** A banner on its bar: the workshop itself. */
  banner: {
    rows: [
      ".kk.........kk.",
      "kyykkkkkkkkkyyk",
      "kyywwwwwwwwwyyk",
      ".kkkkkkkkkkkkk.",
      "..kbbbbbbbbbk..",
      "..kbbbbybbbbk..",
      "..kbbbyyybbbk..",
      "..kbbyyyyybbk..",
      "..kbbbyyybbbk..",
      "..kbbbbybbbbk..",
      "..kbbbbbbbbbk..",
      "..kdbkbbbkbdk..",
      "..kdk.kdk.kdk..",
      "...k...k...k...",
    ],
    palette: { k: K, y: 0xf0cf6c, w: 0x8a5a30, b: 0x4a72b8, d: 0x34508a },
  },
  /** How it is cut. */
  shears: {
    rows: [
      "..kk.......kk..",
      ".kwwk.....kwsk.",
      ".kwwsk...kwwsk.",
      "..kwwsk.kwwsk..",
      "...kwwskwwsk...",
      "....kwwwwsk....",
      ".....kwwsk.....",
      ".....kwgsk.....",
      "....kwwkwsk....",
      "..kkrrk.krrkk..",
      ".krrrrk.krrrrk.",
      ".krkkrk.krkkrk.",
      ".krkkrk.krkkrk.",
      ".kdrrdk.kdrrdk.",
      "..kkkk...kkkk..",
    ],
    palette: { k: K, w: 0xe4e8f0, s: 0x9aa4b4, g: 0xf0cf6c, r: 0xb5483f, d: 0x8a3430 },
  },
  /** What is sewn onto it. */
  pattern: {
    rows: [
      "kkkkkkkkkkkkkkk",
      "kbbbyyyybbbbyyk",
      "kbbyyyybbbbyyyk",
      "kbyyyybbbbyyyyk",
      "kyyyybbbbyyyybk",
      "kyyybbbbyyyybbk",
      "kyybbbbyyyybbbk",
      "kybbbbyyyybbbbk",
      "kbbbbyyyybbbbyk",
      "kbbbyyyybbbbyyk",
      "kbbyyyybbbbyyyk",
      "kbyyyybbbbyyyyk",
      "kkkkkkkkkkkkkkk",
    ],
    palette: { k: K, b: 0x4a72b8, y: 0xf0cf6c },
  },
  /** What it is dyed with. */
  dye: {
    rows: [
      ".......k.......",
      "......krk......",
      "......krk......",
      ".....krrrk.....",
      "....krlrrrk....",
      "....krlrrrk....",
      "....krrrrdk....",
      "kkkk.krrdk.kkkk",
      "kwskkkkkkkkkwsk",
      "kwbbbbbbbbbbbsk",
      ".kwbblbbbbbbsk.",
      ".kwwbbbbbbbssk.",
      "..kwwwwwwsssk..",
      "...kkkkkkkkk...",
    ],
    palette: { k: K, r: 0xc8524a, l: 0xf0a898, d: 0x8a3430, w: 0xc8a070, s: 0x8a6038, b: 0x4a72b8 },
  },
  /** The emblem on it. */
  crest: {
    rows: [
      ".kkkkkkkkkkkkk.",
      ".kyyyyyyyyyyyk.",
      ".kyrrrrrrrrryk.",
      ".kyrrrrwrrrryk.",
      ".kyrrrwwwrrryk.",
      ".kyrwwwwwwwryk.",
      ".kyrrwwwwwrryk.",
      ".kyrrwwwwwrryk.",
      ".kydrwwrwwrdyk.",
      "..kyrrrrrrryk..",
      "..kydrrrrrdyk..",
      "...kyyrrryyk...",
      "....kkyyykk....",
      "......kkk......",
    ],
    palette: { k: K, y: 0xf0cf6c, r: 0xb5483f, d: 0x8a3430, w: 0xf4ecd8 },
  },
  /** Its code, to hand on. */
  code: {
    rows: [
      ".kkkkkkkkkkkk..",
      "kwwwwwwwwwwwwk.",
      "kskkkkkkkkkkwk.",
      "kskpppppppppk..",
      ".kkprprrprppk..",
      "..kpppppppppk..",
      "..kprrprprrpk..",
      "..kpppppppppk..",
      "..kprprrprppk..",
      "..kpppppppppkk.",
      ".kkkkkkkkkkkwsk",
      "kwwwwwwwwwwwwsk",
      ".kkkkkkkkkkkkk.",
    ],
    palette: { k: K, w: 0xc8a070, s: 0x8a6038, p: 0xf0e2c0, r: 0xa04038 },
  },
} as const satisfies Record<string, PixelArt>;
