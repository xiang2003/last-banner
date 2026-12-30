import { ENEMIES, type EnemyId } from "./enemies";
import type { Art } from "./enemyArts";
import type { Quality } from "./gear";
import type { HeroId } from "./heroes";
import type { PixelArt } from "./icons";
import { WEAPONS, type WeaponId } from "./upgrades";

/**
 * 宿敵: whoever strikes a hero down makes a name for himself. He keeps the hero's best weapon, wears a
 * strip of their banner, and waits on that battlefield for the next one to come. Beaten, he leaves
 * equipment; if he wins again he rises a level and takes another weapon. The rules on the field are in
 * game/rival/Vendetta.ts, what becomes of him between runs in meta/rivals.ts.
 */
export interface Rival {
  enemy: EnemyId;
  /** His name: an index into GIVEN. */
  given: number;
  /** 1..RIVAL.top. */
  level: number;
  /** The weapons he took, the first one first. */
  arms: WeaponId[];
  /** Whom he struck down last: he wears their colours. */
  hero: HeroId;
  /** How often he has struck a hero down. */
  felled: number;
}

export const RIVAL = {
  /** A run that ends sooner than this makes nobody's name (s). */
  minSeconds: 180,
  top: 5,
  /** So many weapons he carries at most. */
  takes: 3,
  /** Where he waits: how far from the start (m), clear of whatever stands on the field and of a fallen banner. */
  near: 26,
  far: 35,
  clearance: 6,
  apart: 18,
  /** From this time of the run on (s) the player knows of him, and an arrow points at him. */
  knownAt: 110,
  /** Whom nobody has come for by then (s) comes himself. */
  comesAt: 440,
  /** Whoever comes this near (m), or strikes him, has a fight. */
  reach: 8,
  /** He stands on the field only while the hero is near enough to see him: there, and gone again past this (m). */
  shows: 24,
  hides: 28,
  /** Out of sight he keeps after the hero, never farther behind than this (m). */
  trails: 34,
  /** His HP in common enemies', and what each level adds; what his blows are worth, and how he walks (m/s). */
  hp: 60,
  hpPer: 0.45,
  mightPer: 0.28,
  speed: 2.7,
  speedPer: 0.12,
  /** Between two attacks (s), less by this much a level; below this share of his HP he rages, and is faster. */
  every: 2.6,
  everyPer: 0.15,
  rage: 0.35,
  rageMul: 0.65,
  /** This near (m, from the edge of his body) he circles the hero instead of treading on them. */
  circles: 1.2,
  /** How many arts he makes in a row, by his level, and the breath between them (s). */
  combo: [1, 1, 2, 2, 3],
  breath: 0.25,
  /**
   * Whoever runs from him farther than `from` (m) sees him leap: he comes down where they stood, `air`
   * seconds later, and strikes so far round it (m). Not again for `every` seconds, less by `per` a level.
   */
  leap: { from: 8.5, air: 1, radius: 2.7, damage: 13, every: 5, per: 0.4 },
  /** How much larger he has grown: one of the crowd, one on a mount, one who was large already. */
  grown: { foot: 1.65, mounted: 1.4, elite: 1.18 },
  /** Before he sets out he shows himself for this long (s). */
  roar: 1.1,
} as const;

/** What he is called; what he took from whom he felled goes before it. */
export const GIVEN = [
  "格羅姆",
  "摩根",
  "卡札",
  "烏格",
  "薩洛",
  "德瑞克",
  "伊格",
  "索斯",
  "布拉克",
  "涅夫",
  "塔隆",
  "席爾",
  "奧貢",
  "維洛",
  "赫嘉",
  "莫拉",
  "拉札克",
  "尤戈",
  "佩恩",
  "札羅",
  "柯爾",
  "努恩",
  "費茲",
  "巴圖",
] as const;

/** What he is called for the weapon he took first. */
export const TITLES: Record<WeaponId, string> = {
  whirl: "奪刃者",
  fireball: "竊火者",
  chain: "擒雷者",
  frost: "盜霜者",
  arcane: "竊法者",
  holy: "蝕光者",
  poison: "飲毒者",
  trail: "踏焰者",
  axe: "奪斧者",
  shield: "裂盾者",
  lance: "折槍者",
  fireworks: "盜火花者",
  brush: "塗鴉者",
  gale: "逐風者",
  dice: "出千者",
  quake: "撼地者",
};

/** 「竊火者 格羅姆」. */
export const rivalName = ({ arms, given }: Pick<Rival, "arms" | "given">): string =>
  `${TITLES[arms[0]]} ${GIVEN[given % GIVEN.length]}`;

/** What he says when they meet again, by how often he has won. */
export const TAUNTS = [
  "你的兵器很順手。",
  "又是你？這次躺久一點。",
  "我的名字，是你給的。",
  "連你的旗子都認得我了。",
  "再送我一件兵器吧。",
] as const;

/** Whether `id` can make a name for himself: no boss (he has one), nobody without a body. */
export function canRise(id: EnemyId): boolean {
  const def = ENEMIES[id];
  return !("boss" in def && def.boss) && !("bodiless" in def && def.bodiless);
}

/** What his fall is worth: iron, merit, and a piece of equipment of this quality. */
export function spoilsOf(level: number): { iron: number; merit: number; quality: Quality } {
  return { iron: 6 + 4 * level, merit: 40 * level, quality: SPOILS[level - 1] ?? 3 };
}

const SPOILS: readonly Quality[] = [1, 1, 2, 2, 3];

/** The blow he had before he had a name, for those who had none worth showing. */
export const OWN_BLOW: Art = {
  kind: "sweep",
  name: "重擊",
  look: "plain",
  reach: 3.4,
  stand: 0.85,
  every: 0,
  damage: 10,
  radius: 4,
  half: 1,
};

