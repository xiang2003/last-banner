import type * as THREE from "three";
import { EVOLUTIONS } from "../../../content/evolutions";
import { nextCooldown, shots, type CombatContext, type Weapon } from "../Weapon";
import { densest, segmentDistance, turnToward } from "./targeting";

const VIOLET = 0xc07aff;
const VOID = 0x6b2cc0;
const RETRY = 0.3;

const MAX_MISSILES = 48;
const RANGE = 12;
const HIT_RADIUS = 0.95;
const LIFETIME = 3;
const HOMING = 7;
const HEIGHT = 1.0;

/**
 * 分裂飛彈: homing missiles that split in two on impact, each half chasing a different enemy.
 * Every volley spreads through the crowd.
 */
export class SplittingMissiles implements Weapon {
  readonly id = "arcane" as const;
  readonly form = "splitting" as const;
  level = 5;
  private timer = 0.6;
  private readonly targets = new Int32Array(8);
  private readonly one = new Int32Array(1);
  private readonly near = new Int32Array(4);
  private count = 0;
  private readonly x = new Float32Array(MAX_MISSILES);
  private readonly z = new Float32Array(MAX_MISSILES);
  private readonly vx = new Float32Array(MAX_MISSILES);
  private readonly vz = new Float32Array(MAX_MISSILES);
  private readonly life = new Float32Array(MAX_MISSILES);
  private readonly target = new Uint32Array(MAX_MISSILES);
  /** 1 for the halves of a split missile (they do not split again). */
  private readonly half = new Uint8Array(MAX_MISSILES);
  private readonly orbs: (THREE.Mesh | null)[] = Array.from({ length: MAX_MISSILES }, () => null);

  get inFlight(): number {
    return this.count;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.arcane.splitting.stats;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, s.cooldown);
      const { swarm, heroX, heroZ } = ctx;
      const count = shots(ctx, s.count);
      const found = swarm.nearestAlive(heroX, heroZ, Math.min(count, 8), RANGE, this.targets);
      const volley = found > 0 ? count : 0;
      for (let k = 0; k < volley; k++) {
        const t = this.targets[k % found];
        const a =
          Math.atan2(swarm.z[t] - heroZ, swarm.x[t] - heroX) + ((k % 2 ? 1 : -1) * (0.6 + 0.25 * k)) / 2;
        this.launch(heroX, heroZ, a, swarm.uid[t], 0, ctx);
      }
    }
    this.fly(dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let m = 0; m < this.count; m++) this.releaseOrb(m, ctx);
    this.count = 0;
    this.timer = 0.6;
  }

  private launch(x: number, z: number, angle: number, uid: number, half: number, ctx: CombatContext): void {
    if (this.count >= MAX_MISSILES) return;
    const speed = EVOLUTIONS.arcane.splitting.stats.speed;
    const m = this.count++;
    this.x[m] = x;
    this.z[m] = z;
    this.vx[m] = Math.cos(angle) * speed;
    this.vz[m] = Math.sin(angle) * speed;
    this.life[m] = LIFETIME;
    this.target[m] = uid;
    this.half[m] = half;
    this.orbs[m] = ctx.effects?.acquireOrb(half ? 0xecc8ff : VIOLET) ?? null;
  }

  private fly(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.arcane.splitting.stats;
    const { swarm } = ctx;
    const turn = 1 - Math.exp(-dt * HOMING);
    for (let m = this.count - 1; m >= 0; m--) {
      let t = swarm.indexOf(this.target[m]);
      if (t < 0 || !swarm.isAlive(t)) {
        t = swarm.nearestAlive(this.x[m], this.z[m], 1, RANGE, this.one) > 0 ? this.one[0] : -1;
        if (t >= 0) this.target[m] = swarm.uid[t];
      }
      this.life[m] -= dt;
      if (t < 0 || this.life[m] <= 0) {
        this.remove(m, ctx);
        continue;
      }
      const dx = swarm.x[t] - this.x[m];
      const dz = swarm.z[t] - this.z[m];
      const d = Math.hypot(dx, dz) || 1;
      this.vx[m] += ((dx / d) * s.speed - this.vx[m]) * turn;
      this.vz[m] += ((dz / d) * s.speed - this.vz[m]) * turn;
      this.x[m] += this.vx[m] * dt;
      this.z[m] += this.vz[m] * dt;
      this.orbs[m]?.position.set(this.x[m], HEIGHT, this.z[m]);
      if (Math.hypot(swarm.x[t] - this.x[m], swarm.z[t] - this.z[m]) > HIT_RADIUS) continue;

      const x = this.x[m];
      const z = this.z[m];
      const half = this.half[m];
      swarm.damage(t, half ? s.splitDamage : s.damage, x, z);
      ctx.effects?.ring(x, z, 0.6, VIOLET, 0.15);
      ctx.cues?.emit(half ? "arcaneHit" : "splitHit", x, z);
      this.remove(m, ctx);
      if (half) continue;
      // Split toward the nearest others, fanning out so the halves are seen to part.
      const found = swarm.nearestAlive(x, z, s.splits + 1, RANGE, this.near);
      let made = 0;
      for (let k = 0; k < found && made < s.splits; k++) {
        const c = this.near[k];
        if (c === t) continue;
        const a = Math.atan2(swarm.z[c] - z, swarm.x[c] - x) + (made % 2 ? 0.6 : -0.6);
        this.launch(x, z, a, swarm.uid[c], 1, ctx);
        made++;
      }
    }
  }

  private remove(m: number, ctx: Pick<CombatContext, "effects">): void {
    this.releaseOrb(m, ctx);
    const last = --this.count;
    this.x[m] = this.x[last];
    this.z[m] = this.z[last];
    this.vx[m] = this.vx[last];
    this.vz[m] = this.vz[last];
    this.life[m] = this.life[last];
    this.target[m] = this.target[last];
    this.half[m] = this.half[last];
    this.orbs[m] = this.orbs[last];
    this.orbs[last] = null;
  }

  private releaseOrb(m: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[m];
    if (orb) ctx.effects?.releaseOrb(orb);
    this.orbs[m] = null;
  }
}

