import type * as THREE from "three";
import { WEAPONS } from "../../content/upgrades";
import { nextCooldown, shots, type CombatContext, type Weapon } from "./Weapon";

const MAX_MISSILES = 32;
const RANGE = 12;
const HIT_RADIUS = 0.55;
const LIFETIME = 3;
/** How quickly a missile's heading swings toward its target (per second). */
const HOMING = 7;
const HEIGHT = 1.0;
const COLOR = 0xc07aff;

/**
 * 奧術飛彈: fans out missiles that home in on nearby enemies (one target each while targets last).
 * A missile whose target dies picks the enemy nearest to it instead.
 */
export class ArcaneMissiles implements Weapon {
  readonly id = "arcane" as const;
  level = 1;
  private timer = 0.7;
  private readonly targets = new Int32Array(8);
  private readonly one = new Int32Array(1);
  private count = 0;
  private readonly x = new Float32Array(MAX_MISSILES);
  private readonly z = new Float32Array(MAX_MISSILES);
  private readonly vx = new Float32Array(MAX_MISSILES);
  private readonly vz = new Float32Array(MAX_MISSILES);
  private readonly life = new Float32Array(MAX_MISSILES);
  /** Target by swarm uid (indices shift between frames). */
  private readonly target = new Uint32Array(MAX_MISSILES);
  private readonly orbs: (THREE.Mesh | null)[] = Array.from({ length: MAX_MISSILES }, () => null);

  get inFlight(): number {
    return this.count;
  }

  update(dt: number, ctx: CombatContext): void {
    const stats = WEAPONS.arcane.levels[this.level - 1];
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, stats.cooldown);
      this.volley(shots(ctx, stats.count), stats.speed, ctx);
    }
    this.fly(dt, stats.speed, stats.damage, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let m = 0; m < this.count; m++) this.releaseOrb(m, ctx);
    this.count = 0;
    this.timer = 0.7;
  }

  private volley(n: number, speed: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    const found = swarm.nearestAlive(heroX, heroZ, Math.min(n, this.targets.length), RANGE, this.targets);
    if (found === 0) return;
    for (let k = 0; k < n && this.count < MAX_MISSILES; k++) {
      const t = this.targets[k % found];
      // Fan out from the hero, then curve in: reads as magic rather than a straight shot.
      const a =
        Math.atan2(swarm.z[t] - heroZ, swarm.x[t] - heroX) + ((k % 2 ? 1 : -1) * (0.6 + 0.25 * k)) / 2;
      const m = this.count++;
      this.x[m] = heroX;
      this.z[m] = heroZ;
      this.vx[m] = Math.cos(a) * speed;
      this.vz[m] = Math.sin(a) * speed;
      this.life[m] = LIFETIME;
      this.target[m] = swarm.uid[t];
      this.orbs[m] = ctx.effects?.acquireOrb(COLOR) ?? null;
    }
  }

  private fly(dt: number, speed: number, damage: number, ctx: CombatContext): void {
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
      this.vx[m] += ((dx / d) * speed - this.vx[m]) * turn;
      this.vz[m] += ((dz / d) * speed - this.vz[m]) * turn;
      this.x[m] += this.vx[m] * dt;
      this.z[m] += this.vz[m] * dt;
      this.orbs[m]?.position.set(this.x[m], HEIGHT, this.z[m]);
      if (Math.hypot(swarm.x[t] - this.x[m], swarm.z[t] - this.z[m]) <= HIT_RADIUS + 0.4) {
        swarm.damage(t, damage, this.x[m], this.z[m]);
        ctx.effects?.ring(this.x[m], this.z[m], 0.6, COLOR, 0.15);
        ctx.cues?.emit("arcaneHit", this.x[m], this.z[m]);
        this.remove(m, ctx);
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
    this.orbs[m] = this.orbs[last];
    this.orbs[last] = null;
  }

  private releaseOrb(m: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[m];
    if (orb) ctx.effects?.releaseOrb(orb);
    this.orbs[m] = null;
  }
}
