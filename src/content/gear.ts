import type { Rng } from "../util/rng";
import type { Affix } from "./affixes";
import { FOREST_IRON } from "./lands/forest/land";
import { FROST_IRON } from "./lands/frost/land";
import type { StageId } from "./stages";

/**
 * 營地工匠: the equipment he makes of what 通天塔 yields, what each piece does for a run, and what he asks.
 * A piece changes how a run is played before it adds numbers. Worn are one 旗, one 甲 and one 符.
 */
export const GEAR_SLOTS = ["banner", "armor", "charm"] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
export const SLOT_NAMES: Readonly<Record<GearSlot, string>> = { banner: "旗", armor: "甲", charm: "符" };

export const QUALITIES = ["普通", "精良", "史詩", "傳說"] as const;
/** How well a piece is made: an index into QUALITIES. */
export type Quality = 0 | 1 | 2 | 3;

/** How the pieces that act at a moment do it (s, m). */
export const GEAR_RULES = {
  /** A piece that acts in a flash shines on the hero for so long. */
  shines: 0.5,
  charge: { seconds: 5, every: 12 },
  /** (hurt: in shares of a common enemy's HP; the fallen's stars count.) */
  martyr: { radius: 3, hurt: 1.5, seconds: 6 },
  gale: { below: 0.4 },
  recoil: { radius: 5, shove: 10, hold: 1 },
  phoenix: { invulnerable: 1.5 },
} as const;

export interface GearDef {
  slot: GearSlot;
  name: string;
  /** The craftsman makes it from this level on. */
  level: number;
  /** Its one number, by quality. */
  values: readonly [number, number, number, number];
  /** (A range of numbers too: "10～16".) */
  text: (value: number | string) => string;
}

const { charge, martyr, gale, recoil } = GEAR_RULES;

export const GEAR = {
  unyielding: {
    slot: "banner",
    name: "不屈旗",
    level: 1,
    values: [10, 16, 23, 32],
    text: (v) => `士兵復活的等待 −${v}%`,
  },
  gather: {
    slot: "banner",
    name: "集結旗",
    level: 2,
    values: [15, 25, 35, 50],
    text: (v) => `萬軍化身的軍勢累積 +${v}%`,
  },
  charge: {
    slot: "banner",
    name: "衝鋒旗",
    level: 3,
    values: [25, 35, 50, 70],
    text: (v) => `切換陣形後 ${charge.seconds} 秒，全軍攻速 +${v}%，每 ${charge.every} 秒一次`,
  },
  martyr: {
    slot: "banner",
    name: "殉旗",
    level: 4,
    values: [15, 24, 35, 50],
    text: (v) => `士兵倒下時炸傷周圍的敵人，全軍攻速 +${v}%，持續 ${martyr.seconds} 秒`,
  },
  bulwark: {
    slot: "armor",
    name: "堅守甲",
    level: 1,
    values: [15, 22, 30, 40],
    text: (v) => `站著不動時，受到的傷害 −${v}%`,
  },
  gale: {
    slot: "armor",
    name: "疾風甲",
    level: 2,
    values: [12, 18, 25, 35],
    text: (v) => `生命低於 ${gale.below * 100}% 時，移動 +${v}%`,
  },
  recoil: {
    slot: "armor",
    name: "回擊甲",
    level: 3,
    values: [9, 7, 5.5, 4],
    text: (v) => `受傷時震退周圍的敵人並定住 ${recoil.hold} 秒，每 ${v} 秒一次`,
  },
  phoenix: {
    slot: "armor",
    name: "涅槃甲",
    level: 4,
    values: [10, 15, 22, 30],
    text: (v) => `每局一次，倒下時以 ${v}% 生命站起來`,
  },
  wisdom: {
    slot: "charm",
    name: "聚靈符",
    level: 1,
    values: [3, 4, 6, 8],
    text: (v) => `獲得的經驗 +${v}%`,
  },
  fortune: {
    slot: "charm",
    name: "尋寶符",
    level: 2,
    values: [35, 50, 70, 100],
    text: (v) => `寶箱有 ${v}% 機率多升級一項`,
  },
  hunter: {
    slot: "charm",
    name: "獵首符",
    level: 3,
    values: [8, 12, 17, 24],
    text: (v) => `對精英與首領的傷害 +${v}%`,
  },
  echo: {
    slot: "charm",
    name: "連環符",
    level: 4,
    values: [5, 8, 12, 17],
    text: (v) => `武器有 ${v}% 機率連發一次`,
  },
} satisfies Record<string, GearDef>;
export type GearId = keyof typeof GEAR;
export const GEAR_IDS = Object.keys(GEAR) as GearId[];
export const gearDef = (id: GearId): GearDef => GEAR[id];