/**
 * 奧術光束: a steady beam at the nearest enemy that burns through every enemy along its line.
 * Turns to follow; lines of enemies melt.
 */
export class ArcaneBeam implements Weapon {
  readonly id = "arcane" as const;
  readonly form = "beam" as const;
  level = 5;
  /** Where the beam points (radians, atan2(z, x)). */
  heading = 0;
  private tick = 0;
  private readonly one = new Int32Array(1);

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.arcane.beam.stats;
    const { swarm, heroX, heroZ } = ctx;
    const range = s.range * ctx.areaMul;
    if (swarm.nearestAlive(heroX, heroZ, 1, range, this.one) === 0) return;
    const t = this.one[0];
    this.heading = turnToward(
      this.heading,
      Math.atan2(swarm.z[t] - heroZ, swarm.x[t] - heroX),
      s.turnRate * dt,
    );
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick += s.tick * ctx.cooldownMul;
    const ex = heroX + Math.cos(this.heading) * range;
    const ez = heroZ + Math.sin(this.heading) * range;
    const width = s.width * ctx.areaMul;
    const mx = (heroX + ex) / 2;
    const mz = (heroZ + ez) / 2;
    let first = -1;
    let firstD = Infinity;
    swarm.forEachAliveInRadius(mx, mz, range / 2 + width, (i) => {
      if (segmentDistance(swarm.x[i], swarm.z[i], heroX, heroZ, ex, ez) > width) return;
      swarm.damage(i, s.damage, heroX, heroZ);
      const d = Math.hypot(swarm.x[i] - heroX, swarm.z[i] - heroZ);
      if (d < firstD) {
        firstD = d;
        first = i;
      }
    });
    ctx.effects?.zap(heroX, heroZ, ex, ez, VIOLET, s.tick * 1.6);
    ctx.cues?.emit("arcaneBeam", heroX, heroZ, range, this.heading);
    if (first >= 0) ctx.cues?.emit("arcaneHit", swarm.x[first], swarm.z[first]);
  }

  clear(): void {
    this.tick = 0;
  }
}

const MAX_HOLES = 3;
const HOLE_HEIGHT = 0.7;

/**
 * 虛空奇點: throws a black hole at the crowd. While it lasts it drags enemies in (elites and bosses
 * barely move) and grinds the ones at its core, then collapses in a burst. Gathers the crowd for
 * everything else.
 */
export class Singularity implements Weapon {
  readonly id = "arcane" as const;
  readonly form = "singularity" as const;
  level = 5;
  private timer = 0.8;
  private holes = 0;
  private readonly hx = new Float32Array(MAX_HOLES);
  private readonly hz = new Float32Array(MAX_HOLES);
  private readonly tx = new Float32Array(MAX_HOLES);
  private readonly tz = new Float32Array(MAX_HOLES);
  /** Seconds the hole has left once it has arrived (it travels first). */
  private readonly life = new Float32Array(MAX_HOLES);
  private readonly arrived = new Uint8Array(MAX_HOLES);
  private readonly tick = new Float32Array(MAX_HOLES);
  private readonly orbs: (THREE.Mesh | null)[] = Array.from({ length: MAX_HOLES }, () => null);

