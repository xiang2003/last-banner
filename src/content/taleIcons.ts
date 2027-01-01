import type { HeroId } from "./heroes";
import type { PixelArt } from "./icons";

const OUTLINE = 0x140d08;

/** 英雄外傳: an open book with a red ribbon in it. */
export const TALES_ICON: PixelArt = {
  rows: [
    ".kkkkk.kkkkk.",
    "kpppppkpppppk",
    "kpiiipkprripk",
    "kpppppkprrppk",
    "kpiiipkprripk",
    "kpppppkprrppk",
    "kpiiipkprripk",
    "kpppppkpprppk",
    "kpiippkpiiipk",
    "kbpppbkbpppbk",
    "kbbbbbbbbbbbk",
    ".kkkkkkkkkkk.",
  ],
  palette: { k: OUTLINE, p: 0xf2e2b8, i: 0xa08a60, r: 0xd03a30, b: 0x8a5428 },
};

const BRIDGE: PixelArt = {
  rows: [
    "k...........k",
    "kk.........kk",
    "kok.......kok",
    "kokrr...rrkok",
    "kokkkrrrkkkok",
    "kwwwwwkwwwwwk",
    "kwdwdwk.wdwdk",
    "kkkkkk..kkkkk",
    "kk.........kk",
    "bbbwbbbbwbbbb",
    "bwbbbbwbbbbwb",
    "bbbbwbbbbwbbb",
  ],
  palette: { k: OUTLINE, o: 0xb07a40, r: 0xe0c070, w: 0xc8905a, d: 0x7a4c24, b: 0x3a6a94 },
};

const LAMP: PixelArt = {
  rows: [
    "......k......",
    ".....kyk.....",
    "....kyyk.....",
    "....kywyk....",
    "...kyywyk....",
    "...kywwyk....",
    "....kyyk.....",
    "..kkkkkkkk...",
    "..kbbbbbbk...",
    "...kbbbbk....",
    "....kssk.....",
    "....kssk.....",
    "...ksssk.....",
    "..kkkkkkkk...",
  ],
  palette: { k: OUTLINE, y: 0xffb040, w: 0xfff0b0, b: 0x6a6070, s: 0x9a92a4 },
};

const FLASH: PixelArt = {
  rows: [
    "...........kk",
    "..........kwk",
    ".........kwsk",
    "........kwsk.",
    "y......kwsk..",
    ".yy...kwsk...",
    "...yykwsk....",
    "..kkywwk.....",
    "..kgksyy.....",
    "...kgk..yy...",
    "..kdkgk...yy.",
    ".kdk.kk.....y",
    "kkk..........",
  ],
  palette: { k: OUTLINE, w: 0xf4faff, s: 0xa8b8cc, y: 0xffd860, g: 0xc8983a, d: 0x7a4a28 },
};

const ANVIL: PixelArt = {
  rows: [
    ".....f...f...",
    "...f..yy...f.",
    "....fywyf....",
    ".....yyy.....",
    "kkkkkkkkkkkk.",
    "ksssssssssssk",
    ".kkdsssssdkk.",
    "...kkdsdk....",
    "....kdsdk....",
    "...kdsssdk...",
    "..kdsssssdk..",
    "..kkkkkkkkk..",
  ],
  palette: { k: OUTLINE, s: 0x9aa6b8, d: 0x5c6678, y: 0xffb040, w: 0xfff4c0, f: 0xff6a28 },
};

const FLAG: PixelArt = {
  rows: [
    ".kk..........",
    "kyyk.kkkk....",
    ".kwkkrrrrkkk.",
    ".kwkrrwrrrrrk",
    ".kwkrwwwrrrk.",
    ".kwkrrwrrrk..",
    ".kwkrrrrrrrk.",
    ".kwkkkrrrrrrk",
    ".kwk..kkkkkk.",
    ".kwk.........",
    "nkwknnn.nnn..",
    "nnnnnnnnnnnnn",
  ],
  palette: { k: OUTLINE, y: 0xffd860, w: 0xa87440, r: 0xd03a30, n: 0xe8f2ff },
};

