import type { GiftId, PrizeId, VowId } from "./arena";
import { HUD_ICONS, type PixelArt } from "./icons";
import { PASSIVE_ICONS } from "./loadoutIcons";
import { MENU_ICONS } from "./menuIcons";
import { OMEN_ICONS } from "./omenIcons";

const OUTLINE = 0x140d08;

/** 鏡中擂台: a round mirror of bronze, with somebody in it. */
export const ARENA_ICON: PixelArt = {
  rows: [
    "....kkkkk....",
    "..kkyyyyokk..",
    ".kyykkkkkook.",
    ".kykggggbkok.",
    "kykgggwgbbkok",
    "kykggwwwbbkok",
    "kykgggwbbbkok",
    "kykgwwwwwbkok",
    "kykgbwwwbbkdk",
    ".kokbwbwbkdk.",
    ".kookkkkkddk.",
    "..kkooodddkk.",
    "....kkkkk....",
  ],
  palette: { k: OUTLINE, y: 0xffdf8a, o: 0xc8862c, d: 0x7a4c14, g: 0x9fd0d8, b: 0x4a7a94, w: 0x14202c },
};

/** 桂葉: one for every vow that was kept. */
export const LAUREL_ICON: PixelArt = {
  rows: [
    ".......kkk.",
    ".....kkgdk.",
    "...kkgggdk.",
    "..kgggwgdk.",
    ".kgggwggdk.",
    ".kggwggdk..",
    ".kgwgggdk..",
    ".kwggddk...",
    ".kykkkk....",
    "kyk........",
    "kk.........",
  ],
  palette: { k: OUTLINE, g: 0x8fd060, w: 0xe0ffb0, d: 0x4a8a34, y: 0xc8a050 },
};

/** The crown of whoever holds the ring. */
export const CROWN_OF_LAUREL: PixelArt = {
  rows: [
    "kk...kkk...kk",
    "kgk.kgygk.kgk",
    "kggkkkkkkkggk",
    "kdggk...kggdk",
    ".kkggk.kggkk.",
    "kggkk...kkggk",
    "kdggk...kggdk",
    ".kkggk.kggkk.",
    "..kdggkggdk..",
    "...kkgyrkk...",
    ".....krk.....",
    "....kr.rk....",
  ],
  palette: { k: OUTLINE, g: 0x9ad860, d: 0x4a8a34, y: 0xffe080, r: 0xc8382a },
};

/** A mask for either half: the shades that watch. */
export const CROWD_ICON: PixelArt = {
  rows: [
    "k.k.k...k.k.k",
    "kwkwk...kwkwk",
    ".kwwkkkkkwwk.",
    ".kwwkvvvkwwk.",
    "..kkvvvvvkk..",
    "..kvvkvkvvk..",
    "..kvvvvvvvk..",
    "...kvkkkvk...",
    ".kkkkvvvkkkk.",
    "kvvvvvvvvvvvk",
    "kvvvvvvvvvvvk",
    "kkkkkkkkkkkkk",
  ],
  palette: { k: OUTLINE, v: 0x8a7ac0, w: 0xffe0b0 },
};

/** Without a drop: an empty flask, crossed out. */
const DRY: PixelArt = {
  rows: [
    "....kkkk..r",
    "....kbbk.rr",
    "....kggkrr.",
    "....kgkrr..",
    "...kggrrk..",
    "..kggrrggk.",
    ".kggrrggwgk",
    ".kgrrggggwk",
    ".krrgggggwk",
    "rrkggggggk.",
    "r..kkkkkk..",
  ],
  palette: { k: OUTLINE, b: 0xb07a40, g: 0x9ab0b8, w: 0xe8f4f8, r: 0xe03a30 },
};

/** No torches: one with an ashen flame, crossed out. */
const DARK: PixelArt = {
  rows: [
    "....kk....r",
    "...kgk...rr",
    "..kggk..rr.",
    "..kgwgkrr..",
    "..kgwwrrk..",
    "..kkkrrkk..",
    "..kdrrddk..",
    "..krrddkk..",
    "..rrbbbk...",
    ".rrkbbbk...",
    "rr..kbk....",
    "r...kkk....",
  ],
  palette: { k: OUTLINE, g: 0x8890aa, w: 0xd4dcec, d: 0x6c6070, b: 0xa8703c, r: 0xe03a30 },
};

/** The floor draws in from all sides. */
const NARROW: PixelArt = {
  rows: [
    "r....k....r",
    "rr..kwk..rr",
    "rrr.kwk.rrr",
    "...kwwwk...",
    ".kkwyyywkk.",
    "kwwwyyywwwk",
    ".kkwyyywkk.",
    "...kwwwk...",
    "rrr.kwk.rrr",
    "rr..kwk..rr",
    "r....k....r",
  ],
  palette: { k: OUTLINE, w: 0xb8a888, y: 0xffdf8a, r: 0xe05a3a },
};

