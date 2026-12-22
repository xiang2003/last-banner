import { FUSIONS } from "../../../content/fusions";
import type { Shot } from "../../../render/vfx/Shots";
import { biggest, densest } from "../evolved/targeting";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

const S = FUSIONS.bloodTornado.stats;
const COLOR = FUSIONS.bloodTornado.color;
const MAX_TORNADOES = 3;
/** A tornado looks for its prey this often (seconds), among what is this near the hero. */
const LOOK_EVERY = 0.35;
const LEASH = 11;
/** How quickly its course bends toward the prey (per second). */
const TURN = 2.6;
/** Enemies are dragged no closer to the eye than this. */
const EYE = 0.45;

/**
 * 噬血龍捲 (旋風劍斬＋嗜血): the slash around the hero goes on, and every few seconds it sends off a
 * tornado that hunts through the crowd by itself, drags whatever it catches along and grows with every
 * kill. When it dies down it gives life back.
 */
export class BloodTornado implements Weapon {
  readonly id = "whirl" as const;
  readonly fusion = "bloodTornado" as const;
  level = 5;
  /** Tornadoes on the field, and where they are. */
  count = 0;
  readonly x = new Float32Array(MAX_TORNADOES);
  readonly z = new Float32Array(MAX_TORNADOES);
  readonly kills = new Float32Array(MAX_TORNADOES);
  private slash = 0.4;
  private launch = 0.8;
  private readonly vx = new Float32Array(MAX_TORNADOES);
  private readonly vz = new Float32Array(MAX_TORNADOES);
  private readonly tx = new Float32Array(MAX_TORNADOES);
  private readonly tz = new Float32Array(MAX_TORNADOES);
  private readonly look = new Float32Array(MAX_TORNADOES);
  private readonly tick = new Float32Array(MAX_TORNADOES);
  private readonly left = new Float32Array(MAX_TORNADOES);
  private readonly orbs: (Shot | null)[] = Array.from({ length: MAX_TORNADOES }, () => null);

  /** How big (and strong) tornado `k` has grown. */
  size(k: number): number {
    return 1 + Math.min(S.maxGrowth, this.kills[k] * S.growth);
  }

