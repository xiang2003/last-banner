import type { PixelArt } from "./icons";

const OUTLINE = 0x140d08;
const BONE = { k: OUTLINE, w: 0xf2ead0, d: 0xa89a78 };

/** 重演: what its buttons show. */
export const REPLAY_ICONS = {
  /** A strip of film with a run on it. */
  reel: {
    rows: [
      "kkkkkkkkkkkkkk",
      "kwkwkkwkkwkkwk",
      "kkkkkkkkkkkkkk",
      "kbbbbyybbbbbbk",
      "kbbbbyyyybbbbk",
      "kbbbbyyyyyybbk",
      "kbbbbyyyybbbbk",
      "kbbbbyybbbbbbk",
      "kkkkkkkkkkkkkk",
      "kwkwkkwkkwkkwk",
      "kkkkkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, w: 0xe8dcc0, b: 0x4a3352, y: 0xffd25e },
  },
  /** What a film is made with. */
  film: {
    rows: [
      "kkkkkkkkkkkk",
      "kwwkkwwkkwwk",
      "kwkkwwkkwwkk",
      "kkkkkkkkkkkk",
      "kggggggggggk",
      "kggggrrggggk",
      "kgggrrrrgggk",
      "kgggrrrrgggk",
      "kggggrrggggk",
      "kggggggggggk",
      "kkkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, w: 0xe8dcc0, g: 0x3b3346, r: 0xee5a44 },
  },
  play: {
    rows: [
      "kkk........",
      "kwwkk......",
      "kwwwwkk....",
      "kwwwwwwkk..",
      "kwwwwwwwwkk",
      "kwwwwwwwwwk",
      "kddddddddkk",
      "kddddddkk..",
      "kddddkk....",
      "kddkk......",
      "kkk........",
    ],
    palette: BONE,
  },
  pause: {
    rows: [
      "kkkk...kkkk",
      "kwwk...kwwk",
      "kwwk...kwwk",
      "kwwk...kwwk",
      "kwwk...kwwk",
      "kwwk...kwwk",
      "kddk...kddk",
      "kddk...kddk",
      "kddk...kddk",
      "kddk...kddk",
      "kkkk...kkkk",
    ],
    palette: BONE,
  },
  again: {
    rows: [
      "...kkkkk.kk",
      "..kwwwwwkwk",
      ".kwwkkkwwwk",
      "kwwk..kwwwk",
      "kwk..kkkkkk",
      "kwk........",
      "kwk.....kkk",
      "kdwk...kwdk",
      ".kdwkkkwdk.",
      "..kdddddk..",
      "...kkkkk...",
    ],
    palette: BONE,
  },
  next: {
    rows: [
      "kkk.....kkk",
      "kwwkk...kwk",
      "kwwwwkk.kwk",
      "kwwwwwwkkwk",
      "kwwwwwwwwwk",
      "kddddddkkdk",
      "kddddkk.kdk",
      "kddkk...kdk",
      "kkk.....kkk",
    ],
    palette: BONE,
  },
  back: {
    rows: [
      "kkk.....kkk",
      "kwk...kkwwk",
      "kwk.kkwwwwk",
      "kwkkwwwwwwk",
      "kwwwwwwwwwk",
      "kdkkddddddk",
      "kdk.kkddddk",
      "kdk...kkddk",
      "kkk.....kkk",
    ],
    palette: BONE,
  },
  leave: {
    rows: [
      ".kk.....kk.",
      "kwwk...kwwk",
      "kwwwk.kwwwk",
      ".kwwwkwwwk.",
      "..kwwwwwk..",
      "...kwwwk...",
      "..kdddddk..",
      ".kdddkdddk.",
      "kdddk.kdddk",
      "kddk...kddk",
      ".kk.....kk.",
    ],
    palette: BONE,
  },
} as const satisfies Readonly<Record<string, PixelArt>>;
