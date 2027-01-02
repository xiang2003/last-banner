import type { PixelArt } from "./icons";
import { HUD_ICONS } from "./icons";
import { PASSIVE_ICONS } from "./loadoutIcons";
import { GUARD_SHIELD, MENU_ICONS } from "./menuIcons";
import type { TacticId } from "./sand";

/** 沙盤推演: a tray of sand with the flags of both sides in it. */
export const SAND_ICON: PixelArt = {
  rows: [
    "....r.....b....",
    "....rrr...bbb..",
    "....rrrr..bbbb.",
    "....rr....bb...",
    "....w.....w....",
    "..kkwkkkkkwkk..",
    ".ksssssssssssk.",
    "ksslssslssslssk",
    "kssslssslsssssk",
    "kmmmmmmmmmmmmmk",
    "kmgmmmmmmmmmgmk",
    "kmmmmmmmmmmmmmk",
    "kkkkkkkkkkkkkkk",
    ".km.........mk.",
    ".kk.........kk.",
  ],
  palette: {
    k: 0x1a0d0a,
    r: 0xd84038,
    b: 0x4a86d8,
    w: 0xe8d8b0,
    s: 0xd8bc7c,
    l: 0xa88a50,
    m: 0x7a3426,
    g: 0xffce50,
  },
};

/** 軍餉: what everything at the table costs. */
export const COIN_ICON: PixelArt = {
  rows: [
    "...kkkkk...",
    "..klllggk..",
    ".klgggggok.",
    "klggkkkggok",
    "klgk...kgok",
    "klgk...kgok",
    "klgk...kgok",
    "kgggkkkggok",
    ".kggggggok.",
    "..kgooook..",
    "...kkkkk...",
  ],
  palette: { k: 0x4a2c08, g: 0xffce50, l: 0xfff0a8, o: 0xc88a28 },
};

/** The drum that begins it. */
export const DRUM_ICON: PixelArt = {
  rows: [
    "..kkkkkkkkk..",
    ".kwwwwwwwwwk.",
    "kwwwwlwwwwwwk",
    "kkwwwwwwwwwkk",
    "krkkkkkkkkkrk",
    "krgrrgrrgrrgk",
    "krrrrrrrrrrrk",
    "krrrrrrrrrrrk",
    "krgrrgrrgrrgk",
    "kkrrrrrrrrrkk",
    ".kkrrrrrrrkk.",
    "...kkkkkkk...",
  ],
  palette: { k: 0x1e0c0a, w: 0xf0dcb0, l: 0xffffff, r: 0xc2382e, g: 0xffce50 },
};

/** 擺陣: everybody on a square. */
export const LINEUP_ICON: PixelArt = {
  rows: [
    "ggggggggggggg",
    "gbbbg...gbbbg",
    "gbbbg...gbbbg",
    "gbbbg...gbbbg",
    "ggggggggggggg",
    "g...gyyyg...g",
    "g...gyyyg...g",
    "g...gyyyg...g",
    "ggggggggggggg",
    "gbbbg...gbbbg",
    "gbbbg...gbbbg",
    "gbbbg...gbbbg",
    "ggggggggggggg",
  ],
  palette: { g: 0xc8a868, b: 0x4a86d8, y: 0xffce50 },
};

const GRAIN: PixelArt = {
  rows: [
    "....kkkkk....",
    "....kyyyk....",
    ".....kkk.....",
    "....ksssk....",
    "..kkssssskk..",
    ".ksslssssook.",
    ".kslssgssssok",
    "ksssggggsssok",
    "ksssgsssssook",
    "ksssggggssook",
    "kssssssgssook",
    ".ksssggsssok.",
    "..kkkkkkkkk..",
  ],
  palette: { k: 0x2a180a, y: 0xe8d070, s: 0xc89a58, l: 0xf0cc90, o: 0x9a7038, g: 0xffe070 },
};

const VETERAN: PixelArt = {
  rows: [
    "....kkkkk....",
    "..kkaaaaakk..",
    ".kalaaaaaaak.",
    ".kalaayaaaak.",
    "kaaayyyyyaaak",
    "kaaaayyyaaaak",
    "kaaaayayaaaak",
    "kkkkkkkkkkkkk",
    "kdddk...kdddk",
    "kdddk...kdddk",
    ".kddk...kddk.",
    "..kk.....kk..",
  ],
  palette: { k: 0x12141c, a: 0x9aa6b8, l: 0xe8f0fa, y: 0xffce50, d: 0x6a7484 },
};

const MIXED: PixelArt = {
  rows: [
    "kkkkk...kkkkk",
    "krrrk...kbbbk",
    "krrrk...kbbbk",
    "krrrkkkkkbbbk",
    ".krkkgggkkbk.",
    "..kkkgggkkk..",
    "....kgggk....",
    "....kgggk....",
    ".....kgk.....",
    "......k......",
  ],
  palette: { k: 0x14141c, r: 0xd84038, b: 0x4a86d8, g: 0xffce50 },
};

/** One who stands alone on his square. */
const LONE: PixelArt = {
  rows: [
    "......k......",
    ".....kwk.....",
    ".....kwk.....",
    ".....kwk.....",
    ".....kwk.....",
    ".....kwk.....",
    "...kkkwkkk...",
    "...kgggggk...",
    "....kkbkk....",
    "..sskkbkkss..",
    ".ssssskssssss",
    "..sssssssss..",
  ],
  palette: { k: 0x14121c, w: 0xdfe8f4, g: 0xffce50, b: 0x8a5a2c, s: 0xb89a5c },
};

/** A coin of his master's for every head. */
const BOUNTY: PixelArt = HUD_ICONS.skull;

export const TACTIC_ICONS: Readonly<Record<TacticId, PixelArt>> = {
  granary: GRAIN,
  scouts: MENU_ICONS.eye,
  bounty: BOUNTY,
  tent: MENU_ICONS.tent,
  brace: PASSIVE_ICONS.armory,
  drill: PASSIVE_ICONS.drill,
  horn: PASSIVE_ICONS.warhorn,
  rise: MENU_ICONS.flag,
  veterans: VETERAN,
  mixed: MIXED,
  escort: GUARD_SHIELD,
  lone: LONE,
  salve: PASSIVE_ICONS.medic,
};
