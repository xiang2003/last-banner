import type { FormId } from "./evolutions";
import type { PixelArt } from "./icons";
import type { PassiveId, WeaponId } from "./upgrades";

/**
 * Icons of the hero's weapons and passives, 11×11 like the synergy icons, for the HUD's loadout
 * bar. An evolved weapon keeps its weapon's shape in its form's colours (FORM_PALETTES), so the
 * bar shows at a glance both what it was and what it became.
 */

const OUTLINE = 0x140d08;

export const WEAPON_ICONS: Record<WeaponId, PixelArt> = {
  // A sword in a swirl of wind.
  whirl: {
    rows: [
      ".aaa....kkk",
      "a......kwwk",
      "a.....kwwk.",
      ".....kwwk..",
      "..k.kwwk...",
      "..kykwk....",
      "...kyk.....",
      "..kbkyk...a",
      ".kbk.kk...a",
      "kbk......a.",
      "kk....aaa..",
    ],
    palette: { k: OUTLINE, w: 0xdfe6ee, y: 0xf2c84a, b: 0x8a5a2a, a: 0x9ad8ff },
  },
  // A ball of fire trailing flame.
  fireball: {
    rows: [
      "......kkkk.",
      ".....kyyyyk",
      "....kywwwyk",
      "...koywwwyk",
      "..kooyywyyk",
      ".kooooyyyk.",
      "koookooook.",
      "kook.kkkk..",
      "kok........",
      "kk.........",
      "...........",
    ],
    palette: { k: OUTLINE, o: 0xd83a1a, y: 0xffa030, w: 0xffe680 },
  },
  // A lightning bolt.
  chain: {
    rows: [
      "......kkkk.",
      ".....kyyyk.",
      "....kyyyk..",
      "...kyywk...",
      "..kyyyykkk.",
      ".kkkkyyyyk.",
      "....kyyyk..",
      "...kyywk...",
      "..kyyk.....",
      ".kyk.......",
      ".kk........",
    ],
    palette: { k: OUTLINE, y: 0xffe050, w: 0xffffff },
  },
  // A snowflake.
  frost: {
    rows: [
      ".....k.....",
      "..k.kck.k..",
      ".kck.c.kck.",
      "..kccwcck..",
      ".k..cwc..k.",
      "kcccwwwccck",
      ".k..cwc..k.",
      "..kccwcck..",
      ".kck.c.kck.",
      "..k.kck.k..",
      ".....k.....",
    ],
    palette: { k: OUTLINE, c: 0x7fd8ff, w: 0xffffff },
  },
  // A four-pointed arcane star.
  arcane: {
    rows: [
      ".....k.....",
      "....kpk....",
      "....kpk....",
      "...kpwpk...",
      "kkkppwppkkk",
      "kpppwwwpppk",
      "kkkppwppkkk",
      "...kpwpk...",
      "....kpk....",
      "....kpk....",
      ".....k.....",
    ],
    palette: { k: OUTLINE, p: 0x9a48ec, w: 0xecc8ff },
  },
  // A golden cross in rays of light.
  holy: {
    rows: [
      "y...kkk...y",
      ".y..kyk..y.",
      "....kyk....",
      ".kkkkykkkk.",
      ".kyyywyyyk.",
      ".kkkkykkkk.",
      "....kyk....",
      "....kyk....",
      ".y..kyk..y.",
      "y...kyk...y",
      "....kkk....",
    ],
    palette: { k: OUTLINE, y: 0xf5c84a, w: 0xffffff },
  },
  // Three slashes of wind.
  gale: {
    rows: [
      "......kkk..",
      "....kkggwk.",
      "..kkggkkk..",
      ".kggkk.....",
      "kgk...kkk..",
      "kk..kkggwk.",
      "...kggkkk..",
      "..kgkk.....",
      "..kk..kkk..",
      "....kkggwk.",
      "...kgkkk...",
    ],
    palette: { k: OUTLINE, g: 0x7ce0b4, w: 0xffffff },
  },
  // A die, seen from a corner.
  dice: {
    rows: [
      ".....k.....",
      "...kkwkk...",
      ".kkwwpwwkk.",
      "kwwwwwwwwwk",
      "kskkwwwkkdk",
      "kssskkkdddk",
      "kspsskdddpk",
      "ksssskddpdk",
      "kssspkdpddk",
      ".kksskddkk.",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, w: 0xfff6dc, s: 0xd8c8a0, d: 0xa89878, p: 0x0f6a48 },
  },
  // A war hammer over cracking, sparking ground.
  quake: {
    rows: [
      ".kkkkkkk...",
      ".khhhhhhk..",
      ".kmmmmmmk..",
      ".kkkkwkkk..",
      "....kwk....",
      "....kwk....",
      "....kwk....",
      "....kwk....",
      "y..y.k..y..",
      ".yy.y.yy.y.",
      "y..y...y..y",
    ],
    palette: { k: OUTLINE, h: 0xd0d8e0, m: 0x8a96a4, w: 0x9a6a36, y: 0xffd040 },
  },
  // A corked flask of bubbling green.
  poison: {
    rows: [
      "......b.b..",
      "....kkk....",
      "....kck....",
      "....kgk....",
      "...kgwgk...",
      "..kgggggk..",
      ".kvvvvvvvk.",
      ".kllbllllk.",
      ".klllllblk.",
      "..klllllk..",
      "...kkkkk...",
    ],
    palette: {
      k: OUTLINE,
      c: 0x9a6a36,
      g: 0xb8d0d8,
      w: 0xffffff,
      v: 0xb0f060,
      l: 0x5ab82a,
      b: 0xd8ffb0,
    },
  },
  // A flame over two burning footprints.
  trail: {
    rows: [
      ".....k.....",
      "....kok....",
      "...koyok...",
      "..koyyyok..",
      "..koywyok..",
      "..kooyook..",
      "...kkkkk...",
      "...........",
      ".kk....kk..",
      "keek..keek.",
      ".kk....kk..",
    ],
    palette: { k: OUTLINE, o: 0xd83a1a, y: 0xffa030, w: 0xffe680, e: 0xff6a1a },
  },
  // An axe in flight, with the arc it flies back along.
  axe: {
    rows: [
      ".kkk.......",
      "kwwwk...aa.",
      "kwwwwk....a",
      "kwwwbbk...a",
      ".kkbbbbk..a",
      "...kkbbbk..",
      ".....kbbbk.",
      "......kbbk.",
      "a......kk..",
      ".a.........",
      "..aaa......",
    ],
    palette: { k: OUTLINE, w: 0xd8dee6, b: 0x8a5a2a, a: 0xd8c8a8 },
  },
  // A spear thrust up and to the right, a red pennant below its head.
  lance: {
    rows: [
      "........kkk",
      ".......kwwk",
      "......kwwk.",
      ".....kbk...",
      "..rrkbk....",
      "..rkbk.....",
      "..kbk......",
      ".kbk.......",
      "kbk......a.",
      "kk......a..",
      ".......a...",
    ],
    palette: { k: OUTLINE, w: 0xe8eef4, b: 0x8a5a2a, r: 0xd83a3a, a: 0xe8e0c8 },
  },
  // A blue shield with a gold cross, between two orbiting sparks.
  shield: {
    rows: [
      "a.........a",
      ".kkkkkkkkk.",
      ".kbbbybbbk.",
      ".kbbbybbbk.",
      ".kyyyyyyyk.",
      ".kbbbybbbk.",
      "..kbbybbk..",
      "..kbbybbk..",
      "...kbybk...",
      "....kyk....",
      "a....k....a",
    ],
    palette: { k: OUTLINE, b: 0x3a6ad8, y: 0xf2c84a, a: 0x8ab4e8 },
  },
};

