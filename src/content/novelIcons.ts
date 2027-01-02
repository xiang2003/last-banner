import type { PixelArt } from "./icons";

const OUTLINE = 0x1a1016;

/** 殘旗演義: a book bound with thread, its title on a slip of paper. */
export const BOOK_ICON: PixelArt = {
  rows: [
    "kkkkkkkkkk",
    "kbppbbbbwk",
    "kbpibbbbbk",
    "kbppbbbwwk",
    "kbpibbbbbk",
    "kbppbbbbwk",
    "kbpibbbbbk",
    "kbbbbbbwwk",
    "kbbbbbbbbk",
    "kbbbbbbbwk",
    "kggggggggk",
    "kkkkkkkkkk",
  ],
  palette: { k: OUTLINE, b: 0x34548c, p: 0xf2e4bc, i: 0x6a4a34, w: 0xf4ecd8, g: 0xd8c8a0 },
};

/** 唸: a mouth that speaks. */
export const VOICE_ICON: PixelArt = {
  rows: [
    "...kk....k..",
    "..kwk..k..k.",
    "kkkwk...k..k",
    "kwwwk.k..k.k",
    "kwwwk..k.k.k",
    "kwwwk..k.k.k",
    "kwwwk.k..k.k",
    "kkkwk...k..k",
    "..kwk..k..k.",
    "...kk....k..",
  ],
  palette: { k: 0xe8c878, w: 0xf6ecd0 },
};