/** What each weapon becomes in his hands. */
export const STOLEN_ARTS: Record<WeaponId, Art> = {
  whirl: {
    kind: "whirl",
    name: WEAPONS.whirl.name,
    look: "steel",
    reach: 4.4,
    stand: 0.95,
    every: 0,
    damage: 13,
    inner: 1.3,
    radius: 5.2,
  },
  fireball: {
    kind: "rain",
    name: WEAPONS.fireball.name,
    look: "fire",
    reach: 13,
    stand: 0.9,
    every: 0,
    damage: 11,
    count: 5,
    spread: 2.9,
    radius: 1.7,
    warn: 1,
    gap: 0.16,
  },
  chain: {
    kind: "spikes",
    name: WEAPONS.chain.name,
    look: "steel",
    color: 0x86b4ff,
    reach: 10,
    stand: 0.8,
    every: 0,
    damage: 11,
    rows: 3,
    fan: 0.95,
    length: 12,
    radius: 0.85,
    warn: 0.75,
    speed: 22,
  },
  frost: {
    kind: "prison",
    name: WEAPONS.frost.name,
    look: "plain",
    color: 0x74dcff,
    reach: 11,
    stand: 0.9,
    every: 0,
    damage: 12,
    inner: 1.9,
    radius: 4.6,
    warn: 1.1,
    closes: 0.75,
  },
  arcane: {
    kind: "rain",
    name: WEAPONS.arcane.name,
    look: "shadow",
    reach: 12,
    stand: 0.8,
    every: 0,
    damage: 10,
    count: 7,
    spread: 3.1,
    radius: 1.2,
    warn: 0.85,
    gap: 0.12,
  },
  holy: {
    kind: "scales",
    name: WEAPONS.holy.name,
    look: "holy",
    reach: 11,
    stand: 0.9,
    every: 0,
    damage: 13,
    radius: 6.5,
    warn: 1.05,
    gap: 0.8,
  },
  poison: {
    kind: "rain",
    name: WEAPONS.poison.name,
    look: "venom",
    reach: 11,
    stand: 0.9,
    every: 0,
    damage: 7,
    thrown: "flask",
    count: 4,
    spread: 2.7,
    radius: 1.6,
    warn: 1.05,
    gap: 0.2,
    pool: 4,
  },
  trail: {
    kind: "spikes",
    name: WEAPONS.trail.name,
    look: "fire",
    reach: 11,
    stand: 0.7,
    every: 0,
    damage: 12,
    rows: 1,
    fan: 0,
    length: 14,
    radius: 1.35,
    warn: 0.65,
    speed: 15,
  },
  axe: {
    kind: "cross",
    name: WEAPONS.axe.name,
    look: "steel",
    reach: 9,
    stand: 0.75,
    every: 0,
    damage: 10,
    speed: 9,
    lean: 0.45,
    pairs: 2,
  },
  shield: {
    kind: "sweep",
    name: WEAPONS.shield.name,
    look: "steel",
    reach: 4,
    stand: 0.9,
    every: 0,
    damage: 14,
    radius: 5.4,
    half: 1.45,
  },
  lance: {
    kind: "snipe",
    name: WEAPONS.lance.name,
    look: "shadow",
    reach: 12,
    stand: 0.95,
    every: 0,
    damage: 14,
    length: 16,
    width: 0.8,
  },
  dice: {
    kind: "rain",
    name: WEAPONS.dice.name,
    look: "steel",
    reach: 11,
    stand: 0.8,
    every: 0,
    damage: 12,
    count: 6,
    spread: 4.2,
    radius: 1.5,
    warn: 0.85,
    gap: 0.16,
  },
  fireworks: {
    kind: "rain",
    name: WEAPONS.fireworks.name,
    look: "fire",
    reach: 12,
    stand: 0.85,
    every: 0,
    damage: 11,
    count: 8,
    spread: 4.4,
    radius: 1.35,
    warn: 0.95,
    gap: 0.12,
  },
  brush: {
    kind: "snipe",
    name: WEAPONS.brush.name,
    look: "shadow",
    reach: 11,
    stand: 0.95,
    every: 0,
    damage: 13,
    length: 13,
    width: 1.1,
  },
  gale: {
    kind: "rain",
    name: WEAPONS.gale.name,
    look: "steel",
    reach: 6,
    stand: 0.7,
    every: 0,
    damage: 9,
    count: 4,
    spread: 1.5,
    radius: 1.9,
    warn: 0.7,
    gap: 0.22,
  },
  quake: {
    kind: "wave",
    name: WEAPONS.quake.name,
    look: "bone",
    reach: 7,
    stand: 0.9,
    every: 0,
    damage: 12,
    rings: 3,
    gap: 0.6,
    radius: 9,
    speed: 7,
    half: 0.65,
  },
};

/** A horned skull with a scar: his mark on the arrow, the battlefield's card and the end screen. */
export const RIVAL_ICON: PixelArt = {
  rows: [
    "k...........k",
    "hk.........kh",
    "hhk.kkkkk.khh",
    ".hhkbbbbbkhh.",
    "..kbbbbbrbk..",
    "..kbbbbrbbk..",
    "..kbeebreek..",
    "..kbeebreek..",
    "..kbbbkbbbk..",
    "...kbbbbbk...",
    "...kbkbkbk...",
    "...kbkbkbk...",
    "....kkkkk....",
  ],
  palette: { k: 0x140d08, h: 0x8a6a44, b: 0xe8dcc4, e: 0xd8202c, r: 0xb01824 },
};
