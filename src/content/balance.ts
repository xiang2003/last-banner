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
    /** Every blow and burn takes this many times as much off the hero: the one number for how hard it all is. */
    hurt: 1.15,
    /** Invulnerability after being hit, so a crowd cannot delete the hero in one frame. */
    invulnerableFor: 0.5,
    /** HP regained per second without any passive. */
    regen: 0.25,
  },

  /** Bodies in each other's way (game/squeeze.ts). */
  crowd: {
    /** One of the crowd gives way sideways, and one too near a body on the move gets out, at most this fast (m/s). */
    aside: 4.5,
    out: 7,
    /** Who walks into somebody that does not budge slips to the side by this share of the way lost. */
    slip: 0.45,
    /** Every enemy squeezed aside costs the hero this share of its speed, `most` at the worst. */
    drag: 0.07,
    most: 0.3,
    /** Farther than this in one step (m) nobody walks: they were put there. */
    leap: 1,
  },

  /**
   * Burning (the abyss): fire hits add stacks; each stack burns the hero every tick, and one stack
   * falls off every `decay` seconds away from fire. Ordinary fire never kills: it wears the hero
   * down to half HP at most, so it pressures but never finishes; only bosses' fire can kill.
   */
  burn: {
    maxStacks: 5,
    /** Damage per second of one stack. */
    dpsPerStack: 2,
    /** Seconds between burn ticks. */
    tick: 0.5,
    /** Seconds for one stack to fall off (refreshed whenever fire adds a stack). */
    decay: 1.5,
    /** Regen multiplier while burning. */
    regenMul: 0.5,
    /** Ordinary fire never burns the hero below this share of max HP (lethal fire has no floor). */
    floor: 0.5,
    /** Burning ground: stacks it adds to the hero per second standing in it. */
    groundStacksPerSecond: 1,
    /** Burning ground: damage per second to a soldier standing in it (soldiers do not stack). */
    groundSoldierDps: 3,
    /** Seconds before a burning body (an imp) can set the hero on fire again. */
    contactEvery: 2,
  },

  /** Poison pools: the swamp's own ground and the pools its lizardfolk leave behind. */
  poison: {
    /** Seconds between poison ticks. */
    tick: 0.5,
    /** Hero damage per second standing in a pool; armor and invulnerability do not stop it. */
    heroDps: 3,
    /** Poison never takes the hero below this share of max HP. */
    floor: 0.5,
    /** Soldier damage per second standing in a pool (they wade through unslowed). */
    soldierDps: 3,
    /** Hero speed multiplier inside a pool. */
    slow: 0.6,
    color: 0x5ac83a,
  },

  /** Wards: holy shields on the heavenly host (lit pillars, the lightbearer, the Archangel). */
  ward: {
    /** A ward fades this long after it was last topped up (whatever is left of it). */
    seconds: 4,
    /** Seconds between a lit pillar's top-ups. */
    tick: 0.5,
    color: 0xffd870,
  },

  enemy: {
    baseHp: 10,
    /** Enemy HP multiplies by this every minute survived. */
    hpGrowthPerMinute: 1.13,
    /** Distance at which an enemy touching the hero deals contact damage (beyond the keep-out ring). */
    contactReach: 0.25,
    /** At most this many stab at the same time; the others wait for their turn (see ARTS_AT_ONCE). */
    thrusts: 8,
    /** Knock-back speed added on every hit (m/s). */
    knockback: 4,
    /**
     * Pushed again and again an enemy stands firmer: pushes adding up to `full` m/s take `most` off the
     * next one, and it takes `seconds` to forget them. Nobody is held off for good.
     */
    brace: { full: 14, most: 0.8, seconds: 1.6 },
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
    /** How often it raises two, and three, of the hero's skills at once (else one). */
    two: 0.3,
    three: 0.1,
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
