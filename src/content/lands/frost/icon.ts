import type { PixelArt } from "../../icons";

/** 霜嶺雪原's own sign: its white peaks. */
export const SNOW_PEAK: PixelArt = {
  rows: [
    "......k......",
    ".....kwk.....",
    "....kwwwk.k..",
    "....kwwwbkwk.",
    "...kwwwbbkwbk",
    "...kwbwbsbwbk",
    "..kwbsbbssbsk",
    "..kbssbsssssk",
    ".kbssdsssdssk",
    ".ksssddsddsdk",
    "kwwssdwwddwwk",
    "kwwwwwwwwwwwk",
    ".kkkkkkkkkkk.",
  ],
  palette: { k: 0x140d08, w: 0xf8fcff, b: 0xb4d0ea, s: 0x6f93bc, d: 0x4a6a94 },
};

/** A brazier that burns: what one looks for when the wind rises. */
export const BRAZIER: PixelArt = {
  rows: [
    "......k......",
    ".....kok.....",
    "..k..koyk....",
    ".kok.kyyk.k..",
    ".koykoyyokok.",
    ".koyyyhyyoyk.",
    "..koyhhhyyok.",
    "kkkkkkkkkkkkk",
    "kIIiiiiiiiidk",
    ".kIiiiiiiidk.",
    "..kkkkkkkkk..",
    "..kk.kdk.kk..",
    ".kk..kdk..kk.",
  ],
  palette: {
    k: 0x140d08,
    o: 0xf0682e,
    y: 0xffbe34,
    h: 0xfff0c8,
    i: 0x7a7a88,
    I: 0xaeaebc,
    d: 0x504b58,
  },
};

/** What grows along the picture's upper edge while the hero freezes; it goes on past both its ends. */
export const ICICLES: PixelArt = {
  rows: [
    "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww",
    "wbwwwbwwwwbbwwwwbwwbwwwwwbwwwbbwwwwwbwwwbwwwwbww",
    "b.wwb..bwb...bwb..b..bwb..bwb...bwwb..b..bwwb.bw",
    "..bw...bwb....b......bwb...b.....wb.......wb...b",
    "...b....b.............b..........b........b.....",
    "........b.............b...................b.....",
  ],
  palette: { w: 0xf1f5ff, b: 0x9ecae6 },
};
