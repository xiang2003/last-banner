import type { FestivalId } from "./festivals";
import type { PixelArt } from "./icons";

const K = 0x140d08;

/** What waits in the camp on a festival: a box with a bow. */
export const GIFT_ICON: PixelArt = {
  rows: [
    "...rr.rr...",
    "..r..r..r..",
    "...rrrrr...",
    "kkkkkrkkkkk",
    "kggggrggggk",
    "kkkkkrkkkkk",
    ".kgggrgggk.",
    ".kgggrgggk.",
    ".krrrrrrrk.",
    ".kgggrgggk.",
    ".kgggrgggk.",
    ".kkkkkkkkk.",
  ],
  palette: { k: K, r: 0xf2c84a, g: 0xc83a34 },
};

export const FESTIVAL_ICONS: Readonly<Record<FestivalId, PixelArt>> = {
  // A red lantern.
  spring: {
    rows: [
      ".....y.....",
      "....kyk....",
      "..kkyyykk..",
      ".krrrorrrk.",
      "krrorrrorrk",
      "krrorrrorrk",
      "krrorrrorrk",
      ".krrrorrrk.",
      "..kkyyykk..",
      "....kyk....",
      ".....y.....",
      "....y.y....",
    ],
    palette: { k: K, y: 0xf2c84a, r: 0xd83a2a, o: 0xff8a50 },
  },
  // A sky lantern with its flame.
  lanterns: {
    rows: [
      "...kkkkk...",
      "..kdooodk..",
      ".kdooooodk.",
      ".kdooooodk.",
      ".koowwwook.",
      ".koowwwook.",
      "..kowywok..",
      "..kwyyywk..",
      "...kkkkk...",
      "....yyy....",
      ".....y.....",
    ],
    palette: { k: K, d: 0xc8602c, o: 0xffa048, w: 0xffdc90, y: 0xfff6c8 },
  },
  // A blossom.
  blossom: {
    rows: [
      "...kk.kk...",
      "..kppkppk..",
      "..kpppppk..",
      ".kkppwppkk.",
      "kpppwywpppk",
      "kppwyyywppk",
      ".kppwywppk.",
      "..kpppppk..",
      ".kpppkpppk.",
      ".kppk.kppk.",
      "..kk...kk..",
    ],
    palette: { k: K, p: 0xf09ab8, w: 0xffe0ea, y: 0xf2c84a },
  },
  // Sticky rice in bamboo leaves.
  boats: {
    rows: [
      ".....k.....",
      "....kgk....",
      "...kgglk...",
      "...kgglk...",
      "..kggglgk..",
      "..ksssssk..",
      ".kgglgglgk.",
      ".kggglgglk.",
      "kgglggglggk",
      "kkkkkkkkkkk",
      ".....s.....",
      "....s.s....",
    ],
    palette: { k: K, g: 0x5a8a3c, l: 0x8ab858, s: 0xe8d8a0 },
  },
  // Two stars over a bridge.
  bridge: {
    rows: [
      "..y.....w..",
      ".yyy...www.",
      "..y.....w..",
      "...........",
      "...kkkkk...",
      "..kbbbbbk..",
      ".kbbkkkbbk.",
      "kbbk...kbbk",
      "kbk.....kbk",
      "kbk.....kbk",
      "kkk.....kkk",
    ],
    palette: { k: K, y: 0xffd860, w: 0xe8f0ff, b: 0x7ab0f0 },
  },
  // A will-o'-the-wisp.
  ghosts: {
    rows: [
      ".....k.....",
      "....kbk....",
      "...kbbk.k..",
      "..kbbbkkbk.",
      ".kbbcbbbbk.",
      ".kbcccccbk.",
      "kbcckckccbk",
      "kbcckckccbk",
      "kbcccccccbk",
      ".kbccwccbk.",
      "..kbbbbbk..",
      "...kkkkk...",
    ],
    palette: { k: K, b: 0x2c9aa8, c: 0x8af0e0, w: 0xffffff },
  },
  // The rabbit in the moon.
  moon: {
    rows: [
      "...kkkkk...",
      "..kyyyyyk..",
      ".kyyoyoyyk.",
      "kyyyoyoyyyk",
      "kyyyoooyyyk",
      "kyyyooooyyk",
      "kyyooooooyk",
      "kyyyooooyyk",
      ".kyyyyyyyk.",
      "..kyyyyyk..",
      "...kkkkk...",
    ],
    palette: { k: K, y: 0xffeeb0, o: 0xd8a85a },
  },
  // A pumpkin with a light in it.
  pumpkins: {
    rows: [
      ".....g.....",
      "....gg.....",
      "..kkkgkkk..",
      ".kodooodok.",
      "koodooodook",
      "koyyoooyyok",
      "koyyoooyyok",
      "kodooyoodok",
      "koyyoyoyyok",
      ".koyyyyyok.",
      "..kkkkkkk..",
    ],
    palette: { k: K, g: 0x5a8a3c, o: 0xe07a28, d: 0xb0561c, y: 0xffe070 },
  },
  // A tree with lights and a star.
  snow: {
    rows: [
      ".....y.....",
      "....yyy....",
      ".....k.....",
      "....kgk....",
      "...kgrgk...",
      "..kwwgggk..",
      "...kgggk...",
      "..kgygwwk..",
      ".kggggrggk.",
      "..kwwgggk..",
      ".krggygwwk.",
      "kkkkkkkkkkk",
      "....kbk....",
    ],
    palette: { k: K, y: 0xffd860, g: 0x2f7a4a, r: 0xf0503c, w: 0xe8f0fa, b: 0x7a5432 },
  },
};
