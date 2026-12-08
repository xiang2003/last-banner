import { WEAPONS } from "../../content/upgrades";
import type { EnemySwarm } from "../EnemySwarm";
import { nextCooldown, type CombatContext, type Weapon } from "./Weapon";

export const QUAKE_COLOR = 0xffc85a;
/** Seconds between the slam and its aftershock. */
export const AFTERSHOCK_DELAY = 0.3;
const MAX_SHOCKS = 4;

/** Hit and root everything within `radius` of (x, z). Returns how many were hit. */
export function slam(
  swarm: EnemySwarm,
  x: number,
  z: number,
  radius: number,
  damage: number,
  rootUntil: number,
  onHit?: (i: number) => void,
): number {
  let hits = 0;
  swarm.forEachAliveInRadius(x, z, radius, (i) => {
    swarm.damage(i, damage, x, z);
    swarm.root(i, rootUntil);
    hits++;
    onHit?.(i);
  });
  return hits;
}

/**
 * 雷錘震地 (the thane's own weapon): the hammer hits the ground around the hero, hurting and
 * rooting the crowd; a moment later an aftershock rolls through the ring beyond it.
 */
export class HammerQuake implements Weapon {
  readonly id = "quake" as const;
  level = 1;
  private timer = 0.8;
  private shocks = 0;
  private readonly sx = new Float32Array(MAX_SHOCKS);
  private readonly sz = new Float32Array(MAX_SHOCKS);
  private readonly inner = new Float32Array(MAX_SHOCKS);
  private readonly outer = new Float32Array(MAX_SHOCKS);
  private readonly at = new Float32Array(MAX_SHOCKS);

  update(dt: number, ctx: CombatContext): void {
    const stats = WEAPONS.quake.levels[this.level - 1];
    const { swarm, heroX, heroZ, now } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, stats.cooldown);
      const radius = stats.radius * ctx.areaMul;
      slam(swarm, heroX, heroZ, radius, stats.damage, now + stats.root);
      ctx.effects?.blast(heroX, heroZ, radius, QUAKE_COLOR, 0.3);
      ctx.cues?.emit("quake", heroX, heroZ, radius);
      if (this.shocks < MAX_SHOCKS) {
        const s = this.shocks++;
        this.sx[s] = heroX;
        this.sz[s] = heroZ;
        this.inner[s] = radius;
        this.outer[s] = stats.aftershock * ctx.areaMul;
        this.at[s] = now + AFTERSHOCK_DELAY;
      }
    }
    for (let s = this.shocks - 1; s >= 0; s--) {
      if (now < this.at[s]) continue;
      const x = this.sx[s];
      const z = this.sz[s];
      const inner = this.inner[s];
      swarm.forEachAliveInRadius(x, z, this.outer[s], (i) => {
        const d = Math.hypot(swarm.x[i] - x, swarm.z[i] - z);
        if (d >= inner) swarm.damage(i, stats.shockDamage, x, z);
      });
      ctx.effects?.ring(x, z, this.outer[s], QUAKE_COLOR, 0.3);
      ctx.cues?.emit("aftershock", x, z, this.outer[s]);
      const last = --this.shocks;
      this.sx[s] = this.sx[last];
      this.sz[s] = this.sz[last];
      this.inner[s] = this.inner[last];
      this.outer[s] = this.outer[last];
      this.at[s] = this.at[last];
    }
  }

  /** Aftershocks waiting to roll (for tests). */
  get pending(): number {
    return this.shocks;
  }

  clear(): void {
    this.timer = 0.8;
    this.shocks = 0;
  }
}
