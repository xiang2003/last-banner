import { FUSIONS } from "../../../content/fusions";
import { segmentDistance } from "../evolved/targeting";
import { slam } from "../HammerQuake";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";
import { Heading } from "./Heading";

const S = FUSIONS.abyssRift.stats;
const MAX_RIFTS = 4;

/**
 * 深淵地裂 (雷錘震地＋擴散): the hammer's blow tears the ground open along the way the hero walks, ahead
 * and behind, so whoever follows has to cross it. The rift burns what stands on it and swallows the
 * weak of the crowd whole.
 */
export class AbyssRift implements Weapon {
  readonly id = "quake" as const;
  readonly fusion = "abyssRift" as const;
  level = 5;
  /** Rifts open now, and enemies swallowed so far (for tests). */
  count = 0;
  swallowed = 0;
  private timer = 0.8;
  private readonly heading = new Heading();
  private readonly x = new Float32Array(MAX_RIFTS);
  private readonly z = new Float32Array(MAX_RIFTS);
  private readonly ux = new Float32Array(MAX_RIFTS);
  private readonly uz = new Float32Array(MAX_RIFTS);
  private readonly at = new Float32Array(MAX_RIFTS);
  private readonly tick = new Float32Array(MAX_RIFTS);

  update(dt: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ, now } = ctx;
    this.heading.update(dt, heroX, heroZ);
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, S.cooldown);
      const radius = S.radius * ctx.areaMul;
      slam(swarm, heroX, heroZ, radius, S.damage, now + S.root);
      ctx.cues?.emit("quake", heroX, heroZ, radius);
      this.open(ctx);
    }
    for (let k = this.count - 1; k >= 0; k--) {
      this.tick[k] -= dt;
      if (this.tick[k] <= 0) {
        this.tick[k] += S.tick;
        this.burn(k, ctx);
      }
      if (now - this.at[k] >= S.stay) this.close(k);
    }
  }

  clear(): void {
    this.count = 0;
    this.timer = 0.8;
    this.heading.clear();
  }

  private open(ctx: CombatContext): void {
    if (this.count >= MAX_RIFTS) return;
    const k = this.count++;
    this.x[k] = ctx.heroX;
    this.z[k] = ctx.heroZ;
    this.ux[k] = Math.cos(this.heading.angle);
    this.uz[k] = Math.sin(this.heading.angle);
    this.at[k] = ctx.now;
    this.tick[k] = 0.1;
    ctx.cues?.emit("abyssRift", ctx.heroX, ctx.heroZ, S.length * ctx.areaMul, this.heading.angle);
  }

  private burn(k: number, ctx: CombatContext): void {
    const { swarm, now } = ctx;
    const long = Math.min(S.length * ctx.areaMul, (now - this.at[k]) * S.speed);
    const width = S.width * ctx.areaMul;
    const x = this.x[k];
    const z = this.z[k];
    const ox = this.ux[k] * long;
    const oz = this.uz[k] * long;
    swarm.forEachAliveInRadius(x, z, long + width, (i) => {
      const ex = swarm.x[i];
      const ez = swarm.z[i];
      const kind = swarm.kinds[swarm.kind[i]];
      if (segmentDistance(ex, ez, x - ox, z - oz, x + ox, z + oz) > width + kind.radius * 0.5) return;
      const crowd = swarm.common(i);
      if (crowd && swarm.hp[i] < swarm.maxHp[i] * S.swallow) {
        this.swallowed++;
        ctx.cues?.emit("riftSwallow", ex, ez);
        // More than it has left, whatever the hero's own damage is multiplied by.
        swarm.damage(i, swarm.maxHp[i] * 2, ex, ez);
        return;
      }
      swarm.damage(i, S.burn * (crowd ? 1 : S.eliteMul), ex, ez);
      swarm.chill(i, now + S.tick * 2);
    });
  }

  private close(k: number): void {
    const last = --this.count;
    for (const a of [this.x, this.z, this.ux, this.uz, this.at, this.tick]) a[k] = a[last];
  }
}