const GRAVE: PixelArt = {
  rows: [
    "....kkkkk....",
    "...ksssssk...",
    "..kssssssdk..",
    "..ksskksssk..",
    "..kskkkkssk..",
    "..ksskksdsk..",
    "..ksskksssk..",
    "..kssssssdk..",
    "g.kssssdssk.g",
    "ggksssssssgg.",
    "eeegeeeeeegee",
    ".eeeeeeeeeee.",
  ],
  palette: { k: OUTLINE, s: 0x8c94a4, d: 0x626a7c, g: 0x59ffd0, e: 0x4a3a34 },
};

const DICE: PixelArt = {
  rows: [
    "..kkkkkkk....",
    ".kwwwwwwwk...",
    "kwrwwwwrwwk..",
    "kwwwwwwwwsk..",
    "kwwwwrwwwsk..",
    "kwwwwwwwwsk..",
    "kwrwwwwrwkkk.",
    "kswwwwwwkyyyk",
    ".ksssssskyoyk",
    "..kkkkkkkyyyk",
    "........kokok",
    ".........kkk.",
  ],
  palette: { k: OUTLINE, w: 0xfaf0dc, s: 0xc0b090, r: 0xd03a30, y: 0xffd34a, o: 0xb87a1c },
};

const FUSE: PixelArt = {
  rows: [
    "..........y..",
    ".......y.ywy.",
    ".....kk.ywwwy",
    "....krrk.ywy.",
    "....kr.k..y..",
    "..kkkrkkk....",
    ".kbbbbbbbk...",
    ".kiiiiiiik...",
    "kbbhbbbbbbk..",
    "kbbhbbbbbbk..",
    ".kiiiiiiik...",
    ".kbbbbbbbk...",
    "..kkkkkkk....",
  ],
  palette: { k: OUTLINE, r: 0xd8c080, y: 0xffb030, w: 0xfff4c0, b: 0x9a5c2c, h: 0xc88a4c, i: 0x565a66 },
};

const FLOWER: PixelArt = {
  rows: [
    "....kkkkk....",
    "...kpppppk...",
    ".kkkppwppkkk.",
    "kpppkpwpkpppk",
    "kppwpkykpwppk",
    "kpwwwyoywwwpk",
    "kppwpkykpwppk",
    "kpppkpwpkpppk",
    ".kkkppwppkkk.",
    "...kpppppk...",
    "....kkkkk....",
  ],
  palette: { k: OUTLINE, p: 0xff7aa8, w: 0xffd0e0, y: 0xffd860, o: 0xe08a20 },
};

const STONES: PixelArt = {
  rows: [
    "......k......",
    ".....krk.....",
    "....krrrk....",
    "....kkkkk....",
    ".k.........k.",
    "kyk...w...kbk",
    "yyyk.www.kbbb",
    "kkkk..w..kkkk",
    "..k.......k..",
    ".kgk.....kvk.",
    "kgggk...kvvvk",
    "kkkkk...kkkkk",
  ],
  palette: { k: OUTLINE, r: 0xff7a6a, y: 0xffd34a, b: 0x6ab8ff, g: 0x7ae08a, v: 0xc89aff, w: 0xffffff },
};

/** The sign of every hero's story. */
export const TALE_ICONS: Readonly<Record<HeroId, PixelArt>> = {
  commander: BRIDGE,
  paladin: LAMP,
  blademaster: FLASH,
  thane: ANVIL,
  banner: FLAG,
  lich: GRAVE,
  gambler: DICE,
  sapper: FUSE,
  dancer: FLOWER,
  harpist: STONES,
};

/** 再一把: a purse that is tied up, … */
export const PLATE_TAKE: PixelArt = {
  rows: [
    "....kk.kk....",
    "...kbbkbbk...",
    "....kbbbk....",
    "...kyyyyyk...",
    "....kbbbk....",
    "...kbbbbbk...",
    "..kbbyyybbk..",
    ".kbbyokoybbk.",
    ".kbbyyoyybbk.",
    ".kbbyokoybbk.",
    ".kbbbyyybbbk.",
    "..kbbbbbbbk..",
    "...kkkkkkk...",
  ],
  palette: { k: OUTLINE, b: 0xa86a34, y: 0xffd34a, o: 0xb87a1c },
};

/** … and the dice. */
export const PLATE_AGAIN: PixelArt = DICE;