  get active(): number {
    return this.holes;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.arcane.singularity.stats;
    const { swarm, heroX, heroZ } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) {
      const t = this.holes < MAX_HOLES ? densest(swarm, heroX, heroZ, s.range) : -1;
      if (t < 0) this.timer = RETRY;
      else {
        this.timer += nextCooldown(ctx, s.cooldown);
        const h = this.holes++;
        this.hx[h] = heroX;
        this.hz[h] = heroZ;
        this.tx[h] = swarm.x[t];
        this.tz[h] = swarm.z[t];
        this.life[h] = s.life;
        this.arrived[h] = 0;
        this.tick[h] = 0;
        const orb = ctx.effects?.acquireOrb(VOID) ?? null;
        orb?.scale.setScalar(2.4);
        this.orbs[h] = orb;
      }
    }
    for (let h = this.holes - 1; h >= 0; h--) {
      if (!this.arrived[h]) this.travel(h, dt);
      else if (this.pull(h, dt, ctx)) this.collapse(h, ctx);
      this.orbs[h]?.position.set(this.hx[h], HOLE_HEIGHT, this.hz[h]);
    }
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let h = 0; h < this.holes; h++) this.releaseOrb(h, ctx);
    this.holes = 0;
    this.timer = 0.8;
  }

  private travel(h: number, dt: number): void {
    const s = EVOLUTIONS.arcane.singularity.stats;
    const dx = this.tx[h] - this.hx[h];
    const dz = this.tz[h] - this.hz[h];
    const d = Math.hypot(dx, dz);
    const step = s.speed * dt;
    if (d <= step) {
      this.hx[h] = this.tx[h];
      this.hz[h] = this.tz[h];
      this.arrived[h] = 1;
      return;
    }
    this.hx[h] += (dx / d) * step;
    this.hz[h] += (dz / d) * step;
  }

  /** Drag and grind; returns true when the hole's time is up. */
  private pull(h: number, dt: number, ctx: CombatContext): boolean {
    const s = EVOLUTIONS.arcane.singularity.stats;
    const { swarm } = ctx;
    const x = this.hx[h];
    const z = this.hz[h];
    const reach = s.pull * ctx.areaMul;
    swarm.forEachAliveInRadius(x, z, reach, (i) => {
      const dx = x - swarm.x[i];
      const dz = z - swarm.z[i];
      const d = Math.hypot(dx, dz);
      if (d < 0.3) return;
      // Knockback resistance is also pull resistance: bosses barely move.
      const step = Math.min(d - 0.3, s.pullSpeed * swarm.kinds[swarm.kind[i]].knockback * dt);
      swarm.x[i] += (dx / d) * step;
      swarm.z[i] += (dz / d) * step;
    });
    this.tick[h] -= dt;
    if (this.tick[h] <= 0) {
      this.tick[h] += s.tick;
      const core = s.core * ctx.areaMul;
      swarm.forEachAliveInRadius(x, z, core, (i) => swarm.damage(i, s.damage, x, z));
      ctx.effects?.ring(x, z, reach, VOID, s.tick * 1.5);
    }
    this.life[h] -= dt;
    return this.life[h] <= 0;
  }

  private collapse(h: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.arcane.singularity.stats;
    const x = this.hx[h];
    const z = this.hz[h];
    const radius = s.finalRadius * ctx.areaMul;
    ctx.swarm.forEachAliveInRadius(x, z, radius, (i) => ctx.swarm.damage(i, s.finalDamage, x, z));
    ctx.effects?.blast(x, z, radius, VIOLET, 0.45);
    ctx.cues?.emit("voidBurst", x, z, radius);
    this.releaseOrb(h, ctx);
    const last = --this.holes;
    this.hx[h] = this.hx[last];
    this.hz[h] = this.hz[last];
    this.tx[h] = this.tx[last];
    this.tz[h] = this.tz[last];
    this.life[h] = this.life[last];
    this.arrived[h] = this.arrived[last];
    this.tick[h] = this.tick[last];
    this.orbs[h] = this.orbs[last];
    this.orbs[last] = null;
  }

  private releaseOrb(h: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[h];
    if (orb) ctx.effects?.releaseOrb(orb);
    this.orbs[h] = null;
  }
}
