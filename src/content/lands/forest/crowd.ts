import type { PlaceholderEnemyLook } from "../../../assets/placeholderUnit";
import type { EnemyShotLook } from "../../../game/Hazards";
import type { EnemyDef, EnemyId } from "../../enemies";
import type { Art } from "../../enemyArts";
import type { Wave } from "../../stages";

/**
 * 千年古森: its crowd. Every table here is spread into the shared one of the same meaning (enemies.ts,
 * enemyArts.ts, EnemyAI.ts, enemyKit.ts), so only types may be imported from those: they import this.
 */
export const FOREST_CROWD = {
  forester: {
    name: "林地斥候",
    unit: "elf-forester",
    render: "vat",
    behavior: "chase",
    hpMul: 0.7,
    speedMin: 2.4,
    speedMax: 3.2,
    radius: 0.38,
    scale: 1,
    contactDamage: 3,
    xp: 1,
    clipSpeed: 1.8,
    strikes: true,
  },
  treeling: {
    name: "樹苗",
    unit: "treant",
    render: "vat",
    behavior: "chase",
    knockback: 0.6,
    hpMul: 1.3,
    speedMin: 1.2,
    speedMax: 1.7,
    radius: 0.5,
    scale: 0.6,
    contactDamage: 4,
    xp: 1,
    clipSpeed: 1.4,
    strikes: true,
  },
  antlerArcher: {
    name: "鹿角弓手",
    unit: "antler-archer",
    render: "vat",
    behavior: "shooter",
    hpMul: 0.9,
    speedMin: 1.5,
    speedMax: 1.9,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.8,
    range: 8.5,
    cooldown: 5,
    windup: 0.9,
    shotSpeed: 13,
    shotDamage: 5,
    fan: { count: 3, spread: 0.7 },
  },
  // 葉語者: raises nobody; its leaves take the blows for one of those before it.
  leafSeer: {
    name: "葉語者",
    unit: "leaf-seer",
    render: "vat",
    behavior: "summoner",
    hpMul: 1.4,
    speedMin: 1.4,
    speedMax: 1.7,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.6,
    castEvery: 6,
    raiseCount: 0,
    summons: "treeling",
  },
  stagRider: {
    name: "牡鹿騎兵",
    unit: "stag-rider",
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
} as const satisfies Record<string, EnemyDef>;

/** What they can besides (enemyArts.ts). */
export const FOREST_ARTS = {
  forester: {
    name: "疾掠",
    kind: "sweep",
    look: "steel",
    reach: 2.1,
    stand: 0.7,
    every: 1.6,
    damage: 5,
    radius: 2.2,
    half: 0.55,
  },
  // Only one that has become a tree has a branch to swing (game/enemies/forest/treeling.ts).
  treeling: {
    name: "橫枝",
    kind: "sweep",
    look: "venom",
    reach: 2.8,
    stand: 0.95,
    every: 4.2,
    damage: 10,
    radius: 3.2,
    half: 0.95,
  },
  // Every third volley.
  antlerArcher: {
    name: "月牙箭雨",
    kind: "crescent",
    look: "venom",
    reach: 8.5,
    stand: 0.8,
    every: 4,
    damage: 8,
    count: 7,
    back: 2.7,
    half: 1.15,
    radius: 0.62,
    warn: 1.05,
    gap: 0.06,
  },
  leafSeer: {
    name: "回風葉",
    kind: "cross",
    look: "venom",
    shot: "leaf",
    reach: 7.5,
    stand: 0.7,
    every: 4,
    damage: 6,
    speed: 7,
    lean: 0.9,
  },
  stagRider: {
    name: "躍陣",
    kind: "leap",
    look: "steel",
    reach: 8.5,
    stand: 0.75,
    every: 5,
    damage: 10,
    radius: 1.1,
    air: 0.7,
  },
} as const satisfies Partial<Record<EnemyId, Art>>;

/** What their shots look like, when they are no plain orbs. */
export const FOREST_SHOTS = {
  antlerArcher: "arrow",
} as const satisfies Partial<Record<EnemyId, EnemyShotLook>>;

/** Their stand-ins, without the pack. */
export const FOREST_STAND_INS = {
  forester: { body: 0xd8b890, cloth: 0x3a6a3a, eyes: 0xffb060 },
  treeling: { body: 0x7a5a34, cloth: 0x5a8a3a, eyes: 0xffd040 },
  antlerArcher: { body: 0xc8a880, cloth: 0x5a4a2a, eyes: 0xffb060 },
  leafSeer: { body: 0xd8c8a8, cloth: 0x6a9a4a, eyes: 0xb0ff80 },
  stagRider: { body: 0x9a6a3a, cloth: 0x3a5a34, eyes: 0xffb060 },
} as const satisfies Partial<Record<EnemyId, PlaceholderEnemyLook>>;

/**
 * The wood wakes bit by bit. (One rider brings two more: game/enemies/forest/stagRider.ts. And endless mode
 * takes only waves whose `rateMul` is 1.)
 */
export const FOREST_WAVES: readonly Wave[] = [
  // Scouts, who try the hero out; what comes slowly after them looks harmless.
  { from: 0, rateMul: 1, weights: { forester: 3, treeling: 1 } },
  { from: 60, rateMul: 1, weights: { forester: 3, treeling: 2 } },
  // The archers come with the first giant.
  { from: 120, rateMul: 1, weights: { forester: 3, treeling: 2, antlerArcher: 1 } },
  // Seers behind saplings: whoever lets them be has trees before them soon.
  { from: 180, rateMul: 1, weights: { forester: 3, treeling: 4, antlerArcher: 1, leafSeer: 1 } },
  // The herd.
  { from: 240, rateMul: 1, weights: { forester: 10, treeling: 4, antlerArcher: 2, stagRider: 1 } },
  {
    from: 300,
    rateMul: 1,
    weights: { forester: 14, treeling: 12, antlerArcher: 6, leafSeer: 3, stagRider: 1 },
  },
  // Two giants, and the wood closes up round them.
  {
    from: 360,
    rateMul: 1,
    weights: { forester: 10, treeling: 13, antlerArcher: 5, leafSeer: 5, stagRider: 1 },
  },
  // Scouts and riders once more, faster than before.
  {
    from: 420,
    rateMul: 1,
    weights: { forester: 10, treeling: 5, antlerArcher: 4, leafSeer: 2, stagRider: 1 },
  },
  // The mini-boss's minute: fewer, so that the duel reads.
  { from: 480, rateMul: 0.6, weights: { forester: 4, treeling: 2, antlerArcher: 1 } },
  // Everybody.
  {
    from: 540,
    rateMul: 1,
    weights: { forester: 7, treeling: 9, antlerArcher: 3, leafSeer: 3, stagRider: 1 },
  },
  // The master: a thin crowd to keep the hero moving.
  { from: 600, rateMul: 0.1, weights: { forester: 3, treeling: 2 } },
];
