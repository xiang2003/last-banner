import { GIFT_ICONS } from "./arenaIcons";
import { BANNER_ICONS } from "./bannerIcons";
import { BLESSING_ICONS } from "./cardIcons";
import { SIGN_ICONS } from "./denIcons";
import type { SceneId } from "./fates";
import { FESTIVAL_ICONS } from "./festivalIcons";
import { MATERIAL_ICONS } from "./gearIcons";
import { FLAME_ICON, HUD_ICONS, type PixelArt } from "./icons";
import { PASSIVE_ICONS, WEAPON_ICONS } from "./loadoutIcons";
import { HORNS_ICON, SWORDS_ICON } from "./marchIcons";
import { MENU_ICONS } from "./menuIcons";
import { OMEN_ICONS } from "./omenIcons";
import { BAG_ICONS, PLOY_ICONS } from "./ployIcons";
import { SCHOOL_ICONS } from "./schoolIcons";

const OUTLINE = 0x2c1a24;

/** Hands up, and something white in one of them. */
const WHITE_FLAG: PixelArt = {
  rows: [
    ".kkkkk......",
    ".kwwwwkkkk..",
    ".kwwwwwwwwk.",
    ".kwwswwwwwk.",
    ".kwwwwwswwk.",
    ".kwwwwwwwwk.",
    ".kwkkkwwwwk.",
    ".kpk..kkkk..",
    ".kpk........",
    ".kpk........",
    ".kpk........",
    ".kkk........",
  ],
  palette: { k: OUTLINE, w: 0xf6f0e2, s: 0xc8bfae, p: 0x9a6a38 },
};

/** A blade standing in the ground. */
const PLANTED_SWORD: PixelArt = {
  rows: [
    "....kkk....",
    "....kok....",
    "....krk....",
    "....krk....",
    ".kkkkkkkkk.",
    ".kyyyyyyyk.",
    ".kkkkkkkkk.",
    "...kwskk...",
    "...kwsk....",
    "...kwsk....",
    "...kwsk....",
    "..kkwskk...",
    ".kgggeegk..",
    "kgeggggeegk",
    "kkkkkkkkkkk",
  ],
  palette: {
    k: OUTLINE,
    o: 0xffd060,
    r: 0xa8362c,
    y: 0xe0aa40,
    w: 0xf2f6fc,
    s: 0x9aa6bc,
    g: 0x7a5a3c,
    e: 0x5c4030,
  },
};

/** The last seed there is, already looking up. */
const SEEDLING: PixelArt = {
  rows: [
    "..kkk...kkk..",
    ".kgglk.kglgk.",
    "kgllggkgglllk",
    ".kgggglgggggk",
    "..kkkgggkkkk.",
    ".....kgk.....",
    ".....kgk.....",
    "....kkgkk....",
    "..kkbbgbbkk..",
    ".kbbbbbbbbbk.",
    "kbbdbbbbdbbbk",
    "kkkkkkkkkkkkk",
  ],
  palette: { k: OUTLINE, g: 0x6fae48, l: 0xb0e070, b: 0x7a5236, d: 0x5a3a28 },
};

/** A letter whose seal nobody has broken. */
const LETTER: PixelArt = {
  rows: [
    "kkkkkkkkkkkkk",
    "kwwwwwwwwwwwk",
    "kswwwwwwwwwsk",
    "kwswwwwwwwswk",
    "kwwswwwwwswwk",
    "kwwwsrrrswwwk",
    "kwwwwrhrwwwwk",
    "kwwwwrrrwwwwk",
    "kwwwwwwwwwwwk",
    "kkkkkkkkkkkkk",
  ],
  palette: { k: OUTLINE, w: 0xf2e6c4, s: 0xc4ae84, r: 0xb0302a, h: 0xe8685a },
};