  update(dt: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    this.slash -= dt;
    if (this.slash <= 0) {
      this.slash += nextCooldown(ctx, S.cooldown);
      const radius = S.radius * ctx.areaMul;
      swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => swarm.damage(i, S.damage, heroX, heroZ));
      ctx.cues?.emit("bloodWhirl", heroX, heroZ, radius);
    }
    this.launch -= dt;
    if (this.launch <= 0) {
      this.launch += S.every * ctx.cooldownMul;
      this.send(ctx);
    }
    for (let k = this.count - 1; k >= 0; k--) {
      this.travel(k, dt, ctx);
      this.drag(k, dt, ctx);
      this.left[k] -= dt;
      if (this.left[k] <= 0) this.dieDown(k, ctx);
    }
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let k = 0; k < this.count; k++) this.release(k, ctx);
    this.count = 0;
    this.slash = 0.4;
    this.launch = 0.8;
  }

  private send(ctx: CombatContext): void {
    if (this.count >= MAX_TORNADOES) return;
    const k = this.count++;
    this.x[k] = this.tx[k] = ctx.heroX;
    this.z[k] = this.tz[k] = ctx.heroZ;
    this.vx[k] = 0;
    this.vz[k] = 0;
    this.look[k] = 0;
    this.tick[k] = S.tick;
    this.left[k] = S.life;
    this.kills[k] = 0;
    this.orbs[k] = ctx.effects?.acquireShot("tornado", COLOR) ?? null;
    ctx.cues?.emit("tornadoRise", ctx.heroX, ctx.heroZ, S.pull * ctx.areaMul);
  }

  /** Hunt: the biggest elite or boss near the hero first, else the thickest of the crowd around. */
  private travel(k: number, dt: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    this.look[k] -= dt;
    if (this.look[k] <= 0) {
      this.look[k] += LOOK_EVERY;
      let t = biggest(swarm, heroX, heroZ, LEASH);
      if (t < 0) t = densest(swarm, this.x[k], this.z[k], LEASH);
      const lost = t < 0 || Math.hypot(this.x[k] - heroX, this.z[k] - heroZ) > LEASH * 1.4;
      this.tx[k] = lost ? heroX : swarm.x[t];
      this.tz[k] = lost ? heroZ : swarm.z[t];
    }
    const dx = this.tx[k] - this.x[k];
    const dz = this.tz[k] - this.z[k];
    const d = Math.hypot(dx, dz) || 1;
    // Slower on top of its prey, so that it stays there instead of swinging past.
    const speed = Math.min(S.speed, 0.8 + d * 3);
    const turn = 1 - Math.exp(-dt * TURN);
    this.vx[k] += ((dx / d) * speed - this.vx[k]) * turn;
    this.vz[k] += ((dz / d) * speed - this.vz[k]) * turn;
    this.x[k] += this.vx[k] * dt;
    this.z[k] += this.vz[k] * dt;
    const orb = this.orbs[k];
    if (!orb) return;
    orb.position.set(this.x[k], 0, this.z[k]);
    orb.rotation.y -= dt * 11;
    // It rises out of the ground and sinks back at the end.
    const grown = Math.min(1, (S.life - this.left[k]) * 3, this.left[k] * 3);
    orb.scale.setScalar(Math.max(0.05, grown) * this.size(k) * ctx.areaMul);
  }

  private drag(k: number, dt: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    const x = this.x[k];
    const z = this.z[k];
    const size = this.size(k) * ctx.areaMul;
    swarm.forEachAliveInRadius(x, z, S.pull * size, (i) => {
      // What cannot be knocked back cannot be dragged either: bosses stay where they are.
      const grip = swarm.kinds[swarm.kind[i]].knockback;
      if (grip <= 0) return;
      const dx = x - swarm.x[i];
      const dz = z - swarm.z[i];
      const d = Math.hypot(dx, dz);
      const step = d > EYE ? Math.min(d - EYE, S.pullSpeed * grip * dt) / d : 0;
      swarm.x[i] += dx * step + this.vx[k] * grip * dt;
      swarm.z[i] += dz * step + this.vz[k] * grip * dt;
    });
    this.tick[k] -= dt;
    if (this.tick[k] > 0) return;
    this.tick[k] += S.tick;
    const damage = S.grind * this.size(k);
    ctx.cues?.emit("tornado", x, z, S.pull * size);
    swarm.forEachAliveInRadius(x, z, S.core * size, (i) => {
      // Hit from where it stands: the pull moves it, not the blow.
      const share = swarm.kinds[swarm.kind[i]].raisable ? 1 : S.eliteMul;
      if (swarm.damage(i, damage * share, swarm.x[i], swarm.z[i])) this.kills[k]++;
    });
  }

  private dieDown(k: number, ctx: CombatContext): void {
    const heal = Math.min(S.maxHeal, this.kills[k] * S.heal);
    if (heal > 0) {
      ctx.heal?.(heal);
      ctx.cues?.emit("tornadoHeal", ctx.heroX, ctx.heroZ);
    }
    ctx.cues?.emit("tornadoEnd", this.x[k], this.z[k], S.pull * this.size(k) * ctx.areaMul, this.kills[k]);
    this.release(k, ctx);
    const last = --this.count;
    for (const a of [this.x, this.z, this.vx, this.vz, this.tx, this.tz, this.look, this.tick, this.left])
      a[k] = a[last];
    this.kills[k] = this.kills[last];
    this.orbs[k] = this.orbs[last];
    this.orbs[last] = null;
  }

  private release(k: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[k];
    if (orb) ctx.effects?.releaseShot(orb);
    this.orbs[k] = null;
  }
}