/** Each evolved form's colours over its weapon's icon (keys of that weapon's palette). */
export const FORM_PALETTES: Record<FormId, Readonly<Record<string, number>>> = {
  bladeStorm: { a: 0x5af0ff, w: 0xb8f4ff, y: 0x5af0ff },
  rendingWave: { a: 0x3a7bff, w: 0xcfe0ff, y: 0x3a7bff },
  bloodWhirl: { a: 0xff3a4a, w: 0xff9a9a, y: 0xd02030, b: 0x5a1018 },
  meteor: { o: 0x6a2a14, y: 0xc85a1a, w: 0xffb040 },
  clusterBomb: { o: 0x3a3a42, y: 0xff8a2a, w: 0xffe680 },
  flamethrower: { o: 0xff3a00, y: 0xff7a00, w: 0xffffff },
  thunderstorm: { y: 0x8ab4ff, w: 0xe8f0ff },
  ballLightning: { y: 0x7af0ff, w: 0xffffff },
  overload: { y: 0xff70ff, w: 0xffd8ff },
  permafrost: { c: 0x3a7ad8, w: 0xb8e0ff },
  shatter: { c: 0x9af0e0, w: 0xffffff },
  blizzard: { c: 0xe8f4ff, w: 0x7fd8ff },
  splitting: { p: 0xec48c8, w: 0xffd0f0 },
  beam: { p: 0x48a0ec, w: 0xc8f0ff },
  singularity: { p: 0x3a1a6a, w: 0x9a48ec },
  holyCross: { y: 0xffffff, w: 0xf5c84a },
  sanctuary: { y: 0x8ef0b0, w: 0xffffff },
  hammer: { y: 0xffa040, w: 0xfff0c0 },
  afterimage: { g: 0xa0a0ff, w: 0xe0e0ff },
  vacuumBlade: { g: 0x5af0ff, w: 0xffffff },
  frenzyEdge: { g: 0xff5a5a, w: 0xffd0d0 },
  jackpot: { w: 0xffe88a, s: 0xf5b62c, d: 0xb87a18, p: 0x5a2a08 },
  loaded: { w: 0xc0d0ec, s: 0x8094b8, d: 0x566684, p: 0x141c30 },
  colossal: { w: 0xa8ffd8, s: 0x46c890, d: 0x2a8a64, p: 0x08301f },
  fissure: { y: 0xff6a1a, m: 0x6a5048 },
  thunderGod: { y: 0x7af0ff, m: 0x5a7aff, h: 0xc8d8ff },
  avalanche: { y: 0xe8f4ff, m: 0xb0c8e0, h: 0xffffff },
  plague: { l: 0x8a9a2a, v: 0xd8e060, b: 0xf0f0a0 },
  corrosion: { l: 0x2ab8a0, v: 0x7af0d0, b: 0xc8fff0 },
  miasma: { l: 0x6a3a8a, v: 0xa86ad8, b: 0xe0c0ff },
  firestorm: { o: 0xff5a00, y: 0xffd040, w: 0xffffff, e: 0xffb040 },
  scorched: { o: 0x5a2a1a, y: 0xc84a1a, w: 0xff8a3a, e: 0x3a2a22 },
  meteorStep: { o: 0x3a5ad8, y: 0x8ab4ff, w: 0xffffff },
  twinAxes: { w: 0xffe0a0, a: 0xffc040 },
  greatAxe: { w: 0x9aa0aa, b: 0x5a3a1a, a: 0xc04a2a },
  axeStorm: { w: 0xb8f0ff, a: 0x5af0ff },
  holyRing: { b: 0xf5f0e0, y: 0xf2c84a, a: 0xffe08a },
  spikedShield: { b: 0x5a5a66, y: 0xd83a3a, a: 0xff7a5a },
  shieldBurst: { b: 0x2a9ad8, y: 0xffffff, a: 0x7af0ff },
  dragonLance: { w: 0xffd070, r: 0xff7a1a, a: 0xffb040 },
  lanceFlurry: { w: 0xc8f0ff, a: 0x7ad8ff },
  crossLances: { w: 0xfff0c0, r: 0xf2c84a, a: 0xffe08a },
};

