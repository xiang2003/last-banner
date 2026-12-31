import type { PixelArt } from "./icons";
import type { SchoolId } from "./schools";

const OUTLINE = 0x140d08;

/** The hero's own way: a road that goes on. */
export const OWN_WAY: PixelArt = {
  rows: [
    ".....kk.....",
    "....kyyk....",
    "....kyyk....",
    ".kkkkyykkkk.",
    "kyyyywwyyyyk",
    ".kyywwwwyyk.",
    "..kywwwwyk..",
    "..kyywwyyk..",
    ".kyyyyyyyyk.",
    ".kyyykkyyyk.",
    "kyykk..kkyyk",
    ".kk......kk.",
  ],
  palette: { k: OUTLINE, y: 0xe8b23a, w: 0xfff2b8 },
};

export const SCHOOL_ICONS: Readonly<Record<SchoolId, PixelArt>> = {
  // A guardsman's plumed helmet.
  guards: {
    rows: [
      ".....rrrr...",
      "....rrRRrr..",
      "...krrkkrrr.",
      "..kkwssskrr.",
      ".kwwssssdkr.",
      ".kwsssssdkr.",
      ".kyyyyyyyyk.",
      ".kskkkskkkk.",
      ".kskkkskkdk.",
      ".ksssssssdk.",
      "..kssksskk..",
      "...kk.kk....",
    ],
    palette: { k: OUTLINE, r: 0xc8342c, R: 0xff7a5a, w: 0xf4fbff, s: 0xa8b8c8, d: 0x6a7a8c, y: 0xffc83a },
  },
  // A shield planted in a ring of light.
  oath: {
    rows: [
      "...kkkkkk...",
      "..kwbbbbwk..",
      "..kbbyybbk..",
      "..kbyyyybk..",
      "..kbbyybbk..",
      "..kbbyybbk..",
      "...kbbbbk...",
      ".y..kbbk..y.",
      "y....kk....y",
      "y..........y",
      ".yy......yy.",
      "...yyyyyy...",
    ],
    palette: { k: OUTLINE, b: 0x4f7ac8, w: 0xbcd4ff, y: 0xffe27a },
  },
  // A blade half out of its sheath, and the light on it.
  draw: {
    rows: [
      ".........kkk",
      "........kwsk",
      ".......kwsk.",
      "......kwsk..",
      "c....kwsk..c",
      ".c..kwsk..c.",
      "...kykk.....",
      "..kykk......",
      ".krrk.......",
      "krrk........",
      "krk.........",
      ".k..........",
    ],
    palette: { k: OUTLINE, s: 0x9fb4c8, w: 0xf4fbff, y: 0xffd23a, r: 0x9a2f3e, c: 0x7af0ff },
  },
  // A mug running over.
  feast: {
    rows: [
      "..wwwwww....",
      ".wwWwwWwww..",
      ".wwwwwwwww..",
      ".kwwkwwwkkk.",
      ".kyykyyyk.kk",
      ".kyYyyYyk..k",
      ".kyYyyYyk..k",
      ".kyYyyYyk.kk",
      ".kyYyyYykkk.",
      ".kyyyyyyk...",
      ".kbbbbbbk...",
      "..kkkkkk....",
    ],
    palette: { k: OUTLINE, w: 0xfff8e4, W: 0xe0d0ac, y: 0xe8a02c, Y: 0xffcf66, b: 0x8a5a2c },
  },
  // A flag, and the cord that runs on from it.
  flags: {
    rows: [
      ".kk.........",
      ".kykkkkkk...",
      ".kykrrrrrkk.",
      ".kykrRRrrrrk",
      ".kykrRRrrrk.",
      ".kykrrrrrrrk",
      ".kykkkrrrkk.",
      ".kyk..kkk...",
      ".kyk........",
      ".kyk..c..c..",
      "ckykcc.cc.cc",
      ".kkk........",
    ],
    palette: { k: OUTLINE, y: 0xa8844c, r: 0xc83a2c, R: 0xff8a5a, c: 0xffe27a },
  },
  // Ribs, closed like a plate of armour.
  bones: {
    rows: [
      "....kkkk....",
      ".kkkwwwwkkk.",
      "kwwwkwwkwwwk",
      "kskkkwwkkksk",
      "ksswwwwwwssk",
      ".kkkkwwkkkk.",
      "kwwwwwwwwwwk",
      "kskkkwwkkksk",
      ".ksswwwwssk.",
      "..kkkwskkk..",
      "....kwsk....",
      ".....kk.....",
    ],
    palette: { k: OUTLINE, w: 0xf4ecd4, s: 0xb8a988 },
  },
  // A card laid on another.
  stakes: {
    rows: [
      "...kkkkkkk..",
      "..kwwwwwwwk.",
      ".kkwrwwwwwk.",
      "kpkwwwrwwwk.",
      "kpkwwrrrwwk.",
      "kpkwrrrrrwk.",
      "kpkwwrrrwwk.",
      "kpkwwwrwwwk.",
      "kpkwwwwwrwk.",
      "kpkwwwwwwwk.",
      "kpppkkkkkkk.",
      ".kkkkkkk....",
    ],
    palette: { k: OUTLINE, w: 0xfff4d8, r: 0xd8323c, p: 0x7a56c8 },
  },
  // Petals in a ring.
  petals: {
    rows: [
      "....kppk....",
      ".kk.kpwk.kk.",
      "kppkkkkkkppk",
      "kpwk....kwpk",
      ".kk......kk.",
      "kkk..yy..kkk",
      "kkk..yy..kkk",
      ".kk......kk.",
      "kpwk....kwpk",
      "kppkkkkkkppk",
      ".kk.kwpk.kk.",
      "....kppk....",
    ],
    palette: { k: OUTLINE, p: 0xff8fc0, w: 0xffe0f0, y: 0xffe27a },
  },
  // A mine with its eye lit.
  mines: {
    rows: [
      ".....kk.....",
      ".....rr.....",
      "....krrk....",
      "..kkkkkkkk..",
      ".kgggwwgggk.",
      "kggggggggggk",
      "kgkggggggkgk",
      "kddddddddddk",
      ".kkddddddkk.",
      "bb.kkkkkk.bb",
      ".bbbbbbbbbb.",
      "...bbbbbb...",
    ],
    palette: { k: OUTLINE, g: 0x7c8794, w: 0xd8e2ec, d: 0x4c5562, r: 0xff5a3a, b: 0x6b4a2c },
  },
  // The moon, and somebody asleep under it.
  requiem: {
    rows: [
      "...kkkk.....",
      "..kyykk.zzzz",
      ".kyyk.....z.",
      "kyyk.....z..",
      "kyyk....zzzz",
      "kyyk........",
      "kyyk..zzz...",
      "kyyyk...z..k",
      ".kyyykkz.kyk",
      ".kyyyyzzzyk.",
      "..kkyyyyyk..",
      "....kkkkk...",
    ],
    palette: { k: OUTLINE, y: 0xffe27a, z: 0xa8c8ff },
  },
};
