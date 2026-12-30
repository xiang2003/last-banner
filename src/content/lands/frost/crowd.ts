import type { PlaceholderEnemyLook } from "../../../assets/placeholderUnit";
import type { EnemyDef, EnemyId } from "../../enemies";
import type { Art } from "../../enemyArts";
import type { Wave } from "../../stages";

/**
 * 霜嶺雪原: its crowd. Every table here is spread into the shared one of the same meaning (enemies.ts,
 * enemyArts.ts, EnemyAI.ts, enemyKit.ts), so only types may be imported from those: they import this.
 */
export const FROST_CROWD = {
  // (Walks in wedges of five, and one of the five is tougher: game/enemies/frost/frostGrunt.ts.)
  frostGrunt: {
    name: "霜原獸兵",
    unit: "orc-grunt",
    render: "vat",
    behavior: "chase",
    hpMul: 0.62,
    speedMin: 2.1,
    speedMax: 2.7,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 1,
    clipSpeed: 1.7,
    strikes: true,
  },
  dwarfMiner: {
    name: "矮人礦工",
    unit: "dwarf-miner",
    render: "vat",
    behavior: "chase",
    knockback: 0.6,
    hpMul: 0.95,
    speedMin: 1.3,
    speedMax: 1.8,
    radius: 0.45,
    scale: 1.05,
    contactDamage: 4,
    xp: 1,
    clipSpeed: 1.6,
    strikes: true,
  },
  iceAxer: {
    name: "霜斧手",
    unit: "axe-thrower",
    render: "vat",
    behavior: "shooter",
    hpMul: 0.9,
    speedMin: 1.6,
    speedMax: 2,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.7,
  },
  // 霜語薩滿: raises nobody; what he calls is ice.
  frostShaman: {
    name: "霜語薩滿",
    unit: "orc-shaman",
    render: "vat",
    behavior: "summoner",
    hpMul: 1.3,
    speedMin: 1.5,
    speedMax: 1.8,
    radius: 0.45,
    scale: 1,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.6,
    raiseCount: 0,
    summons: "frostGrunt",
  },
  boarRider: {
    name: "野豬騎兵",
    unit: "boar-rider",
    render: "vat",
    behavior: "charger",
    knockback: 0.4,
    hpMul: 2,
    speedMin: 2.2,
    speedMax: 2.6,
    radius: 0.6,
    scale: 1,
    contactDamage: 6,
    xp: 3,
    clipSpeed: 2.2,
  },
  ramRider: {
    name: "山羊騎兵",
    unit: "ram-rider",
    render: "vat",
    behavior: "charger",
    knockback: 0.4,
    hpMul: 1.8,
    speedMin: 2.3,
    speedMax: 2.7,
    radius: 0.55,
    scale: 1,
    contactDamage: 5,
    xp: 3,
    clipSpeed: 2.2,
  },
} as const satisfies Record<string, EnemyDef>;

/** What they can besides (enemyArts.ts). */
export const FROST_ARTS = {
  // Straight down before him: a short strip, and nothing beside it.
  frostGrunt: {
    name: "當頭一斧",
    kind: "snipe",
    look: "frost",
    reach: 2,
    stand: 0.75,
    every: 4.5,
    damage: 5,
    length: 2.1,
    width: 0.42,
  },
  iceAxer: {
    name: "滑冰飛斧",
    kind: "bounce",
    look: "steel",
    reach: 7.5,
    stand: 0.95,
    every: 4,
    damage: 7,
    speed: 9.5,
    past: 2.4,
    turn: 2.1,
    back: 5.5,
  },
  // Every one of its leaps.
  ramRider: {
    name: "連環躍蹄",
    kind: "leap",
    look: "frost",
    reach: 8,
    stand: 0.85,
    every: 4.4,
    damage: 8,
    radius: 1.2,
    air: 0.55,
  },
} as const satisfies Partial<Record<EnemyId, Art>>;

/** Their stand-ins, without the pack. */
export const FROST_STAND_INS = {
  frostGrunt: { body: 0x7a9a7a, cloth: 0x5a6a80, eyes: 0xffc040 },
  dwarfMiner: { body: 0xc8a080, cloth: 0x6a5a44, eyes: 0xffb060 },
  iceAxer: { body: 0x7a9a80, cloth: 0x4a6a8a, eyes: 0xffc040 },
  frostShaman: { body: 0x6a8a7a, cloth: 0x3a5a8a, eyes: 0x90e0ff },
  boarRider: { body: 0x6a5040, cloth: 0x5a6a80, eyes: 0xffc040 },
  ramRider: { body: 0xc8c0b0, cloth: 0x7a4a2a, eyes: 0xffb060 },
} as const satisfies Partial<Record<EnemyId, PlaceholderEnemyLook>>;

/**
 * Two peoples come through the pass, one after the other, and in the end under one banner. (Five beast
 * warriors gather into a wedge out of sight: game/enemies/frost/frostGrunt.ts.)
 */
export const FROST_WAVES: readonly Wave[] = [
  // Picks and wedges.
  { from: 0, rateMul: 1, weights: { frostGrunt: 4, dwarfMiner: 1 } },
  { from: 60, rateMul: 1, weights: { frostGrunt: 5, dwarfMiner: 2 } },
  // The first giant, and axes over the ice.
  { from: 120, rateMul: 1, weights: { frostGrunt: 6, dwarfMiner: 3, iceAxer: 1 } },
  // The boars.
  { from: 180, rateMul: 1, weights: { frostGrunt: 8, dwarfMiner: 5, iceAxer: 2, boarRider: 1 } },
  // The shamans breathe, and cut off the way back.
  {
    from: 240,
    rateMul: 1,
    weights: { frostGrunt: 9, dwarfMiner: 5, iceAxer: 2, frostShaman: 2, boarRider: 1 },
  },
  // Down from the rocks: the rams.
  {
    from: 300,
    rateMul: 1,
    weights: { frostGrunt: 9, dwarfMiner: 7, iceAxer: 3, frostShaman: 2, boarRider: 1, ramRider: 1 },
  },
  {
    from: 360,
    rateMul: 1,
    weights: { frostGrunt: 7, dwarfMiner: 6, iceAxer: 3, frostShaman: 2, boarRider: 2, ramRider: 1 },
  },
  {
    from: 420,
    rateMul: 1,
    weights: { frostGrunt: 6, dwarfMiner: 6, iceAxer: 3, frostShaman: 2, boarRider: 2, ramRider: 2 },
  },
  // The mini-boss's minute: fewer, so that the duel reads.
  { from: 480, rateMul: 0.6, weights: { frostGrunt: 4, dwarfMiner: 2, iceAxer: 1 } },
  // Everybody, under one banner.
  {
    from: 540,
    rateMul: 1,
    weights: { frostGrunt: 7, dwarfMiner: 5, iceAxer: 3, frostShaman: 2, boarRider: 2, ramRider: 2 },
  },
  // The master: a thin crowd to keep the hero moving.
  { from: 600, rateMul: 0.1, weights: { frostGrunt: 3, dwarfMiner: 2 } },
];
