import type { UnitId } from "./units";

/**
 * Enemy types of stage 1 (the Undead). Numbers a designer tunes live here; behaviour code reads
 * them. HP is a multiplier on the stage's base HP curve (balance.ts `enemyHpAt`), so every type
 * grows tougher over the run at the same rate. Units: metres, seconds, hit points.
 */

/**
 * - chase: walk at the hero.
 * - shooter: stop at range, aim (a warning line), then fire a projectile at where the hero was.
 * - charger: walk, then wind up (a warning line) and dash in a straight line.
 * - summoner: keep its distance and periodically raise nearby corpses.
 * - scripted: moved by a boss controller (game/bosses), not by the swarm.
 */
export type EnemyBehavior = "chase" | "shooter" | "charger" | "summoner" | "scripted";

export interface EnemyDef {
  name: string;
  unit: UnitId;
  /** "vat": drawn instanced with the crowd. "skinned": a single animated model (elites, bosses). */
  render: "vat" | "skinned";
  behavior: EnemyBehavior;
  hpMul: number;
  speedMin: number;
  speedMax: number;
  radius: number;
  /** Model scale on top of a small random variation. */
  scale: number;
  contactDamage: number;
  /** Experience its gem is worth. */
  xp: number;
  /** Clip speed at which the walk animation's stride matches 1 m/s of movement. */
  clipSpeed: number;
  /** Elites glow, are drawn with a warning ring and drop a chest. */
  elite?: boolean;
  /** Bosses get the big health bar (and the stage's script drives them). */
  boss?: boolean;
  /** Multiplies knock-back from hits (default 1; heavy units shrug it off). */
  knockback?: number;

  // shooter
  range?: number;
  /** Seconds between shots (the warning is the last `windup` of it). */
  cooldown?: number;
  windup?: number;
  shotSpeed?: number;
  shotDamage?: number;

  // charger
  dashSpeed?: number;
  dashRange?: number;
  /** Charges only start when the hero is closer than this. */
  dashTrigger?: number;
  /** Area hit where the dash ends (0 = none). */
  slamRadius?: number;
  slamDamage?: number;

  // summoner
  castEvery?: number;
  raiseRadius?: number;
  raiseCount?: number;

  /** Leaves a slowing fog where it dies. */
  deathFog?: { radius: number; seconds: number; slow: number };
}

export const ENEMIES = {
  skeleton: {
    name: "骷髏戰士",
    unit: "skeleton-warrior",
    render: "vat",
    behavior: "chase",
    hpMul: 1,
    speedMin: 1.4,
    speedMax: 2.4,
    radius: 0.42,
    scale: 1,
    contactDamage: 4,
    xp: 1,
    clipSpeed: 1.8,
  },
  gravedigger: {
    name: "掘墓人",
    unit: "gravedigger",
    render: "vat",
    behavior: "chase",
    hpMul: 0.7,
    speedMin: 1.0,
    speedMax: 1.4,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 1,
    clipSpeed: 1.2,
  },
  boneArcher: {
    name: "骨弓手",
    unit: "bone-archer",
    render: "vat",
    behavior: "shooter",
    hpMul: 0.8,
    speedMin: 1.5,
    speedMax: 1.9,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.8,
    range: 7.5,
    cooldown: 4.5,
    windup: 0.8,
    shotSpeed: 10,
    shotDamage: 6,
  },
  mourner: {
    name: "哀悼者",
    unit: "mourner",
    render: "vat",
    behavior: "chase",
    hpMul: 1.4,
    speedMin: 1.2,
    speedMax: 1.6,
    radius: 0.42,
    scale: 1,
    contactDamage: 4,
    xp: 2,
    clipSpeed: 1.2,
    deathFog: { radius: 2.2, seconds: 4, slow: 0.55 },
  },
  boneRider: {
    name: "骨騎兵",
    unit: "bone-rider",
    render: "vat",
    behavior: "charger",
    knockback: 0.4,
    hpMul: 1.8,
    speedMin: 2.0,
    speedMax: 2.4,
    radius: 0.6,
    scale: 1,
    contactDamage: 6,
    xp: 3,
    clipSpeed: 2.2,
    windup: 0.9,
    cooldown: 5,
    dashSpeed: 11,
    dashRange: 10,
    dashTrigger: 9,
  },
  boneGolem: {
    name: "骨魔像",
    unit: "bone-golem",
    render: "skinned",
    behavior: "charger",
    knockback: 0.1,
    elite: true,
    hpMul: 45,
    speedMin: 1.3,
    speedMax: 1.3,
    radius: 0.95,
    scale: 1,
    contactDamage: 12,
    xp: 25,
    clipSpeed: 1.2,
    windup: 1.3,
    cooldown: 6,
    dashSpeed: 8,
    dashRange: 8,
    dashTrigger: 8,
    slamRadius: 2.6,
    slamDamage: 20,
  },
  necromancer: {
    name: "死靈法師",
    unit: "necromancer",
    render: "skinned",
    behavior: "summoner",
    knockback: 0.3,
    elite: true,
    hpMul: 30,
    speedMin: 1.7,
    speedMax: 1.7,
    radius: 0.5,
    scale: 1,
    contactDamage: 4,
    xp: 25,
    clipSpeed: 1.6,
    castEvery: 6,
    raiseRadius: 7,
    raiseCount: 6,
  },
  deathKnight: {
    name: "死亡騎士",
    unit: "death-knight",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 160,
    speedMin: 2.2,
    speedMax: 2.2,
    radius: 0.8,
    scale: 1.25,
    contactDamage: 10,
    xp: 60,
    clipSpeed: 1.6,
  },
  lichKing: {
    name: "巫妖王",
    unit: "lich-king",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 220,
    speedMin: 1.6,
    speedMax: 1.6,
    radius: 0.9,
    scale: 1.45,
    contactDamage: 12,
    xp: 0,
    clipSpeed: 1.4,
  },
} as const satisfies Record<string, EnemyDef>;

export type EnemyId = keyof typeof ENEMIES;
/** Order matters: an enemy's swarm kind is its index here, and kind 0 (skeleton) is the default. */
export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
export const ENEMY_INDEX = Object.fromEntries(ENEMY_IDS.map((id, i) => [id, i])) as Record<EnemyId, number>;

/** Clips every enemy model needs (the pack provides them for all undead units). */
export const ENEMY_CLIPS = {
  walk: "Walk",
  run: "Run",
  attack: "Attack1",
  cast: "Cast1",
  death: "Death1",
} as const;
