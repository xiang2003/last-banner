import type { PixelArt } from "./icons";

/** The figures on 戰史牆; `b` and `d` are the hero's cloth, in the light and in the shade. */

const palette = {
  g: 0xffc84a,
  p: 0x9a7448,
  h: 0xb4bac8,
  f: 0xe8b890,
  c: 0x3a2c28,
  b: 0x3a5fc0,
  d: 0x26407e,
  s: 0x4a3a34,
};

/** It was won: the banner stands. */
export const STANDS: PixelArt = {
  rows: [
    "........g....",
    "........pbbb.",
    "........pbbbb",
    "...hh...pbbd.",
    "..hhhh..pbdbb",
    "..hffh..pbbb.",
    "..hffh..p....",
    "...cc...p....",
    "..bbbb.fp....",
    ".bbbbbbfp....",
    ".bbbbbb.p....",
    ".fbbbbd.p....",
    "..bbbd..p....",
    "..s..s..p....",
    "..s..s..p....",
    ".ss..ss.p....",
  ],
  palette,
};

/** The hero fell, and the banner broke. */
export const LIES: PixelArt = {
  rows: [
    "...........p.....",
    "..........pb.....",
    "..........pbbb...",
    ".........pbbdb...",
    ".........p.bb....",
    "........p...b....",
    ".hh..............",
    "hffhbbbbbbb..s...",
    "hffcbbbbbbbsss...",
    ".hhfbdddbbd..ss..",
  ],
  palette,
};

/** They walked away, the banner furled over their shoulder. */
export const LEAVES: PixelArt = {
  rows: [
    "..........p..",
    ".........pb..",
    "...hh...pbd..",
    "..hhhh.pbd...",
    "..hffhpbd....",
    "..hffhp......",
    "...ccp.......",
    "..bbbbf......",
    ".bbbbbb......",
    ".fbbbbd......",
    "..bbbd.......",
    "..s..s.......",
    ".s....s......",
    ".ss...ss.....",
  ],
  palette,
};
