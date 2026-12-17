import type * as THREE from "three";
import { WEAPONS } from "../../content/upgrades";
import { nextCooldown, shots, type CombatContext, type Weapon } from "./Weapon";

const MAX_BALLS = 32;
const RANGE = 14;
const HIT_RADIUS = 0.5;
const HEIGHT = 0.9;
const BLAST_COLOR = 0xff7a2a;

/**
 * 火球投擲: throws fireballs at the nearest enemies (one target each). A ball explodes on the first
 * enemy it touches or where its target stood, damaging everything in the blast radius.
 */
export class Fireball implements Weapon {
  readonly id = "fireball" as const;
  level = 1;
  private timer = 0.6;
  private readonly targets = new Int32Array(8);
  // In-flight balls (structure of arrays).
  private count = 0;
  private readonly x = new Float32Array(MAX_BALLS);
  private readonly z = new Float32Array(MAX_BALLS);
  private readonly dx = new Float32Array(MAX_BALLS);
  private readonly dz = new Float32Array(MAX_BALLS);
  private readonly left = new Float32Array(MAX_BALLS);
  private readonly orbs: (THREE.Mesh | null)[] = Array.from({ length: MAX_BALLS }, () => null);

  /** Balls currently flying (for tests and debugging). */
  get inFlight(): number {
    return this.count;
  }

  update(dt: number, ctx: CombatContext): void {
    const stats = WEAPONS.fireball.levels[this.level - 1];
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, stats.cooldown);
      this.volley(shots(ctx, stats.count), ctx);
    }
    this.fly(dt, stats.speed, stats.damage, stats.blastRadius * ctx.areaMul, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let b = 0; b < this.count; b++) this.releaseOrb(b, ctx);
    this.count = 0;
    this.timer = 0.6;
  }

  private volley(n: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    const found = swarm.nearestAlive(heroX, heroZ, n, RANGE, this.targets);
    for (let k = 0; k < found && this.count < MAX_BALLS; k++) {
      const t = this.targets[k];
      const tx = swarm.x[t] - heroX;
      const tz = swarm.z[t] - heroZ;
      const d = Math.hypot(tx, tz) || 1;
      const b = this.count++;
      this.x[b] = heroX;
      this.z[b] = heroZ;
      this.dx[b] = tx / d;
      this.dz[b] = tz / d;
      this.left[b] = d;
      this.orbs[b] = ctx.effects?.acquireOrb() ?? null;
    }
  }

  private fly(dt: number, speed: number, damage: number, blast: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    for (let b = this.count - 1; b >= 0; b--) {
      const step = Math.min(speed * dt, this.left[b]);
      this.x[b] += this.dx[b] * step;
      this.z[b] += this.dz[b] * step;
      this.left[b] -= step;
      this.orbs[b]?.position.set(this.x[b], HEIGHT, this.z[b]);

      const hit = this.left[b] <= 0 || swarm.anyAliveInRadius(this.x[b], this.z[b], HIT_RADIUS);
      if (!hit) continue;

      const bx = this.x[b];
      const bz = this.z[b];
      swarm.forEachAliveInRadius(bx, bz, blast, (i) => swarm.damage(i, damage, bx, bz));
      ctx.effects?.blast(bx, bz, blast, BLAST_COLOR);
      ctx.cues?.emit("fireballBlast", bx, bz, blast);
      this.remove(b, ctx);
    }
  }

  private remove(b: number, ctx: Pick<CombatContext, "effects">): void {
    this.releaseOrb(b, ctx);
    const last = --this.count;
    this.x[b] = this.x[last];
    this.z[b] = this.z[last];
    this.dx[b] = this.dx[last];
    this.dz[b] = this.dz[last];
    this.left[b] = this.left[last];
    this.orbs[b] = this.orbs[last];
    this.orbs[last] = null;
  }

  private releaseOrb(b: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[b];
    if (orb) ctx.effects?.releaseOrb(orb);
    this.orbs[b] = null;
  }
}
