import { WEAPONS } from "../../content/upgrades";
import { nextCooldown, type CombatContext, type Weapon } from "./Weapon";

const COLOR = 0x9ad8ff;
const MAX_HITS = 16;
/** With nobody in range, look again this soon instead of waiting a whole cooldown. */
const RETRY = 0.2;

/** 連鎖閃電: strikes the nearest enemy, then jumps to the nearest enemy not yet hit, and so on. */
export class ChainLightning implements Weapon {
  readonly id = "chain" as const;
  level = 1;
  private timer = 0.8;
  private readonly hit = new Int32Array(MAX_HITS);
  private readonly near = new Int32Array(MAX_HITS + 1);

  update(dt: number, ctx: CombatContext): void {
    const stats = WEAPONS.chain.levels[this.level - 1];
    this.timer -= dt;
    if (this.timer > 0) return;
    const { swarm, heroX, heroZ } = ctx;
    if (swarm.nearestAlive(heroX, heroZ, 1, stats.range * ctx.areaMul, this.near) === 0) {
      this.timer = RETRY;
      return;
    }
    this.timer += nextCooldown(ctx, stats.cooldown);
    let px = heroX;
    let pz = heroZ;
    let target = this.near[0];
    let n = 0;
    // Damage never removes an instance mid-frame (corpses stay until the swarm's update), so the
    // indices stay valid for the whole chain.
    while (target >= 0 && n <= stats.jumps && n < MAX_HITS) {
      const tx = swarm.x[target];
      const tz = swarm.z[target];
      ctx.effects?.zap(px, pz, tx, tz, COLOR);
      ctx.cues?.emit("chainHit", tx, tz);
      swarm.damage(target, stats.damage, px, pz);
      this.hit[n++] = target;
      px = tx;
      pz = tz;
      target = this.nextTarget(ctx, px, pz, stats.jumpRange * ctx.areaMul, n);
    }
  }

  clear(): void {
    this.timer = 0.8;
  }

  private nextTarget(ctx: CombatContext, x: number, z: number, range: number, hits: number): number {
    const found = ctx.swarm.nearestAlive(x, z, Math.min(hits + 1, this.near.length), range, this.near);
    for (let k = 0; k < found; k++) {
      const c = this.near[k];
      let seen = false;
      for (let h = 0; h < hits && !seen; h++) seen = this.hit[h] === c;
      if (!seen) return c;
    }
    return -1;
  }
}