/** A piece as it is worn into a run. */
export interface WornGear {
  id: GearId;
  quality: Quality;
  /** 詞墜: what it brings besides its own number (content/affixes.ts). */
  affixes?: readonly Affix[];
}

/** What the pieces worn do: each one's number (a piece that is not worn has none). */
export type GearValues = Readonly<Partial<Record<GearId, number>>>;

export const gearText = ({ id, quality }: WornGear): string => gearDef(id).text(gearDef(id).values[quality]);

export function gearValues(worn: readonly WornGear[]): GearValues {
  return Object.fromEntries(worn.map(({ id, quality }) => [id, gearDef(id).values[quality]]));
}

/** What something costs: 戰功, 天鐵 (every floor of the tower yields it) and 塔心 (every fifth does). */
export interface Cost {
  merit: number;
  iron: number;
  core: number;
}

export const FORGE = {
  /** What the craftsman asks for each level after the first. Meant to be dear: a goal for many runs. */
  levels: [
    { merit: 600, iron: 30, core: 0 },
    { merit: 1500, iron: 80, core: 1 },
    { merit: 3000, iron: 160, core: 3 },
    { merit: 6000, iron: 300, core: 8 },
  ] as readonly Cost[],
  /** What a piece costs, by the level he learned to make it at. */
  pieces: [
    { merit: 60, iron: 12, core: 0 },
    { merit: 100, iron: 20, core: 0 },
    { merit: 160, iron: 30, core: 0 },
    { merit: 250, iron: 45, core: 1 },
  ] as readonly Cost[],
  /** The chance (%) of each quality, by his level. */
  odds: [
    [100, 0, 0, 0],
    [70, 30, 0, 0],
    [40, 45, 15, 0],
    [15, 45, 35, 5],
    [0, 35, 45, 20],
  ] as readonly (readonly [number, number, number, number])[],
  /** 重鑄: what changing one line of a piece costs, by its quality, and how many others he offers for it. */
  reforge: [
    { merit: 30, iron: 5, core: 0 },
    { merit: 50, iron: 8, core: 0 },
    { merit: 90, iron: 14, core: 0 },
    { merit: 150, iron: 22, core: 0 },
  ] as readonly Cost[],
  others: 2,
  /** The share of its 天鐵 a piece gives back when it is taken apart, by quality. */
  salvage: [0.5, 0.6, 0.75, 1],
  /** Pieces the camp has room for. */
  room: 24,
} as const;

export const FORGE_TOP = FORGE.levels.length + 1;

export const pieceCost = (id: GearId): Cost => FORGE.pieces[gearDef(id).level - 1];

/** What a piece gives back when it is taken apart: some of its 天鐵, and a 傳說 one its 塔心 too. */
export function salvageOf({ id, quality }: WornGear): Cost {
  const { iron, core } = pieceCost(id);
  return { merit: 0, iron: Math.floor(iron * FORGE.salvage[quality]), core: quality === 3 ? core : 0 };
}

/** How well the craftsman does this time. */
export function rollQuality(level: number, rng: Rng): Quality {
  let luck = rng() * 100;
  const odds = FORGE.odds[level - 1];
  for (const q of [3, 2, 1] as const) {
    if (luck < odds[q]) return q;
    luck -= odds[q];
  }
  return odds[0] > 0 ? 0 : 1;
}

/** 天鐵 for bringing down a battlefield's master; a banner rank adds as much as it is high. */
export const MASTER_IRON: Readonly<Record<StageId, number>> = {
  graveyard: 2,
  abyss: 3,
  swamp: 4,
  heaven: 5,
  citadel: 6,
  forest: FOREST_IRON,
  frost: FROST_IRON,
};

/** What clearing floor `n` of 通天塔 yields: every fifth also a 塔心 or more, and a finished piece. */
export function floorYield(n: number): { iron: number; core: number; quality: Quality | null } {
  const fifth = n % 5 === 0 ? n / 5 : 0;
  return { iron: 2 + n, core: fifth, quality: fifth > 0 ? (Math.min(fifth, 3) as Quality) : null };
}

/** The same in words (a number stays on the line of what it counts). */
export function yieldText(n: number): string[] {
  const { iron, core, quality } = floorYield(n);
  const out = [`天鐵\u00a0${iron}`];
  if (core > 0) out.push(`塔心\u00a0${core}`);
  if (quality !== null) out.push(`${QUALITIES[quality]}裝備一件`);
  return out;
}
