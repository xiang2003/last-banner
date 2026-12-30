import type { FusionId } from "./fusions";
import type { PixelArt } from "./icons";

const OUTLINE = 0x140d08;

/** The fused skills' icons (loadout bar, fuse cards, pause menu), 11 × 11 like the other skills'. */
export const FUSION_ICONS: Record<FusionId, PixelArt> = {
  // A funnel of blood, wide at the top.
  bloodTornado: {
    rows: [
      ".kkkkkkkkk.",
      "krrwrrrrrrk",
      "krrrrrrwwrk",
      ".kdrrwwrrk.",
      "..krrrrdk..",
      "..kdwrrk...",
      "...krrwk...",
      "...kdrk....",
      "....krrk...",
      "....kdk....",
      ".....k.....",
    ],
    palette: { k: OUTLINE, r: 0xe0384c, w: 0xffd0c8, d: 0x8c1428 },
  },
  // The ground torn open, glowing from below.
  abyssRift: {
    rows: [
      "ssss..kkk.s",
      "sss..kpwk.s",
      "ss..kpwpk..",
      "s..kpwpk..s",
      "..kpwwkkk.s",
      ".kpwwwwwpk.",
      "s.kkkwwpk..",
      "s..kpwpk..s",
      "..kpwpk..ss",
      "s.kwpk..sss",
      "s.kkk..ssss",
    ],
    palette: { k: OUTLINE, p: 0x9a48ec, w: 0xf0d8ff, s: 0x6c6070 },
  },
  // Dice of bone and of jade, falling among sparks of gold.
  windfall: {
    rows: [
      "y....y....y",
      ".kkkkk...y.",
      ".kwwwk.y...",
      ".kwpwkkkkk.",
      ".kwwwkgggk.",
      ".kkkkkgpgk.",
      "y..y.kgggk.",
      "..y..kkkkk.",
      ".y..y...y..",
      "yyy..yyy..y",
      ".y....y....",
    ],
    palette: { k: OUTLINE, w: 0xfff6dc, g: 0x5ae0a4, p: 0x0f3c2c, y: 0xffcf4a },
  },
  // Blades flying in from every side.
  thousandBlades: {
    rows: [
      "k....k....k",
      "wk..kwk..kw",
      ".wk.kwk.kw.",
      "..wkkwkkw..",
      "...wkwkw...",
      "ggg.wgw.ggg",
      "...wkwkw...",
      "..wkkwkkw..",
      ".wk.kwk.kw.",
      "wk..kwk..kw",
      "k....k....k",
    ],
    palette: { k: OUTLINE, w: 0xf0fff8, g: 0x4ad8a0 },
  },
  // A coil of bones, its skull in the middle.
  hungrySerpent: {
    rows: [
      "..kkkkkkk..",
      ".kwgwgwgwk.",
      "kgkkkkkkkgk",
      "kwk.kkkk.kw",
      "kgkkwwwwkgk",
      "kwkwewwekwk",
      "kgkkwwwwkgk",
      "kwkkwkwkkwk",
      "kgwgkkkkkgk",
      ".kkwgwgwgk.",
      "...kkkkkk..",
    ],
    palette: { k: OUTLINE, w: 0xf0f4dc, g: 0x7ac844, e: 0x2a6a1c },
  },
  // A pillar of light that has grown a halo.
  pilgrimLight: {
    rows: [
      "..kkkkkkk..",
      ".kyyyyyyyk.",
      ".kykkkkkyk.",
      ".kyyyyyyyk.",
      "..kkkwkkk..",
      "...kywyk...",
      "...kywyk...",
      "...kywyk...",
      "..kyywyyk..",
      ".kyywwwyyk.",
      ".kkkkkkkkk.",
    ],
    palette: { k: OUTLINE, y: 0xffd860, w: 0xfffbe0 },
  },
  // A bird of fire, wings spread over the ring it was walked from.
  phoenixTrail: {
    rows: [
      ".....k.....",
      "k...kyk...k",
      "ok..kwk..ko",
      "ook.kyk.koo",
      "kookyyykook",
      ".kooywyook.",
      "..kooyook..",
      "...kooork..",
      ".rr.krk.rr.",
      "r...krk...r",
      ".rrr.k.rrr.",
    ],
    palette: { k: OUTLINE, o: 0xff8a2a, y: 0xffe070, w: 0xffffff, r: 0xd8481c },
  },
  // Lightning leaping between two gems.
  gemStorm: {
    rows: [
      ".kkk.......",
      "kggwk...yy.",
      "kgggk..yy..",
      ".kgkyyyy...",
      "..k..yy....",
      "....yy.....",
      "...yyyy.k..",
      "....yy.kbk.",
      "...yy.kbwbk",
      "..yy..kbbbk",
      ".y.....kkk.",
    ],
    palette: { k: OUTLINE, g: 0x4ad87a, b: 0x4a9cff, w: 0xffffff, y: 0xffe85a },
  },
  // One half burning, the other frozen.
  frostfire: {
    rows: [
      "....kkk....",
      "..kkoibkk..",
      ".kooyibbbk.",
      ".koyyiwbbk.",
      "kooyywiwbbk",
      "koyywwwwibk",
      "kooyywiwbbk",
      ".koyyiwbbk.",
      ".kooyibbbk.",
      "..kkoibkk..",
      "....kkk....",
    ],
    palette: { k: OUTLINE, o: 0xff6a24, y: 0xffd050, w: 0xffffff, i: 0xb8ecff, b: 0x3f9ad8 },
  },
  // Stars joined into a figure.
  constellation: {
    rows: [
      ".....w.....",
      "....wyw....",
      "...p.w.p...",
      "..p.....p..",
      "w.p......ww",
      "yw.......yw",
      "w.p......p.",
      "...p....p..",
      "...w.pp.w..",
      "..wyw..wyw.",
      "...w....w..",
    ],
    palette: { w: 0xffffff, y: 0xffe08a, p: 0xa878f0 },
  },
  // A clock frozen solid.
  stillTime: {
    rows: [
      "...kkkkk...",
      "..kbbwbbk..",
      ".kbiikiibk.",
      "kbiiikiiibk",
      "kbiiikiiibk",
      "kwiiikkkiwk",
      "kbiiiiiiibk",
      "kbiiiiiiibk",
      ".kbiiiiibk.",
      "..kbbwbbk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, b: 0x3f9ad8, i: 0xd0f4ff, w: 0xffffff },
  },
  // An iron shell with a band round it, its fuse burning.
  thunderShell: {
    rows: [
      ".......y.y.",
      "......koy..",
      ".....kbkyy.",
      "...kkkbk...",
      "..kiiikkk..",
      ".kiwiiiiik.",
      ".kwiiiiidk.",
      ".kbbbbbbbk.",
      ".kiiiiiddk.",
      "..kiiiddk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, i: 0x6a7488, w: 0xd4e0f0, d: 0x40475a, b: 0xe0a848, o: 0xff7a24, y: 0xffd860 },
  },
};
