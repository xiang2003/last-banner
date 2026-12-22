import { FUSIONS } from "../../../content/fusions";
import { biggest, densest } from "../evolved/targeting";
import { nextCooldown, shots, type CombatContext, type Weapon } from "../Weapon";

const S = FUSIONS.pilgrimLight.stats;
const MAX_PILLARS = 8;
/** A pillar looks for whom to walk to this often (seconds). */
const LOOK_EVERY = 0.5;

/**
 * 巡行聖光 (聖光審判＋再生): the pillars of light that come down do not go out. They walk to the enemies
 * by themselves (to an elite or boss together), burn what they pass over, and heal the hero who
 * stands in their light.
 */
export class PilgrimLight implements Weapon {
  readonly id = "holy" as const;
  readonly fusion = "pilgrimLight" as const;
  level = 5;
  /** Pillars standing (or coming down), and where they are. */
  count = 0;
  readonly x = new Float32Array(MAX_PILLARS);
  readonly z = new Float32Array(MAX_PILLARS);
  private timer = 0.8;
  private tick = 0;
  private readonly tx = new Float32Array(MAX_PILLARS);
  private readonly tz = new Float32Array(MAX_PILLARS);
  private readonly look = new Float32Array(MAX_PILLARS);
  private readonly lands = new Float32Array(MAX_PILLARS);
  private readonly ends = new Float32Array(MAX_PILLARS);
  private readonly landed = new Uint8Array(MAX_PILLARS);

  update(dt: number, ctx: CombatContext): void {
    const { heroX, heroZ, now } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) this.timer = this.callDown(ctx) ? nextCooldown(ctx, S.cooldown) : 0.25;
    this.tick -= dt;
    const burning = this.tick <= 0;
    if (burning) this.tick += S.tick;
    const radius = S.radius * ctx.areaMul;
    let lit = false;
    for (let k = this.count - 1; k >= 0; k--) {
      if (now < this.lands[k]) continue;
      if (!this.landed[k]) this.land(k, radius, ctx);
      if (now >= this.ends[k]) {
        this.remove(k);
        continue;
      }
      this.walk(k, dt, ctx);
      if (burning) this.burn(k, radius, ctx);
      lit ||= Math.hypot(this.x[k] - heroX, this.z[k] - heroZ) <= radius;
    }
    // Several lights heal no more than one.
    if (lit) ctx.heal?.(S.heal * dt);
  }

  clear(): void {
    this.count = 0;
    this.timer = 0.8;
    this.tick = 0;
  }

  /** Bring down one more pillar where it does the most. False when all walk already or nobody is near. */
  private callDown(ctx: CombatContext): boolean {
    const { swarm, heroX, heroZ } = ctx;
    if (this.count >= Math.min(MAX_PILLARS, shots(ctx, S.count))) return false;
    let t = biggest(swarm, heroX, heroZ, S.range);
    if (t < 0) t = densest(swarm, heroX, heroZ, S.range);
    if (t < 0) return false;
    const k = this.count++;
    this.x[k] = this.tx[k] = swarm.x[t];
    this.z[k] = this.tz[k] = swarm.z[t];
    this.look[k] = 0;
    this.landed[k] = 0;
    this.lands[k] = ctx.now + S.delay;
    this.ends[k] = ctx.now + S.delay + S.life;
    ctx.cues?.emit("pilgrimCall", this.x[k], this.z[k], S.radius * ctx.areaMul, S.delay);
    return true;
  }

  private land(k: number, radius: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    this.landed[k] = 1;
    swarm.forEachAliveInRadius(this.x[k], this.z[k], radius, (i) =>
      swarm.damage(i, S.damage, this.x[k], this.z[k]),
    );
    ctx.cues?.emit("holyStrike", this.x[k], this.z[k], radius);
  }

  /**
   * On to its prey: the elite or boss near the hero, else the nearest enemy, one that no other pillar
   * walks to if there is any.
   */
  private walk(k: number, dt: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    this.look[k] -= dt;
    if (this.look[k] <= 0) {
      this.look[k] += LOOK_EVERY;
      let t = biggest(swarm, heroX, heroZ, S.range);
      if (t < 0) t = this.nearestFree(k, ctx);
      this.tx[k] = t < 0 ? heroX : swarm.x[t];
      this.tz[k] = t < 0 ? heroZ : swarm.z[t];
    }
    const dx = this.tx[k] - this.x[k];
    const dz = this.tz[k] - this.z[k];
    const d = Math.hypot(dx, dz);
    const step = Math.min(d, S.speed * dt);
    if (step <= 0) return;
    this.x[k] += (dx / d) * step;
    this.z[k] += (dz / d) * step;
  }

  private nearestFree(k: number, ctx: CombatContext): number {
    const { swarm, heroX, heroZ } = ctx;
    const apart = S.radius * ctx.areaMul * 1.5;
    let best = -1;
    let bestD = Infinity;
    let nearest = -1;
    let nearestD = Infinity;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i) || swarm.invulnerable[i]) continue;
      const ex = swarm.x[i];
      const ez = swarm.z[i];
      if (Math.hypot(ex - heroX, ez - heroZ) > S.range) continue;
      const d = Math.hypot(ex - this.x[k], ez - this.z[k]);
      if (d < nearestD) {
        nearestD = d;
        nearest = i;
      }
      if (d >= bestD || this.taken(k, ex, ez, apart)) continue;
      bestD = d;
      best = i;
    }
    return best < 0 ? nearest : best;
  }

  /** Whether another pillar stands or walks within `apart` of (x, z). */
  private taken(k: number, x: number, z: number, apart: number): boolean {
    for (let j = 0; j < this.count; j++) {
      if (j === k) continue;
      if (Math.hypot(this.tx[j] - x, this.tz[j] - z) < apart) return true;
    }
    return false;
  }

  private burn(k: number, radius: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    swarm.forEachAliveInRadius(this.x[k], this.z[k], radius, (i) => {
      const share = swarm.kinds[swarm.kind[i]].raisable ? 1 : S.eliteMul;
      swarm.damage(i, S.burn * share, swarm.x[i], swarm.z[i]);
    });
    ctx.cues?.emit("pilgrimLight", this.x[k], this.z[k], radius);
  }

  private remove(k: number): void {
    const last = --this.count;
    for (const a of [this.x, this.z, this.tx, this.tz, this.look, this.lands, this.ends, this.landed])
      a[k] = a[last];
  }
}