/** The light of an inn, seen from the road. */
const LIT_WINDOW: PixelArt = {
  rows: [
    ".kkkkkkkkkkk.",
    "krrrrrrrrrrrk",
    "krrrrrrrrrrrk",
    "kkkkkkkkkkkkk",
    ".kbbbbbbbbbk.",
    ".kbyyybyyybk.",
    ".kbyhybyhybk.",
    ".kbyyybyyybk.",
    ".kbbbbbbbbbk.",
    ".kbyyybyyybk.",
    ".kbyhybyhybk.",
    ".kbbbbbbbbbk.",
    ".kkkkkkkkkkk.",
  ],
  palette: { k: OUTLINE, r: 0x9a4632, b: 0x6e4a30, y: 0xffc850, h: 0xfff2b0 },
};

/** What each scene of 奇遇 is known by, once one has come close. */
export const SCENE_ICONS: Readonly<Record<SceneId, PixelArt>> = {
  bridge: FESTIVAL_ICONS.bridge,
  grave: PLANTED_SWORD,
  deserter: WHITE_FLAG,
  gamblers: MENU_ICONS.dice,
  beast: HORNS_ICON,
  village: FLAME_ICON,
  seer: MENU_ICONS.eye,
  twin: OMEN_ICONS.mirror,
  seed: SEEDLING,
  flag: BANNER_ICONS.banner,
  ferry: FESTIVAL_ICONS.boats,
  inn: LIT_WINDOW,
  star: OMEN_ICONS.meteors,
  lantern: FESTIVAL_ICONS.lanterns,
  forge: MENU_ICONS.anvil,
  statues: OMEN_ICONS.statues,
  courier: LETTER,
  shrine: BLESSING_ICONS.manyHands,
};

/** …and what one can do about it ("scene/choice"). */
export const WAY_ICONS: Readonly<Record<string, PixelArt>> = {
  "bridge/wade": PASSIVE_ICONS.swift,
  "bridge/mend": MATERIAL_ICONS.hammer,
  "bridge/ford": SWORDS_ICON,
  "grave/pull": PLANTED_SWORD,
  "grave/earth": FESTIVAL_ICONS.blossom,
  "deserter/keep": MENU_ICONS.tent,
  "deserter/free": MENU_ICONS.gallop,
  "gamblers/stake": MENU_ICONS.dice,
  "gamblers/watch": MENU_ICONS.eye,
  "gamblers/flip": SIGN_ICONS.fist,
  "beast/free": PLOY_ICONS.chain,
  "beast/horn": HORNS_ICON,
  "village/save": BAG_ICONS.douse,
  "village/pass": FLAME_ICON,
  "seer/draw": MENU_ICONS.scroll,
  "seer/ask": HUD_ICONS.skull,
  "twin/swap": OMEN_ICONS.twins,
  "twin/drag": BLESSING_ICONS.manyHands,
  "seed/plant": SEEDLING,
  "seed/boil": GIFT_ICONS.cup,
  "flag/carry": BANNER_ICONS.banner,
  "flag/turn": PLOY_ICONS.feint,
  "ferry/years": BLESSING_ICONS.hourglass,
  "ferry/row": FESTIVAL_ICONS.boats,
  "inn/sleep": MENU_ICONS.moon,
  "inn/tale": MENU_ICONS.painting,
  "inn/round": SCHOOL_ICONS.feast,
  "star/chip": MATERIAL_ICONS.iron,
  "star/touch": BLESSING_ICONS.starCall,
  "lantern/wait": BLESSING_ICONS.lamp,
  "lantern/home": SWORDS_ICON,
  "forge/blade": WEAPON_ICONS.whirl,
  "forge/mail": PASSIVE_ICONS.armor,
  "forge/scrap": MATERIAL_ICONS.iron,
  "statues/left": OMEN_ICONS.statues,
  "statues/middle": OMEN_ICONS.statues,
  "statues/right": OMEN_ICONS.statues,
  "courier/read": LETTER,
  "courier/swap": PLOY_ICONS.feint,
  "shrine/eat": GIFT_ICONS.cup,
  "shrine/mend": BLESSING_ICONS.manyHands,
};
