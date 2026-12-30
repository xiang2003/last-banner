import { type Affix, type HoneId, type QuirkId, type StatId, type TurnId } from "./affixes";
import { SOLDIERS } from "./army";
import { SYNERGY_ICONS, type PixelArt } from "./icons";
import { PASSIVE_ICONS, WEAPON_ICONS } from "./loadoutIcons";
import { MENU_ICONS, recoloured } from "./menuIcons";

/** The pictures of 詞墜: what a line is about, and what it does, before a word of it is read. */

const OUTLINE = 0x140d08;

/** A sword held up: damage. */
const MIGHT: PixelArt = {
  rows: [
    ".....k.....",
    "....kwk....",
    "....kwk....",
    "....kwk....",
    "....kwk....",
    ".k..kwk..k.",
    "kykkkwkkkyk",
    "kyyyyyyyyyk",
    ".kkkkbkkkk.",
    "....kbk....",
    "....kyk....",
    "....kkk....",
  ],
  palette: { k: OUTLINE, w: 0xe8eef6, y: 0xf2c84a, b: 0x8a5a2a },
};

/** Each 質變 in the colour its skill takes on (render/turnTones.ts). */
export const TURN_ICONS: Readonly<Record<TurnId, PixelArt>> = {
  // Spikes of ice.
  frost: {
    rows: [
      ".....k.....",
      "....kwk....",
      "....kwk..k.",
      ".k..kwck.kw",
      "kwk.kwck.kw",
      "kwk.kwckkwc",
      "kwckkwckkwc",
      "kwckwwcckwc",
      ".kwcwwccwck",
      ".kwccwcccck",
      "..kkkkkkkk.",
    ],
    palette: { k: OUTLINE, w: 0xe8fbff, c: 0x62c4f8 },
  },
  // A cloud, and what falls out of it.
  storm: {
    rows: [
      "..kkkkkk...",
      ".kbbbbbbkk.",
      "kbbbbbbbbbk",
      "kddddddddk.",
      ".kkkkkyykk.",
      "....kyyk...",
      "...kyyk....",
      "..kyyyyyk..",
      "...kkyyk...",
      "...kyyk....",
      "...kkk.....",
    ],
    palette: { k: OUTLINE, b: 0xb46cc8, d: 0x7c1c98, y: 0xffd2ff },
  },
  // Ground on fire.
  blaze: {
    rows: [
      "....k......",
      "...kok..k..",
      "...kook.kk.",
      ".k.koook.ok",
      "kokkoyokook",
      "kookoyyooyk",
      "koyooyyyoyk",
      "koyywyywyok",
      ".koywwwyok.",
      "kkkkkkkkkkk",
      ".kddkddkdk.",
    ],
    palette: { k: OUTLINE, o: 0xff6a1a, y: 0xffb43c, w: 0xfff2b4, d: 0x6a3a22 },
  },
  // A blast.
  burst: {
    rows: [
      "k....k....k",
      "pk..kpk..kp",
      ".kpkkpkkpk.",
      "..kpppppk..",
      ".kppwwwppk.",
      "kpppwwwpppk",
      ".kppwwwppk.",
      "..kpppppk..",
      ".kpkkpkkpk.",
      "pk..kpk..kp",
      "k....k....k",
    ],
    palette: { k: OUTLINE, p: 0xf04cc4, w: 0xfff0fa },
  },
  // Round and round, inward.
  vortex: {
    rows: [
      "....kkkkk..",
      "..kkvvvvvk.",
      ".kvvvkkkvvk",
      "kvvkkkkkkvk",
      "kvkkvvvkkvk",
      "kvkvvwwvkvk",
      "kvkvkkvvkvk",
      "kvvkkkvkkvk",
      ".kvvvvkkvvk",
      "..kkkkvvvk.",
      "....kkkkk..",
    ],
    palette: { k: OUTLINE, v: 0xa464ff, w: 0xeed4ff },
  },
  // A drop of blood.
  leech: {
    rows: [
      ".....k.....",
      "....krk....",
      "....krk....",
      "...krrrk...",
      "...krrrk...",
      "..krrrrrk..",
      ".krwrrrrdk.",
      ".krwrrrrdk.",
      ".krrwrrddk.",
      "..krrrddk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, r: 0xff6688, w: 0xffe0e4, d: 0xb83c5c },
  },
  // A soldier's helmet.
  legion: {
    rows: [
      "....kbk....",
      "...kbbbk...",
      "..kkbbbkk..",
      ".ksswwwssk.",
      ".kswwwwwsk.",
      ".kkkkkkkkk.",
      ".kskkskksk.",
      ".kswksksdk.",
      ".kswksksdk.",
      "..kskskdk..",
      "...kk.kk...",
    ],
    palette: { k: OUTLINE, b: 0x4a8ae8, s: 0xa9b4c6, w: 0xe8eef6, d: 0x74809a },
  },
  // Outward on all sides.
  giant: {
    rows: [
      "kkkkk.kkkkk",
      "kgggk.kgggk",
      "kggk...kggk",
      "kgkgk.kgkgk",
      "kk.kgkgk.kk",
      "....kgk....",
      "kk.kgkgk.kk",
      "kgkgk.kgkgk",
      "kggk...kggk",
      "kgggk.kgggk",
      "kkkkk.kkkkk",
    ],
    palette: { k: OUTLINE, g: 0xffc65a },
  },
  // Pearls on a string.
  volley: {
    rows: [
      ".......kkk.",
      "......kwyyk",
      "......kyyyk",
      "...kkkkyydk",
      "..kwyykkkk.",
      "..kyyyk....",
      "kkkyydk....",
      "wyykkk.....",
      "yyyk.......",
      "yydk.......",
      "kkk........",
    ],
    palette: { k: OUTLINE, y: 0x9ae0ff, w: 0xffffff, d: 0x4c98d0 },
  },
  // A coin.
  gold: {
    rows: [
      "...kkkkk...",
      ".kkyyyyykk.",
      ".kywwyyydk.",
      "kywyyyyyydk",
      "kywyddyyydk",
      "kyyyddyyydk",
      "kyyyddyyydk",
      "kyyyyyyyydk",
      ".kyyyyyydk.",
      ".kkdddddkk.",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, y: 0xf5b62c, w: 0xfff6c8, d: 0xa06c10 },
  },
};

export const STAT_ICONS: Readonly<Record<StatId, PixelArt>> = {
  power: MIGHT,
  haste: PASSIVE_ICONS.haste,
  reach: PASSIVE_ICONS.area,
  keen: PASSIVE_ICONS.keen,
  life: PASSIVE_ICONS.vigor,
  guard: PASSIVE_ICONS.armor,
  pace: PASSIVE_ICONS.swift,
  troops: PASSIVE_ICONS.drill,
  stout: PASSIVE_ICONS.armory,
  grasp: PASSIVE_ICONS.magnet,
  spoils: MENU_ICONS.medal,
};

const HONE_ICONS: Readonly<Record<HoneId, PixelArt>> = {
  might: MIGHT,
  swift: PASSIVE_ICONS.haste,
  wide: PASSIVE_ICONS.area,
  volley: PASSIVE_ICONS.multicast,
};

/** (Those about a skill or a soldier show that.) */
const QUIRK_ICONS: Readonly<Record<QuirkId, PixelArt>> = {
  taught: MENU_ICONS.scroll,
  squire: MENU_ICONS.tent,
  reroll: MENU_ICONS.dice,
  banish: MENU_ICONS.banish,
  renew: PASSIVE_ICONS.regen,
  lodestone: recoloured(PASSIVE_ICONS.magnet, { r: 0xf2b83a }),
  trumpet: PASSIVE_ICONS.warhorn,
};

/** The picture of what a line does, and the skill or the soldier it is about: that one goes into the corner. */
export function affixArt(a: Affix): { art: PixelArt; sign: PixelArt | null } {
  switch (a.kind) {
    case "stat":
      return { art: STAT_ICONS[a.id], sign: null };
    case "skill":
      return { art: HONE_ICONS[a.id], sign: WEAPON_ICONS[a.weapon] };
    case "bond":
      return { art: SYNERGY_ICONS[a.synergy], sign: null };
    case "quirk": {
      const about = a.weapon ? WEAPON_ICONS[a.weapon] : null;
      const who = a.soldier ? SYNERGY_ICONS[SOLDIERS[a.soldier].faction] : null;
      return { art: QUIRK_ICONS[a.id], sign: about ?? who };
    }
    case "turn":
      return { art: TURN_ICONS[a.id], sign: WEAPON_ICONS[a.weapon] };
  }
}
