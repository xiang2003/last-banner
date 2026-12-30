import { STAT_ICONS, TURN_ICONS } from "./affixIcons";
import { BOOST_ICONS, CURSE_ICONS } from "./cardIcons";
import type { PixelArt } from "./icons";
import { PASSIVE_ICONS } from "./loadoutIcons";
import { MENU_ICONS, recoloured } from "./menuIcons";
import { OMEN_ICONS } from "./omenIcons";
import { PLOY_ICONS } from "./ployIcons";
import type { ArtId, CardId, EdictId, RoleId } from "./throne";

const OUTLINE = 0x120a18;

/** 換你當魔王: an empty throne that looks back. */
export const THRONE_ICON: PixelArt = {
  rows: [
    "k...........k",
    "kk...kkk...kk",
    "kyk.kypyk.kyk",
    "kdykkyyykkydk",
    ".kdyvvvvvydk.",
    "..kyvwvwvyk..",
    "..kyvvvvvyk..",
    "..kyuvvvuyk..",
    "kkkyyyyyyykkk",
    "kykuvvvvvukyk",
    "kykduuuuudkyk",
    "kkkdddddddkkk",
    "..kdk...kdk..",
    "..kkk...kkk..",
  ],
  palette: {
    k: OUTLINE,
    y: 0xf0c050,
    d: 0x9a6420,
    v: 0x8a3cc8,
    u: 0x54208a,
    w: 0xffe0a0,
    p: 0xe08aff,
  },
};

/** 魔氣: a drop of it. */
export const POWER_ICON: PixelArt = {
  rows: [
    "....k....",
    "...kvk...",
    "...kvk...",
    "..kvvvk..",
    ".kvvpvvk.",
    ".kvpppvk.",
    "kvvpwpvvk",
    "kvvpwwpvk",
    "kuvvpppvk",
    ".kuvvvvk.",
    "..kkkkk..",
  ],
  palette: { k: OUTLINE, v: 0xa04ce8, u: 0x5a2496, p: 0xd890ff, w: 0xffffff },
};

/** What the night runs toward. */
export const SUN_ICON = recoloured(OMEN_ICONS.eclipse, { k: 0xffe89a, o: 0xfff6d0 });

const VESSEL_ICON: PixelArt = {
  rows: [
    "...kkkkkkk...",
    "...kyyyyyk...",
    "....kyyyk....",
    "...kyyyyyk...",
    "..kvvvvvvvk..",
    ".kvvpvvvvvuk.",
    ".kvpwpvvvvuk.",
    ".kvvpvvvvvuk.",
    ".kvvvvvvvvuk.",
    ".kvvvvvvvuuk.",
    "..kvvvvuuuk..",
    "...kyyyyyk...",
    "...kkkkkkk...",
  ],
  palette: { k: OUTLINE, y: 0xe8b84a, v: 0xa04ce8, u: 0x5a2496, p: 0xd890ff, w: 0xffffff },
};

const SNARE_ICON: PixelArt = {
  rows: [
    "....kkkkk....",
    "..kkssssskk..",
    ".ksskwkwkssk.",
    ".kskkwkwkksk.",
    "kswwkbbbkwwsk",
    "kskkbbbbbkksk",
    "kswwkbobkwwsk",
    "kskkbbbbbkksk",
    "kdwwkbbbkwwdk",
    ".kdkkwkwkkdk.",
    ".kddkwkwkddk.",
    "..kkdddddkk..",
    "....kkkkk....",
  ],
  palette: { k: OUTLINE, s: 0xa8a4b8, d: 0x6a6478, w: 0xffffff, b: 0x2a1238, o: 0xd890ff },
};

const MIMIC_ICON: PixelArt = {
  rows: [
    "..kkkkkkkkk..",
    ".kbbbbbbbbbk.",
    "kbbyybbbyybbk",
    "kbbbbbbbbbbbk",
    "kgggggggggggk",
    "kwkwkwkwkwkwk",
    "krkrkrkrkrkrk",
    "krrrrrrrrrrrk",
    "kwkwkwkwkwkwk",
    "kgggggggggggk",
    "kbbbbbbbbbbbk",
    "kdddddddddddk",
    ".kkkkkkkkkkk.",
  ],
  palette: {
    k: OUTLINE,
    b: 0x9a5a28,
    d: 0x5e3414,
    g: 0xffc84a,
    y: 0xf0ff70,
    w: 0xffffff,
    r: 0xa82858,
  },
};

/** What the player sees over a chest that is none. */
export const FANGS: PixelArt = {
  rows: ["kkkkkkkkkkk", "kwkwkwkwkwk", "krkrkrkrkrk", "krrrrrrrrrk", "kwkwkwkwkwk", "kkkkkkkkkkk"],
  palette: { k: OUTLINE, w: 0xffffff, r: 0xb8308a },
};

/** Over the hero's head: the one all this is for. */
export const PREY_ARROW: PixelArt = {
  rows: [
    "kkkkkkkkkkkkk",
    "kwwwwwwwwwwwk",
    "kgggggggggggk",
    ".kgggggggggk.",
    "..kgggggggk..",
    "...kgggggk...",
    "....kgggk....",
    ".....kgk.....",
    "......k......",
  ],
  palette: { k: 0x2a1600, w: 0xffffff, g: 0xffd24a },
};

/** Over the master, while he is there in person. */
export const MASTER_ARROW: PixelArt = {
  rows: PREY_ARROW.rows,
  palette: { k: OUTLINE, w: 0xf4d8ff, g: 0xb060f0 },
};