/** An evolved weapon's icon: its weapon's shape in the form's colours. */
export function formIcon(weapon: WeaponId, form: FormId): PixelArt {
  const base = WEAPON_ICONS[weapon];
  return { rows: base.rows, palette: { ...base.palette, ...FORM_PALETTES[form] } };
}

export const PASSIVE_ICONS: Record<PassiveId, PixelArt> = {
  // 疾行: a winged boot.
  swift: {
    rows: [
      "...kkkk....",
      "...kbbk....",
      "...kbbk.ww.",
      "...kbbkwww.",
      "...kbbk.www",
      "...kbbbk...",
      "...kbbbbkk.",
      "..kbbbbbbbk",
      "..kbbbbbbbk",
      "..kkkkkkkkk",
      "...........",
    ],
    palette: { k: OUTLINE, b: 0x9a6a36, w: 0xffffff },
  },
  // 堅韌: a heart.
  vigor: {
    rows: [
      "...........",
      ".kkk...kkk.",
      "kwrrk.krrrk",
      "kwrrrkrrrrk",
      "krrrrrrrrrk",
      "krrrrrrrrrk",
      ".krrrrrrrk.",
      "..krrrrrk..",
      "...krrrk...",
      "....krk....",
      ".....k.....",
    ],
    palette: { k: OUTLINE, r: 0xe0303a, w: 0xffb0b0 },
  },
  // 磁石: a horseshoe magnet.
  magnet: {
    rows: [
      "..kkkkkkk..",
      ".krrrrrrrk.",
      "krrkkkkkrrk",
      "krk.....krk",
      "krk.....krk",
      "krk.....krk",
      "kkk.....kkk",
      "kwk.....kwk",
      "kwk.....kwk",
      "kkk.....kkk",
      "...........",
    ],
    palette: { k: OUTLINE, r: 0xd83a3a, w: 0xe8eef4 },
  },
  // 擴散: rings spreading out.
  area: {
    rows: [
      "...aaaaa...",
      ".aa.....aa.",
      ".a..bbb..a.",
      "a..b...b..a",
      "a.b..c..b.a",
      "a.b.ccc.b.a",
      "a.b..c..b.a",
      "a..b...b..a",
      ".a..bbb..a.",
      ".aa.....aa.",
      "...aaaaa...",
    ],
    palette: { a: 0x5a9ad8, b: 0x8ac8ff, c: 0xffffff },
  },
  // 急速: an hourglass.
  haste: {
    rows: [
      "kkkkkkkkkkk",
      ".kwwwwwwwk.",
      "..kyyyyyk..",
      "...kyyyk...",
      "....kyk....",
      ".....k.....",
      "....kwk....",
      "...kwywk...",
      "..kwyyywk..",
      ".kyyyyyyyk.",
      "kkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, w: 0xdfe8f0, y: 0xf2c84a },
  },
  // 鐵甲: a breastplate.
  armor: {
    rows: [
      ".kk.....kk.",
      "kmmk...kmmk",
      "kmmmkkkmmmk",
      "kmmmmhmmmmk",
      ".kmmmhmmmk.",
      ".kmmmhmmmk.",
      ".kmmmhmmmk.",
      ".kmmmhmmmk.",
      "..kmmhmmk..",
      "...kkkkk...",
      "...........",
    ],
    palette: { k: OUTLINE, m: 0x8a96a4, h: 0xd0d8e0 },
  },
  // 再生: a green cross of healing.
  regen: {
    rows: [
      "...kkkkk...",
      "...kgggk...",
      "...kgwgk...",
      "kkkkgwgkkkk",
      "kggggwggggk",
      "kgwwwwwwwgk",
      "kggggwggggk",
      "kkkkgwgkkkk",
      "...kgwgk...",
      "...kgggk...",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, g: 0x4cc06a, w: 0xc8ffd0 },
  },
  // 軍需鎧甲: a soldier's helmet.
  armory: {
    rows: [
      "...kkkkk...",
      "..kmmmmmk..",
      ".kmhmmmmmk.",
      ".kmhmmmmmk.",
      "kmmmmmmmmmk",
      "kmkkkkkkkmk",
      "kmk.kmk.kmk",
      "kmk.kmk.kmk",
      "kmk.kmk.kmk",
      ".kk.kkk.kk.",
      "...........",
    ],
    palette: { k: OUTLINE, m: 0xb08040, h: 0xf0d090 },
  },
  // 操練: crossed swords.
  drill: {
    rows: [
      "kk.......kk",
      "kwk.....kwk",
      ".kwk...kwk.",
      "..kwk.kwk..",
      "...kwkwk...",
      "....kwk....",
      "...kwkwk...",
      "..yyk.kyy..",
      ".kbk...kbk.",
      "kbk.....kbk",
      "kk.......kk",
    ],
    palette: { k: OUTLINE, w: 0xdfe6ee, y: 0xf2c84a, b: 0x8a5a2a },
  },
  // 戰地醫官: a field kit with a red cross.
  medic: {
    rows: [
      "...kkkkk...",
      "...k...k...",
      "kkkkkkkkkkk",
      "kwwwwrwwwwk",
      "kwwwwrwwwwk",
      "kwwrrrrrwwk",
      "kwwwwrwwwwk",
      "kwwwwrwwwwk",
      "kwwwwwwwwwk",
      "kkkkkkkkkkk",
      "...........",
    ],
    palette: { k: OUTLINE, w: 0xeef0f2, r: 0xd83a3a },
  },
  // 嗜血: a drop of blood.
  lifesteal: {
    rows: [
      ".....k.....",
      "....krk....",
      "....krk....",
      "...krrrk...",
      "..krrrrrk..",
      ".krrwrrrrk.",
      ".krwrrrrrk.",
      ".krrrrrrdk.",
      ".krrrrrddk.",
      "..krrdddk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, r: 0xd42a2e, w: 0xffb0a8, d: 0x8c1420 },
  },
  // 學識: an open book.
  learning: {
    rows: [
      "...........",
      ".kkk...kkk.",
      "kwwwk.kwwwk",
      "kwbbwkwbbwk",
      "kwwwwkwwwwk",
      "kwbbwkwbbwk",
      "kwwwwkwwwwk",
      "kwbbwkwbbwk",
      "kwwwwkwwwwk",
      "kccccccccck",
      ".kkkkkkkkk.",
    ],
    palette: { k: OUTLINE, w: 0xf2ead8, b: 0x8a96a4, c: 0x3a6ad8 },
  },
  // 利刃: a gleaming blade with a red spark on its edge.
  keen: {
    rows: [
      "..s.....kk.",
      ".sss...kwwk",
      "..s...kwwk.",
      ".....kwwk..",
      "....kwwk...",
      "...kwwk....",
      ".kkkwk.....",
      "..kyk......",
      ".kbkk......",
      "kbk........",
      "kk.........",
    ],
    palette: { k: OUTLINE, w: 0xeef2f8, y: 0xf2c84a, b: 0x8a5a2a, s: 0xff5a4a },
  },
  // 多重施放: three bolts flying out side by side, with their trails.
  multicast: {
    rows: [
      ".......kkk.",
      "......kyyyk",
      "..kkk.kyyyk",
      ".kyyyk.kkk.",
      ".kyyyk.....",
      "..kkk..kkk.",
      "aa....kyyyk",
      ".aa...kyyyk",
      "..aa...kkk.",
      "...aaa.....",
      "...........",
    ],
    palette: { k: OUTLINE, y: 0xb08aff, a: 0x7ad8ff },
  },
  // 衝鋒號角: a brass war horn, mouthpiece left, bell right.
  warhorn: {
    rows: [
      "...........",
      ".........k.",
      "........kyk",
      ".......kyyk",
      "kkkkkkkyyyk",
      "kbbbbbyyyyk",
      "kkkkkkkyyyk",
      ".......kyyk",
      "........kyk",
      ".........k.",
      "...........",
    ],
    palette: { k: OUTLINE, y: 0xf2c84a, b: 0x8a5a2a },
  },
};
