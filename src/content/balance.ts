/**
 * Combat tuning for stage 1. Every number a designer might want to change lives here, so tuning
 * never means touching game logic. Units: metres, seconds, hit points.
 */
export const BALANCE = {
  hero: {
    maxHp: 150,
    speed: 5,
    radius: 0.5,
    pickupRadius: 3,
    /** Invulnerability after being hit, so a crowd cannot delete the hero in one frame. */
    invulnerableFor: 0.5,
    /** HP regained per second without any passive. */
    regen: 0.25,
  },

  enemy: {
    baseHp: 10,
    /** Enemy HP multiplies by this every minute survived. */
    hpGrowthPerMinute: 1.13,
    /** Distance at which an enemy touching the hero deals contact damage (beyond the keep-out ring). */
    contactReach: 0.25,
    /** Knock-back speed added on every hit (m/s). */
    knockback: 4,
    /** Seconds the corpse stays after the death clip starts. */
    corpseTime: 1.6,
    deathClipSpeed: 1.5,
    flashTime: 0.08,
  },

  spawn: {
    /** Enemies per second at t = 0 … */
    rateStart: 1.5,
    /** … plus this many per second for every minute survived. */
    rateGrowthPerMinute: 1.2,
    maxAlive: 350,
  },

  chest: {
    /** Share of max HP an opened chest heals (it also pulls in every gem on the field). */
    heal: 0.25,
  },
  xp: {
    gemValue: 1,
    /** Magnetised gems fly to the hero at this speed (m/s). */
    magnetSpeed: 14,
    collectRadius: 0.6,
    maxGems: 1500,
  },
} as const;

/** XP needed to go from `level` to `level + 1` (level starts at 1). */
export function xpToNext(level: number): number {
  return 5 + 10 * (level - 1);
}

/** Enemy HP at `seconds` into the run. */
export function enemyHpAt(seconds: number): number {
  return BALANCE.enemy.baseHp * Math.pow(BALANCE.enemy.hpGrowthPerMinute, seconds / 60);
}

/** Spawn rate (enemies per second) at `seconds` into the run. */
export function spawnRateAt(seconds: number): number {
  return BALANCE.spawn.rateStart + BALANCE.spawn.rateGrowthPerMinute * (seconds / 60);
}
