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
};