export const VOW_ICONS: Readonly<Record<VowId, PixelArt>> = {
  alone: { ...MENU_ICONS.figure, palette: { f: 0xe8dcc0 } },
  dry: DRY,
  dark: DARK,
  narrow: NARROW,
  twins: OMEN_ICONS.twins,
};

/** 將星: a star of gold. */
const STAR: PixelArt = {
  rows: [
    ".....k.....",
    "....kyk....",
    "....kyk....",
    "kkkkyyykkkk",
    "kyyyywyyyok",
    ".kyywwyyok.",
    "..kyyyyok..",
    "..kyyyook..",
    ".kyyokyook.",
    ".kook.kook.",
    "kkk.....kkk",
  ],
  palette: { k: OUTLINE, y: 0xffd650, w: 0xfffbe0, o: 0xc8862c },
};

/** A chest with its lid up. */
const CHEST: PixelArt = {
  rows: [
    ".kkkkkkkkk.",
    "kbbbyyybbbk",
    "kbbbyyybbbk",
    "kkkkkkkkkkk",
    "kwwwwwwwwwk",
    "kkkkyyykkkk",
    "kbbbykybbbk",
    "kbbbyyybbbk",
    "kdddddddddk",
    "kkkkkkkkkkk",
  ],
  palette: { k: OUTLINE, b: 0xa8642c, d: 0x6a3a14, y: 0xffd650, w: 0xfff2b0 },
};

/** A roast on its bone. */
const ROAST: PixelArt = {
  rows: [
    "...kkkkk...",
    "..krrrrrk..",
    ".krrhhrrrk.",
    ".krhhrrrrk.",
    ".krrrrrrdk.",
    ".krrrrrddk.",
    "..krrdddk..",
    "...kkkwk...",
    ".....kwwk..",
    ".....kwkwk.",
    "......k.k..",
  ],
  palette: { k: OUTLINE, r: 0xc8642c, h: 0xffb070, d: 0x8a3a18, w: 0xf4ead0 },
};

/** A horn that tells of the hero. */
const HERALD: PixelArt = {
  rows: [
    "........kk..",
    "......kkyk..",
    "....kkyyyk..",
    "kkkkyyyywyk.",
    "kyyyyyywwyk.",
    "kooooooywyk.",
    "kkkkooooyok.",
    ".kr.kkoook..",
    ".krrk.kkok..",
    ".krrrk..kk..",
    ".krkrk......",
    "..k.k.......",
  ],
  palette: { k: OUTLINE, y: 0xffd650, w: 0xfffbe0, o: 0xc8862c, r: 0xc8382a },
};

export const PRIZE_ICONS: Readonly<Record<PrizeId, PixelArt>> = {
  skill: MENU_ICONS.scroll,
  recruit: MENU_ICONS.flag,
  chest: CHEST,
  star: STAR,
  feast: ROAST,
  fame: HERALD,
};

/** 靈果: a peach with its leaf. */
const PEACH: PixelArt = {
  rows: [
    ".....kkkk..",
    "....kgggk..",
    "...kkggk...",
    "..kppkkpk..",
    ".kpwppdppk.",
    "kpwpppdpppk",
    "kpwpppdpppk",
    "kpppppdppok",
    ".kpppdppok.",
    "..kpdpook..",
    "...kkkkk...",
  ],
  palette: { k: OUTLINE, p: 0xff9a90, w: 0xffe0d0, d: 0xd8506a, o: 0xf07050, g: 0x7ac050 },
};

/** 花環. */
const GARLAND: PixelArt = {
  rows: [
    "...krrkk...",
    "..krrkyyk..",
    ".kggk.kyyk.",
    "kbbk...kggk",
    "kbbk...krrk",
    "kkk.....kkk",
    "kyyk...kbbk",
    "kyyk...kbbk",
    ".kggk.kggk.",
    "..krrkyyk..",
    "...krkyk...",
  ],
  palette: { k: OUTLINE, r: 0xff6a7a, y: 0xffe080, b: 0x7ac0ff, g: 0x7ad060 },
};

/** 漁網. */
const NET: PixelArt = {
  rows: [
    "ykykkkkkyky",
    ".kwkwkwkwk.",
    ".wkwkwkwkw.",
    ".kwkwkwkwk.",
    ".wkwkwkwkw.",
    ".kwkwkwkwk.",
    "..wkwkwkw..",
    "..kwkwkwk..",
    "...wkwkw...",
    "...ykyky...",
  ],
  palette: { k: OUTLINE, w: 0xd8c8a0, y: 0x9a9aa8 },
};

export const GIFT_ICONS: Readonly<Record<GiftId, PixelArt>> = {
  fruit: PEACH,
  garland: GARLAND,
  drum: PASSIVE_ICONS.warhorn,
  net: NET,
  cup: MENU_ICONS.trophy,
};

/** Whom one fights alone, and whom with somebody at his side. */
export const TIER_ICONS = {
  minor: HUD_ICONS.skull,
  master: HUD_ICONS.crown,
  self: ARENA_ICON,
} as const;
