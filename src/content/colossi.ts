import type { FactionId } from "./army";
import type { UnitId } from "./units";

/**
 * 萬軍化身 (colossi): what the soldiers do fills 軍勢, and a full one lets the whole army melt into one
 * giant for a short while. Which giant is up to the faction most of the soldiers are of. What it does
 * is in game/colossus, how it looks in render/ColossusView; the numbers are here.
 */
export const COLOSSUS = {
  /** Standing soldiers it takes: with fewer nothing fills, and nobody can be called. */
  soldiers: 2,
  /** 軍勢 (0–1): what soldiers fill per common enemy's worth of HP they take off, and per kill… */
  perHp: 1 / 120,
  perKill: 1 / 120,
  /** …but never faster than empty to full in so many seconds; a burst's surplus waits, up to `reserve`. */
  fastest: 138,
  reserve: 0.05,
  /** What a run begins with: the first two soldiers are found a while into it. */
  start: 0.15,
  /** Seconds it takes to rise, and that it stands. */
  rise: 0.8,
  seconds: 12,
  /** Its height next to a soldier's: the least, the most, and the strength (see `strengthOf`) of the most. */
  size: [3, 4.5],
  sizeAt: 24,
  /** Its body keeps the crowd this far off (m), at its smallest. */
  radius: 0.85,
  /** It stays this near the hero (m) and walks this much faster. */
  leash: 4,
  pace: 1.7,
  /** Where it stands: behind the hero as the camera sees it, by so much, and at most so far to a side (m). */
  behind: [1.5, 3.1],
  aside: 2.2,
  /** It looks for somebody to strike this far out (m). */
  sight: 9,
  /** Seconds from one blow to the next, and from the swing to where it lands. */
  every: 1.3,
  windup: 0.36,
  /** Every so many blows comes its great move. */
  great: 3,
  /** Rising and bursting throw the crowd back: how far (m) and how hard (m/s). */
  burst: { radius: 4.6, shove: 10 },
} as const;

/**
 * What its blows do. Damage is in what a common enemy has in HP at that minute, times its strength;
 * `big` is what elites and bosses take of it.
 */
export const BLOWS = {
  damage: 1.3,
  big: 1,
  /** The sweep: how far (m), half of its arc (radians), and the push. */
  sweep: { damage: 1, reach: 4.7, half: 1.35, shove: 11 },
  /** 聖王像: a lane ahead, so long and half as wide (m). */
  kingdom: { damage: 2.2, length: 11, half: 1.35, shove: 7 },
  /** 戰神像: so many cuts, one this often (s); who is near is dragged round, and flung out at the end. */
  horde: { damage: 0.5, cuts: 5, every: 0.16, radius: 4.8, drag: 7, inward: 0.45, shove: 13 },
  /** 熔爐巨像: the hammer comes down this far ahead; two rings run out from there. */
  dwarf: { damage: 1.6, ahead: 2.6, radius: 2.3, shove: 8, ring: 0.8, far: 6.4, runs: 0.5, gap: 0.3 },
  /** 古樹之王: seconds of roots, and the share of its max HP the hero gets back. */
  sylvan: { damage: 1.1, radius: 6.2, seconds: 1.5, heal: 0.05 },
  /** 深淵魔像: a cone of fire, and patches of burning ground (HP per second, each tick for half of it). */
  demon: { damage: 1.3, length: 8, half: 0.62, burn: 0.45, patch: 1.5, seconds: 4 },
  /** 太陽巨蜥: leaps so far (m), and never lands farther than this from the hero; seconds in the air. */
  lizard: { damage: 2.1, sight: 8, leash: 5.5, air: 0.5, radius: 3.4, shove: 12 },
  /** 光翼聖像: so many pillars, one after another. */
  heaven: { damage: 1.9, pillars: 5, sight: 11, radius: 1.7, every: 0.13, shove: 4 },
} as const;

export interface ColossusDef {
  name: string;
  /** The model it wears, several times a soldier's size. */
  unit: UnitId;
  /** Its great move, and what that does. */
  move: string;
  text: string;
  /** The great move is a spell (some enemies turn one kind of blow away). */
  magic?: true;
}

export const COLOSSI: Readonly<Record<FactionId, ColossusDef>> = {
  kingdom: {
    name: "聖王像",
    unit: "lord-commander",
    move: "聖劍",
    text: "聖劍劈出一道長長的光，貫穿前方所有敵人",
    magic: true,
  },
  horde: {
    name: "戰神像",
    unit: "orc-warlord",
    move: "血斧旋風",
    text: "掄斧旋轉，把身邊的敵人捲著走，再一口氣甩飛",
  },
  dwarf: { name: "熔爐巨像", unit: "steam-golem", move: "開山錘", text: "巨錘砸地，接連掀起兩圈震波" },
  sylvan: {
    name: "古樹之王",
    unit: "treant",
    move: "萬根纏縛",
    text: "樹根纏住周圍的敵人 1.5 秒，英雄回復少許生命",
    magic: true,
  },
  demon: {
    name: "深淵魔像",
    unit: "magma-colossus",
    move: "獄炎吐息",
    text: "噴出一片烈焰，地面繼續燃燒",
    magic: true,
  },
  lizard: { name: "太陽巨蜥", unit: "feathered-chief", move: "日墜", text: "躍向最密的敵群，重重落下" },
  heaven: {
    name: "光翼聖像",
    unit: "archangel",
    move: "天光審判",
    text: "光柱接連落在最強的敵人身上",
    magic: true,
  },
};

/** What the giant of a faction does, in words (the button's tooltip and the synergy's tip). */
export function colossusText(id: FactionId): string {
  const { name, move, text } = COLOSSI[id];
  return `化身・${name}：每第三擊「${move}」，${text}`;
}

export const COLOSSUS_IDS = Object.keys(COLOSSI) as FactionId[];

/**
 * The strength of a colossus, from the stars of those in it (each counts for `ARMY.starMul`): 1 for
 * the army a run usually first calls it with. Twice the army is not twice the giant.
 */
export function strengthOf(stars: number): number {
  return (stars / 5) ** 0.6;
}
