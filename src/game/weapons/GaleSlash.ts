import { WEAPONS } from "../../content/upgrades";
import type { Effects } from "../../render/Effects";
import type { EnemySwarm } from "../EnemySwarm";
import { nextCooldown, type CombatContext, type Weapon } from "./Weapon";

export const GALE_COLOR = 0xa8ffd8;
/** Half the opening of a slash's cone (radians). */
export const SLASH_HALF_ANGLE = (55 * Math.PI) / 180;
/** Targets are looked for a little past the blade's reach: the hero steps into the swing. */
const SEEK_EXTRA = 2.5;
const MAX_SLASHES = 4;
const targets = new Int32Array(MAX_SLASHES);

/**
 * The directions (radians) toward up to `count` different nearby enemies, nearest first. Returns
 * how many were found.
 */
export function slashDirections(
  swarm: EnemySwarm,
  hx: number,
  hz: number,
  count: number,
  reach: number,
  out: Float32Array,
): number {
  const found = swarm.nearestAlive(hx, hz, Math.min(count, MAX_SLASHES), reach + SEEK_EXTRA, targets);
  for (let k = 0; k < found; k++) {
    const i = targets[k];
    out[k] = Math.atan2(swarm.z[i] - hz, swarm.x[i] - hx);
  }
  return found;
}

/** True if (x, z) lies in the cone from (ox, oz) facing `angle`, within `reach`. */
export function inCone(ox: number, oz: number, angle: number, reach: number, x: number, z: number): boolean {
  const dx = x - ox;
  const dz = z - oz;
  if (dx * dx + dz * dz > reach * reach) return false;
  let diff = Math.atan2(dz, dx) - angle;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  return Math.abs(diff) <= SLASH_HALF_ANGLE;
}

/**
 * Cut every enemy in the cone from (ox, oz) facing `angle`, calling `onHit` for each. Returns how
 * many were hit.
 */
export function slashCone(
  swarm: EnemySwarm,
  ox: number,
  oz: number,
  angle: number,
  reach: number,
  damage: number,
  onHit?: (i: number) => void,
): number {
  let hits = 0;
  swarm.forEachAliveInRadius(ox, oz, reach, (i) => {
    if (!inCone(ox, oz, angle, reach + swarm.kinds[swarm.kind[i]].radius, swarm.x[i], swarm.z[i])) return;
    swarm.damage(i, damage, ox, oz);
    hits++;
    onHit?.(i);
  });
  return hits;
}

/** A crescent drawn as a few short streaks along the blade's path. */
export function drawSlash(
  effects: Effects | undefined,
  ox: number,
  oz: number,
  angle: number,
  reach: number,
  color = GALE_COLOR,
): void {
  if (!effects) return;
  const r = reach * 0.75;
  const steps = 4;
  for (let k = 0; k < steps; k++) {
    const a0 = angle - SLASH_HALF_ANGLE + (k / steps) * SLASH_HALF_ANGLE * 2;
    const a1 = angle - SLASH_HALF_ANGLE + ((k + 1) / steps) * SLASH_HALF_ANGLE * 2;
    effects.zap(
      ox + Math.cos(a0) * r,
      oz + Math.sin(a0) * r,
      ox + Math.cos(a1) * r,
      oz + Math.sin(a1) * r,
      color,
      0.12,
    );
  }
}

/**
 * 疾風連斬 (the blademaster's own weapon): fast cone slashes at the nearest enemies. Each swing cuts
 * toward up to `slashes` different enemies; with nobody near, the blade waits and strikes the
 * moment someone steps in.
 */
export class GaleSlash implements Weapon {
  readonly id = "gale" as const;
  level = 1;
  private timer = 0.3;
  private readonly angles = new Float32Array(MAX_SLASHES);

  update(dt: number, ctx: CombatContext): void {
    const stats = WEAPONS.gale.levels[this.level - 1];
    this.timer -= dt;
    if (this.timer > 0) return;
    const { swarm, heroX, heroZ } = ctx;
    const reach = stats.reach * ctx.areaMul;
    const found = slashDirections(swarm, heroX, heroZ, stats.slashes, reach, this.angles);
    if (found === 0) {
      this.timer = 0;
      return;
    }
    this.timer += nextCooldown(ctx, stats.cooldown);
    for (let k = 0; k < found; k++) {
      const a = this.angles[k];
      slashCone(swarm, heroX, heroZ, a, reach, stats.damage);
      drawSlash(ctx.effects, heroX, heroZ, a, reach);
      ctx.cues?.emit(
        "galeSlash",
        heroX + Math.cos(a) * reach * 0.6,
        heroZ + Math.sin(a) * reach * 0.6,
        reach,
      );
    }
  }

  clear(): void {
    this.timer = 0.3;
  }
}
