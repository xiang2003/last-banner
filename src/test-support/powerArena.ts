/**
 * A training ground that measures what a weapon is worth: the hero walks in circles, now close in and
 * now further out, chased by a crowd that is refilled as it dies or by one boss, and every point of
 * health lost is counted. Used to compare a fused skill with the evolved forms it replaces
 * (fusion.sim.test.ts).
 */
import { BALANCE } from "../content/balance";
import { ENEMY_INDEX } from "../content/enemies";
import { AWAKEN, CRIT, MULTI_SHOT_WEAPONS, PASSIVES, type PassiveId } from "../content/upgrades";
import type { CombatContext, Weapon } from "../game/weapons";
import { seededRng } from "../util/rng";
import { makeGameSwarm, makeGems } from "./fixtures";

/**
 * "crowd": as many weak enemies as the ninth minute brings, so a strong weapon runs out of them;
 * "horde": the same crowd with far more health (endless mode), which shows what the weapon could do;
 * "boss": one enemy that cannot be pushed.
 */
export type PowerScene = "crowd" | "horde" | "boss";

const STEP = 1 / 30;
const SECONDS = 40;
/** The first seconds are not counted: the crowd is still walking in and slow weapons are winding up. */
const WARM_UP = 6;
/** Enemies kept alive around the hero, and their health. */
const CROWD = 120;
const HP = { crowd: 50, horde: 400 };
/** The hero walks this fast round a circle whose radius swings between 1.5 and 4.5 m. */
const HERO_SPEED = 4;
const WALK_RADIUS = 3;
const WALK_SWING = 1.5;
/** Gems lying round the hero in the boss fight (the crowd leaves its own). */
const GEMS_ABOUT = 8;

/** Damage per second `weapon` deals in `scene`, overkill left out, with `passive` at its max level. */
export function measurePower(weapon: Weapon, scene: PowerScene, passive?: PassiveId, seed = 1): number {
  const { swarm, time } = makeGameSwarm(seededRng(seed));
  const gems = makeGems(BALANCE.xp.maxGems);
  let dealt = 0;
  let healed = 0;
  let speed = HERO_SPEED;
  let pickup: number = BALANCE.hero.pickupRadius;
  const ctx: CombatContext = {
    swarm,
    gems,
    heroX: 0,
    heroZ: 0,
    now: 0,
    areaMul: 1,
    cooldownMul: 1,
    rng: seededRng(seed + 1),
    heal: (amount) => {
      healed += amount;
    },
  };
  if (passive) {
    const stats: Record<string, number> = PASSIVES[passive].levels[PASSIVES[passive].levels.length - 1];
    speed *= stats.moveSpeedMul ?? 1;
    pickup *= stats.pickupRadiusMul ?? 1;
    ctx.areaMul = stats.areaMul ?? 1;
    ctx.cooldownMul = stats.cooldownMul ?? 1;
    if (passive === "haste") ctx.echoChance = AWAKEN.haste.chance;
    if (passive === "area") swarm.extraKnockback = AWAKEN.area.knockback;
    if (passive === "keen") {
      swarm.critChance = stats.critChance;
      swarm.critMul = AWAKEN.keen.critMul;
      swarm.critRng = seededRng(seed + 2);
    } else swarm.critMul = CRIT.mul;
    if (passive === "multicast" && MULTI_SHOT_WEAPONS.has(weapon.id)) {
      swarm.damageMul = stats.shotDamageMul;
      ctx.extraShots = stats.extraShots + AWAKEN.multicast.extraShots;
    }
  }
  swarm.source = weapon.id;
  swarm.onDamage = (_kind, _id, amount) => {
    if (ctx.now >= WARM_UP) dealt += amount;
  };
  swarm.onDeath = (x, z) => gems.drop(x, z, 1);
  if (scene === "boss") swarm.spawnAt(3, 0, 1e9, ENEMY_INDEX.deathKnight, 0, 0);
  const scatter = seededRng(seed + 3);
  let turned = 0;
  while (ctx.now < WARM_UP + SECONDS) {
    if (scene !== "boss") while (swarm.alive < CROWD && swarm.spawn(ctx.heroX, ctx.heroZ, HP[scene]) >= 0);
    const radius = WALK_RADIUS + WALK_SWING * Math.sin(ctx.now * 0.5);
    turned += (speed * STEP) / radius;
    ctx.heroX = Math.cos(turned) * radius;
    ctx.heroZ = Math.sin(turned) * radius;
    if (scene === "boss" && gems.count < GEMS_ABOUT) {
      const a = scatter() * Math.PI * 2;
      gems.drop(ctx.heroX + Math.cos(a) * 8, ctx.heroZ + Math.sin(a) * 8, 1);
    }
    time.value += STEP;
    ctx.now = time.value;
    weapon.level = 5;
    weapon.update(STEP, ctx);
    swarm.update(STEP, ctx.heroX, ctx.heroZ, 0.5, 0.25);
    gems.update(STEP, ctx.now, ctx.heroX, ctx.heroZ, pickup);
  }
  lastHealing = healed / (WARM_UP + SECONDS);
  return dealt / SECONDS;
}

/** Health per second the weapon measured last gave back. */
export let lastHealing = 0;
