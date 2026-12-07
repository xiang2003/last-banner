import type * as THREE from "three";
import type { Effects } from "../../render/Effects";
import type { EnemySwarm } from "../EnemySwarm";
import type { Soldier } from "./Soldier";

const MAX_SHOTS = 64;
const HIT_RADIUS = 0.45;
const HEIGHT = 1.0;

/**
 * Arrows and axes in flight. Each flies straight at where its target stood; it hits the first
 * enemy it touches, or lands where it was aimed. Positions are a structure of arrays; the shooter
 * is kept so a kill can be credited to it.
 */
export class Projectiles {
  count = 0;
  private readonly x = new Float32Array(MAX_SHOTS);
  private readonly z = new Float32Array(MAX_SHOTS);
  private readonly dx = new Float32Array(MAX_SHOTS);
  private readonly dz = new Float32Array(MAX_SHOTS);
  private readonly left = new Float32Array(MAX_SHOTS);
  private readonly speed = new Float32Array(MAX_SHOTS);
  private readonly damage = new Float32Array(MAX_SHOTS);
  private readonly splash = new Float32Array(MAX_SHOTS);
  private readonly owner: (Soldier | null)[] = Array.from({ length: MAX_SHOTS }, () => null);
  private readonly mesh: (THREE.Mesh | null)[] = Array.from({ length: MAX_SHOTS }, () => null);
  private readonly one = new Int32Array(1);
  // Splash hits run through one bound callback so impacts do not allocate closures.
  private hitDamage = 0;
  private hitX = 0;
  private hitZ = 0;
  private hitKills = 0;
  private hitCount = 0;
  private hitSwarm?: EnemySwarm;
  private readonly hitOne = (i: number): void => {
    this.hitCount++;
    if (this.hitSwarm!.damage(i, this.hitDamage, this.hitX, this.hitZ)) this.hitKills++;
  };

  constructor(private readonly effects?: Effects) {}

  fire(
    owner: Soldier,
    x: number,
    z: number,
    tx: number,
    tz: number,
    speed: number,
    damage: number,
    splash: number,
    color: number,
  ): void {
    if (this.count >= MAX_SHOTS) return;
    const ax = tx - x;
    const az = tz - z;
    const d = Math.hypot(ax, az) || 1;
    const b = this.count++;
    this.x[b] = x;
    this.z[b] = z;
    this.dx[b] = ax / d;
    this.dz[b] = az / d;
    this.left[b] = d;
    this.speed[b] = speed;
    this.damage[b] = damage;
    this.splash[b] = splash;
    this.owner[b] = owner;
    const mesh = this.effects?.acquireBolt(color) ?? null;
    if (mesh) mesh.rotation.set(0, Math.atan2(-ax, -az), 0);
    this.mesh[b] = mesh;
  }

  /**
   * Move every shot. On impact, `onImpact(owner, dealt, kills)` reports the damage it dealt in
   * total and how many enemies it killed.
   */
  update(
    dt: number,
    swarm: EnemySwarm,
    onImpact: (owner: Soldier, dealt: number, kills: number) => void,
  ): void {
    for (let b = this.count - 1; b >= 0; b--) {
      const step = Math.min(this.speed[b] * dt, this.left[b]);
      this.x[b] += this.dx[b] * step;
      this.z[b] += this.dz[b] * step;
      this.left[b] -= step;
      this.mesh[b]?.position.set(this.x[b], HEIGHT, this.z[b]);

      const touching = swarm.anyAliveInRadius(this.x[b], this.z[b], HIT_RADIUS);
      if (!touching && this.left[b] > 0) continue;
      const kills = this.impact(b, swarm);
      const owner = this.owner[b];
      if (owner) onImpact(owner, this.hitCount * this.damage[b], kills);
      this.remove(b);
    }
  }

  clear(): void {
    for (let b = 0; b < this.count; b++) this.release(b);
    this.count = 0;
  }

  private impact(b: number, swarm: EnemySwarm): number {
    const x = this.x[b];
    const z = this.z[b];
    if (this.splash[b] > 0) {
      this.hitSwarm = swarm;
      this.hitDamage = this.damage[b];
      this.hitX = x - this.dx[b];
      this.hitZ = z - this.dz[b];
      this.hitKills = 0;
      this.hitCount = 0;
      swarm.forEachAliveInRadius(x, z, this.splash[b], this.hitOne);
      this.effects?.ring(x, z, this.splash[b], 0xc8f070, 0.2);
      return this.hitKills;
    }
    this.hitCount = 0;
    if (swarm.nearestAlive(x, z, 1, HIT_RADIUS + 0.2, this.one) === 0) return 0;
    this.hitCount = 1;
    return swarm.damage(this.one[0], this.damage[b], x - this.dx[b], z - this.dz[b]) ? 1 : 0;
  }

  private remove(b: number): void {
    this.release(b);
    const last = --this.count;
    if (b === last) return;
    this.x[b] = this.x[last];
    this.z[b] = this.z[last];
    this.dx[b] = this.dx[last];
    this.dz[b] = this.dz[last];
    this.left[b] = this.left[last];
    this.speed[b] = this.speed[last];
    this.damage[b] = this.damage[last];
    this.splash[b] = this.splash[last];
    this.owner[b] = this.owner[last];
    this.mesh[b] = this.mesh[last];
    this.owner[last] = null;
    this.mesh[last] = null;
  }

  private release(b: number): void {
    const mesh = this.mesh[b];
    if (mesh) this.effects?.releaseBolt(mesh);
    this.mesh[b] = null;
    this.owner[b] = null;
  }
}
