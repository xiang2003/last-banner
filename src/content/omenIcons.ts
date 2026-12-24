import type { PixelArt } from "./icons";
import type { OmenId } from "./omens";

const OUTLINE = 0x140d08;

/** 天降異象's icons, for the chip and the notice on the HUD. */
export const OMEN_ICONS: Readonly<Record<OmenId, PixelArt>> = {
  // A snow-capped mountain.
  mountain: {
    rows: [
      ".....k.....",
      "....kwk....",
      "...kwwwk...",
      "...kwwgk...",
      "..kwwggsk..",
      "..kwggssk..",
      ".kggggsssk.",
      ".kgggssssk.",
      "kggggssssdk",
      "kgggssssddk",
      "kkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, w: 0xf4f2e8, g: 0xb8a98a, s: 0x8a7658, d: 0x5f4e38 },
  },
  // Stones falling up.
  gravity: {
    rows: [
      ".....k.....",
      "....kvk....",
      "...kvvvk...",
      "..kvvlvvk..",
      ".kkkvlvkkk.",
      "...kvlvk...",
      "...kvvvk...",
      "...kkkkk...",
      ".kk.....kk.",
      "kvvk.k.kvvk",
      "kvvkkvkkvvk",
      ".kk..k..kk.",
    ],
    palette: { k: OUTLINE, v: 0x9a7bf0, l: 0xe0d2ff },
  },
  // A ghost.
  ghosts: {
    rows: [
      "...kkkkk...",
      "..kwwwwwk..",
      ".kwwwwwwwk.",
      ".kwkwwwkwk.",
      "kwwkwwwkwwk",
      "kwwwwwwwwwk",
      "kwwwkkkwwwk",
      "kwwwwwwwwwk",
      "kbwwwwwwwbk",
      "kbbwbwbwbbk",
      ".kbkbkbkbk.",
      "..k.k.k.k..",
    ],
    palette: { k: OUTLINE, w: 0xd8fff4, b: 0x6fd8c4 },
  },
  // A black sun in its corona.
  eclipse: {
    rows: [
      ".....y.....",
      ".y..yyy..y.",
      "..yyoooyy..",
      "..yokkkoy..",
      ".yokkkkkoy.",
      "yyokkkkkoyy",
      ".yokkkkkoy.",
      "..yokkkoy..",
      "..yyoooyy..",
      ".y..yyy..y.",
      ".....y.....",
    ],
    palette: { k: 0x120c1c, y: 0xffc65a, o: 0xfff0c0 },
  },
  // Falling gold.
  gold: {
    rows: [
      ".y....y....",
      ".y..y.y..y.",
      "....y....y.",
      "...kkkkk...",
      "..kywyyok..",
      ".kywwyyyok.",
      ".kywyyyyok.",
      ".kyyyyyook.",
      ".koyyyoook.",
      "..kooookk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, y: 0xffcf4a, w: 0xfff6c8, o: 0xc8861e },
  },
  // A great foot over small ones.
  giants: {
    rows: [
      "..kkkkk....",
      "..krrrk....",
      "..krrrk....",
      "..krrrkkkk.",
      "..krrrrrrrk",
      "..kdrrrrrrk",
      "..kdddddddk",
      "..kkkkkkkkk",
      "...........",
      ".g.g..g.g.g",
      "ggggggggggg",
    ],
    palette: { k: OUTLINE, r: 0xe08a4a, d: 0x9a5226, g: 0x8a7658 },
  },
  // Two of them on one thread.
  twins: {
    rows: [
      ".kkk...kkk.",
      "kpppk.kbbbk",
      "kpppk.kbbbk",
      ".kpk...kbk.",
      "kpppkwkbbbk",
      "kpppwwwbbbk",
      "kpppkwkbbbk",
      ".kpk...kbk.",
      ".kpk...kbk.",
      ".kpk...kbk.",
      ".kkk...kkk.",
    ],
    palette: { k: OUTLINE, p: 0xff86c0, b: 0x7ac0ff, w: 0xffffff },
  },
  // A sword in its sheath, barred.
  silence: {
    rows: [
      "r.........r",
      ".r..kkk..r.",
      "..r.ksk.r..",
      "...rksrr...",
      "....rrk....",
      "....rrk....",
      "...rksrr...",
      "..rkksk.r..",
      ".rkggggk.r.",
      "r..kkgk...r",
      "....kgk....",
      "....kkk....",
    ],
    palette: { k: OUTLINE, s: 0xc8d0dc, g: 0x9a8a5a, r: 0x9fb2cc },
  },
  // A meteor and its tail.
  meteors: {
    rows: [
      ".........y.",
      "......y.yo.",
      ".....yoyo..",
      "....yooo...",
      "...kkkoo.y.",
      "..kwwokkyo.",
      ".kwwoodkoy.",
      ".kwooddko..",
      ".koodddk...",
      "..kdddk....",
      "...kkk.....",
    ],
    palette: { k: OUTLINE, y: 0xffe680, o: 0xff9a3a, w: 0xfff2d0, d: 0x8a3c1c },
  },
  // One of them, and the same upside down beneath the line.
  mirror: {
    rows: [
      "...kkkkk...",
      "...kwwwk...",
      "...kwwwk...",
      ".kkkwwwkkk.",
      ".kwwwwwwwk.",
      "lllllllllll",
      ".kbbbbbbbk.",
      ".kkkbbbkkk.",
      "...kbbbk...",
      "...kbbbk...",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, w: 0xf0f4ff, b: 0x6f8fc8, l: 0xbfe6ff },
  },
  // An hourglass.
  echo: {
    rows: [
      "kkkkkkkkkkk",
      "kgggggggggk",
      ".kwwwwwwwk.",
      ".kwssssswk.",
      "..kwssswk..",
      "...kwswk...",
      "...kwswk...",
      "..kwwswwk..",
      ".kwwsssswk.",
      ".kwssssswk.",
      "kgggggggggk",
      "kkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, g: 0xd0a850, w: 0xd8f4f0, s: 0x4fc8b4 },
  },
  // An eye wide open.
  statues: {
    rows: [
      "..g..g..g..",
      "...g.g.g...",
      "...kkkkk...",
      ".kkwwwwwkk.",
      "kwwooooowwk",
      "kwwookoowwk",
      "kwwooooowwk",
      ".kkwwwwwkk.",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, g: 0xffc84a, w: 0xfff8e8, o: 0xf0a020 },
  },
  // An island, the lava up to its shores.
  lava: {
    rows: [
      ".....k.....",
      "...kkgkk...",
      "..kgggggk..",
      ".kggggdddk.",
      ".ksssssssk.",
      "rksssssddkr",
      "orkkdddkkro",
      "yoorkkkrooy",
      "royyoooyyor",
      "rrooyyyoorr",
      ".rrroooorr.",
    ],
    palette: { k: OUTLINE, g: 0xb8c070, d: 0x6e5a48, s: 0xa08a70, r: 0x9a2410, o: 0xf06a18, y: 0xffd040 },
  },
  // A leather ball with its seams.
  ball: {
    rows: [
      "...kkkkk...",
      "..klhrlhk..",
      ".klhlrlllk.",
      "klhllrllldk",
      "klllrrrlldk",
      "krrrryrrrrk",
      "klllrrrlldk",
      "kllllrlllek",
      ".klllrlldk.",
      "..kldrddk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, l: 0xd08a48, h: 0xf0b878, d: 0xa8662e, e: 0xa8662e, r: 0x8c2c22, y: 0xffd36a },
  },
};

const STROKES = { k: OUTLINE, g: 0xffd860, d: 0xd88a20 };

/** 木頭人's count over the hero: one, two, three strokes. */
export const COUNT_SIGNS: readonly PixelArt[] = [
  {
    rows: [
      ".............",
      ".............",
      ".............",
      ".............",
      ".kkkkkkkkkkk.",
      "kgggggggggggk",
      "kdddddddddddk",
      ".kkkkkkkkkkk.",
      ".............",
      ".............",
      ".............",
    ],
    palette: STROKES,
  },
  {
    rows: [
      ".............",
      "...kkkkkkk...",
      "..kgggggggk..",
      "..kdddddddk..",
      "...kkkkkkk...",
      ".............",
      ".kkkkkkkkkkk.",
      "kgggggggggggk",
      "kdddddddddddk",
      ".kkkkkkkkkkk.",
      ".............",
    ],
    palette: STROKES,
  },
  {
    rows: [
      "..kkkkkkkkk..",
      ".kgggggggggk.",
      "..kkkkkkkkk..",
      ".............",
      "...kkkkkkk...",
      "..kgggggggk..",
      "...kkkkkkk...",
      ".............",
      ".kkkkkkkkkkk.",
      "kgggggggggggk",
      ".kkkkkkkkkkk.",
    ],
    palette: STROKES,
  },
];
