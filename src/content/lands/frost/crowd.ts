import type { PlaceholderEnemyLook } from "../../../assets/placeholderUnit";
import type { EnemyShotLook } from "../../../game/Hazards";
import type { EnemyDef, EnemyId } from "../../enemies";
import type { Art } from "../../enemyArts";
import type { Wave } from "../../stages";

/**
 * 霜嶺雪原: its crowd. Every table here is spread into the shared one of the same meaning (enemies.ts,
 * enemyArts.ts, EnemyAI.ts, enemyKit.ts), so only types may be imported from those: they import this.
 */
export const FROST_CROWD = {
  frostGrunt: {
    name: "霜原獸兵",
    unit: "orc-grunt",
    render: "vat",
    behavior: "chase",
    hpMul: 0.9,
    speedMin: 2.1,
    speedMax: 2.9,
    radius: 0.42,
    scale: 1,
    contactDamage: 4,
    xp: 1,
    clipSpeed: 1.7,
  },
  dwarfMiner: {
    name: "矮人礦工",
    unit: "dwarf-miner",
    render: "vat",
    behavior: "chase",
    knockback: 0.6,
    hpMul: 1.8,
    speedMin: 1.3,
    speedMax: 1.8,
    radius: 0.45,
    scale: 1.05,
    contactDamage: 5,
    xp: 1,
    clipSpeed: 1.6,
  },
  iceAxer: {
    name: "霜斧手",
    unit: "axe-thrower",
    render: "vat",
    behavior: "shooter",
    hpMul: 1,
    speedMin: 1.5,
    speedMax: 1.9,
    radius: 0.42,
    scale: 1,
    contactDamage: 4,
    xp: 2,
    clipSpeed: 1.7,
    range: 7.5,
    cooldown: 4.8,
    windup: 0.85,
    shotSpeed: 10,
    shotDamage: 8,
  },
  // 霜語薩滿: beats the drum; whoever hears it walks faster.
  frostShaman: {
    name: "霜語薩滿",
    unit: "orc-shaman",
    render: "vat",
    behavior: "chase",
    hpMul: 1.5,
    speedMin: 1.5,
    speedMax: 1.9,
    radius: 0.45,
    scale: 1,
    contactDamage: 4,
    xp: 2,
    clipSpeed: 1.6,
    rally: { every: 8, trigger: 11, radius: 6, haste: 1.3 },
  },
  boarRider: {
    name: "野豬騎兵",
    unit: "boar-rider",
    render: "vat",
    behavior: "charger",
    knockback: 0.4,
    hpMul: 2.2,
    speedMin: 2.1,
    speedMax: 2.5,
    radius: 0.6,
    scale: 1,
    contactDamage: 7,
    xp: 3,
    clipSpeed: 2.2,
    windup: 1,
    cooldown: 5,
    dashSpeed: 12,
    dashRange: 12,
    dashTrigger: 10,
  },
  ramRider: {
    name: "山羊騎兵",
    unit: "ram-rider",
    render: "vat",
    behavior: "charger",
    knockback: 0.4,
    hpMul: 1.9,
    speedMin: 2.4,
    speedMax: 2.8,
    radius: 0.55,
    scale: 1,
    contactDamage: 6,
    xp: 3,
    clipSpeed: 2.2,
    windup: 0.8,
    cooldown: 4,
    dashSpeed: 13,
    dashRange: 8,
    dashTrigger: 7,
  },
} as const satisfies Record<string, EnemyDef>;

/** What they can besides (enemyArts.ts). */
export const FROST_ARTS = {
  iceAxer: {
    name: "迴旋霜斧",
    kind: "cross",
    look: "steel",
    share: 2,
    reach: 7.5,
    stand: 0.7,
    every: 4.4,
    damage: 8,
    speed: 7.5,
    lean: 0.85,
  },
  dwarfMiner: {
    name: "掄鎬",
    kind: "sweep",
    look: "steel",
    share: 4,
    reach: 2.1,
    stand: 0.8,
    every: 5,
    damage: 8,
    radius: 2.5,
    half: 0.75,
  },
} as const satisfies Partial<Record<EnemyId, Art>>;

/** What their shots look like, when they are no plain orbs. */
export const FROST_SHOTS = {
  iceAxer: "dart",
} as const satisfies Partial<Record<EnemyId, EnemyShotLook>>;

/** Their stand-ins, without the pack. */
export const FROST_STAND_INS = {
  frostGrunt: { body: 0x7a9a7a, cloth: 0x5a6a80, eyes: 0xffc040 },
  dwarfMiner: { body: 0xc8a080, cloth: 0x6a5a44, eyes: 0xffb060 },
  iceAxer: { body: 0x7a9a80, cloth: 0x4a6a8a, eyes: 0xffc040 },
  frostShaman: { body: 0x6a8a7a, cloth: 0x3a5a8a, eyes: 0x90e0ff },
  boarRider: { body: 0x6a5040, cloth: 0x5a6a80, eyes: 0xffc040 },
  ramRider: { body: 0xc8c0b0, cloth: 0x7a4a2a, eyes: 0xffb060 },
} as const satisfies Partial<Record<EnemyId, PlaceholderEnemyLook>>;

export const FROST_WAVES: readonly Wave[] = [
  { from: 0, rateMul: 1, weights: { frostGrunt: 3, dwarfMiner: 1 } },
  { from: 60, rateMul: 1, weights: { frostGrunt: 3, dwarfMiner: 2 } },
  { from: 120, rateMul: 1, weights: { frostGrunt: 3, dwarfMiner: 3, iceAxer: 1 } },
  { from: 180, rateMul: 1, weights: { frostGrunt: 3, dwarfMiner: 3, iceAxer: 1, ramRider: 1 } },
  {
    from: 240,
    rateMul: 1,
    weights: { frostGrunt: 4, dwarfMiner: 2, iceAxer: 1, frostShaman: 1, ramRider: 1 },
  },
  {
    from: 300,
    rateMul: 1,
    weights: { frostGrunt: 4, dwarfMiner: 3, iceAxer: 2, frostShaman: 1, boarRider: 1 },
  },
  {
    from: 360,
    rateMul: 1,
    weights: { frostGrunt: 4, dwarfMiner: 3, iceAxer: 2, frostShaman: 1, boarRider: 1, ramRider: 1 },
  },
  {
    from: 420,
    rateMul: 1,
    weights: { frostGrunt: 4, dwarfMiner: 3, iceAxer: 2, frostShaman: 1, boarRider: 1, ramRider: 2 },
  },
  // The mini-boss's minute: fewer, so that the duel reads.
  { from: 480, rateMul: 0.6, weights: { frostGrunt: 4, dwarfMiner: 2, iceAxer: 1 } },
  {
    from: 540,
    rateMul: 1,
    weights: { frostGrunt: 3, dwarfMiner: 3, iceAxer: 2, frostShaman: 1, boarRider: 2, ramRider: 2 },
  },
  // The master: a thin crowd to keep the hero moving.
  { from: 600, rateMul: 0.1, weights: { frostGrunt: 3, dwarfMiner: 2 } },
];