export const ART_ICONS: Readonly<Record<ArtId, PixelArt>> = {
  graves: {
    rows: [
      "...kkkkk.....",
      "..kssssdk....",
      ".kssssssdk...",
      ".ksskkssdk...",
      ".kssssssdk.k.",
      ".ksskkssdkkbk",
      ".kssssssdkbbk",
      ".kssssssdkbk.",
      ".kssssssdkbk.",
      "kkkkkkkkkkbkk",
      "keeeeeeekebek",
      "keekeeeeeeeek",
      ".kkkkkkkkkkk.",
    ],
    palette: { k: OUTLINE, s: 0x9a96aa, d: 0x625e74, b: 0xf2ecd0, e: 0x5e4a3c },
  },
  fissure: {
    rows: [
      "......kk.....",
      ".....kook....",
      "....kooyk....",
      "....koyyok...",
      "...kooywok...",
      "...koywwyok..",
      "..kooywwyook.",
      "..koyywwyyok.",
      "kkkkkywwykkkk",
      "keeekkwwkkeek",
      "keeeekwykeeek",
      "keeeeekykeeek",
      ".kkkkkkkkkkk.",
    ],
    palette: { k: OUTLINE, o: 0xe8601c, y: 0xffb43c, w: 0xfff2b0, e: 0x5a3428 },
  },
  mire: {
    rows: [
      "....kk.......",
      "...kggk..kk..",
      "...kgwk.kggk.",
      "....kk..kgwk.",
      ".....k...kk..",
      "....kgk......",
      "..kkkkkkkkk..",
      ".kgggggggggk.",
      "kggllggggllgk",
      "kglggggglgggk",
      ".kddggggggdk.",
      "..kkdddddkk..",
      "....kkkkk....",
    ],
    palette: { k: OUTLINE, g: 0x7ac23c, l: 0xc4f070, d: 0x47762a, w: 0xf2ffc8 },
  },
  judgement: {
    rows: [
      "...kywwwyk...",
      "...kywwwyk...",
      "...kywwwyk...",
      "...kywwwyk...",
      ".k.kywwwyk.k.",
      "kykkywwwykkyk",
      ".kkkywwwykkk.",
      "...kywwwyk...",
      "...kywwwyk...",
      ".kkyywwwyykk.",
      "kyyywwwwwyyyk",
      ".kkyyyyyyykk.",
      "...kkkkkkk...",
    ],
    palette: { k: OUTLINE, y: 0xffd45a, w: 0xffffff },
  },
  siege: {
    rows: [
      "........kkk..",
      "......kksssk.",
      "o...okssssssk",
      ".o.oksswsssdk",
      "..o.kswssssdk",
      "...okssssssdk",
      "o..oksssssddk",
      ".o..ksssdddk.",
      "..o.okkdddk..",
      "...o.okkkk...",
      ".kkk.....kk..",
      "keeekkkkkeek.",
      ".kkkkkkkkkkk.",
    ],
    palette: { k: OUTLINE, s: 0xaaa2a0, d: 0x68605e, w: 0xe6e0dc, o: 0xe0a868, e: 0x5e4a3c },
  },
  thorns: {
    rows: [
      "...k.kkk.k...",
      "..kgkgggkgk..",
      ".kggggkggggk.",
      "kkgkkk.kkkgkk",
      ".kgk.....kgk.",
      "kggk.....kggk",
      ".kgk..w..kgk.",
      "kggk.....kggk",
      ".kgk.....kgk.",
      "kkggk...kggkk",
      ".kgggk.kgggk.",
      "..kgk...kgk..",
      "...k.....k...",
    ],
    palette: { k: OUTLINE, g: 0x5aa03c, w: 0xffe48a },
  },
  hail: {
    rows: [
      "kkk.....kkk..",
      "kwbk...kwbbk.",
      "kwbbk..kwbbk.",
      ".kwbk..kwbbk.",
      ".kwbk...kwbk.",
      "..kk.kkkkwbk.",
      "....kwbbkkk..",
      "....kwbbk....",
      "....kwbbk.k..",
      ".k...kwbkkwk.",
      "kwk..kwbkkkwk",
      ".kkk..kk..kk.",
      "kbbbkkkkkbbbk",
    ],
    palette: { k: OUTLINE, w: 0xffffff, b: 0x7ac0f0 },
  },
};

/** The cards that are nobody's face (絕活 has that of its land). */
export const CARD_ICONS: Readonly<Record<Exclude<CardId, RoleId | "art">, PixelArt>> = {
  snare: SNARE_ICON,
  mimic: MIMIC_ICON,
  drum: BOOST_ICONS.warDrum,
  seal: OMEN_ICONS.silence,
  gate: PLOY_ICONS.gate,
  chain: PLOY_ICONS.chain,
  feint: PLOY_ICONS.feint,
};

export const EDICT_ICONS: Readonly<Record<EdictId, PixelArt>> = {
  march: PASSIVE_ICONS.swift,
  blades: PASSIVE_ICONS.keen,
  hides: PASSIVE_ICONS.vigor,
  crowd: CURSE_ICONS.horde,
  burst: TURN_ICONS.burst,
  famine: CURSE_ICONS.wither,
  spring: POWER_ICON,
  thrift: TURN_ICONS.gold,
  blood: PASSIVE_ICONS.lifesteal,
  close: STAT_ICONS.grasp,
  quiver: TURN_ICONS.volley,
  longNight: MENU_ICONS.moon,
  deep: SNARE_ICON,
  vessel: VESSEL_ICON,
};
