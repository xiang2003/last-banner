import { yawToward } from "./angles";
import type { EnemySwarm } from "./EnemySwarm";

/** How the figures of a pack go about it. */
export interface PackRules {
  /** Seconds before a new one moves, and that it stays in all. */
  wake: number;
  seconds: number;
  /** How far one looks for prey (m), from how near it strikes, and how fast it runs (m/s). */
  sight: number;
  reach: number;
  speed: number;
  /** Seconds between its blows. */
  every: number;
  /** They keep this far from each other (m; none: they may stand in one another). */
  apart?: number;
}

/** Seconds between one's looks for somebody to run at. */
const LOOK = 0.35;

/**
 * Figures in the shape of the crowd's kinds, on the hero's side: each runs at whoever of the enemies
 * is nearest and strikes, until its time is up. They have no bodies: nobody is in their way.
 */
export class Pack {
  /** Where each is, what it was, and until when it stays (in the pack's own time). */
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly yaw: Float32Array;
  readonly scale: Float32Array;
  readonly kind: Uint8Array;
  readonly until: Float32Array;
  count = 0;
  /** Since when each is here. */
  private readonly since: Float32Array;
  private readonly prey: Uint32Array;
  private readonly preyAt: Int32Array;
  private readonly look: Float32Array;
  private readonly hit: Float32Array;
  private readonly found = new Int32Array(1);
  private readonly columns: (Float32Array | Uint8Array | Uint32Array | Int32Array)[];

  constructor(
    readonly room: number,
    private readonly rules: PackRules,
  ) {
    const numbers = () => new Float32Array(room);
    this.x = numbers();
    this.z = numbers();
    this.yaw = numbers();
    this.scale = numbers();
    this.kind = new Uint8Array(room);
    this.until = numbers();
    this.since = numbers();
    this.prey = new Uint32Array(room);
    this.preyAt = new Int32Array(room);
    this.look = numbers();
    this.hit = numbers();
    const { x, z, yaw, scale, kind, until, since, prey, preyAt, look, hit } = this;
    this.columns = [x, z, yaw, scale, kind, until, since, prey, preyAt, look, hit];
  }

  /** One more, at (x, z) and at time `t`, in the shape of enemy `i`. False without room for it. */
  join(swarm: EnemySwarm, i: number, x: number, z: number, t: number): boolean {
    return this.enter(swarm, swarm.kind[i], x, z, swarm.yaw[i] + Math.PI, t);
  }

  /** The same in the shape of the crowd's `kind`, turned to `yaw`. */
  enter(swarm: EnemySwarm, kind: number, x: number, z: number, yaw: number, t: number): boolean {
    if (this.count >= this.room) return false;
    const k = this.count++;
    this.x[k] = x;
    this.z[k] = z;
    this.yaw[k] = yaw;
    this.scale[k] = swarm.kinds[kind].scale;
    this.kind[k] = kind;
    this.until[k] = t + this.rules.seconds;
    this.since[k] = t;
    this.prey[k] = 0;
    this.look[k] = t + this.rules.wake;
    this.hit[k] = 0;
    return true;
  }

  /** Seconds figure `k` has been here at time `t`. */
  age(k: number, t: number): number {
    return t - this.since[k];
  }

  /** A number of figure `k`'s own, for its looks: no two are in step. */
  seed(k: number): number {
    return this.since[k] * 7.3;
  }

  /** Figure `k` is gone; the last one takes its place. */
  leave(k: number): void {
    const last = --this.count;
    for (const column of this.columns) column[k] = column[last];
  }

  /**
   * Figure `k` runs at whoever is nearest; true when it strikes enemy `target` now. One without prey
   * goes to `home`, if there is one.
   */
  hunt(swarm: EnemySwarm, k: number, t: number, dt: number, home?: { x: number; z: number }): boolean {
    const { rules } = this;
    const idle = this.prey[k] === 0;
    if (t < this.look[k] && idle) {
      // (Not while it still gets up.)
      if (home && this.age(k, t) >= rules.wake) this.walk(k, home.x, home.z, dt, 0.2);
      return false;
    }
    let i = this.preyAt[k];
    if (!idle && (i >= swarm.count || swarm.uid[i] !== this.prey[k])) i = swarm.indexOf(this.prey[k]);
    if (t >= this.look[k] || i < 0 || !swarm.isAlive(i)) {
      this.look[k] = t + LOOK;
      const n = swarm.nearestAlive(this.x[k], this.z[k], 1, rules.sight, this.found);
      if (n === 0) {
        this.prey[k] = 0;
        return false;
      }
      i = this.found[0];
      this.prey[k] = swarm.uid[i];
    }
    this.preyAt[k] = i;
    const near = rules.reach + swarm.kinds[swarm.kind[i]].radius;
    if (!this.walk(k, swarm.x[i], swarm.z[i], dt, near) || t < this.hit[k]) return false;
    this.hit[k] = t + rules.every;
    return true;
  }

  /** Whom figure `k` is after: the enemy it has just struck. */
  target(k: number): number {
    return this.preyAt[k];
  }

  /** Nobody stands in anybody. */
  spread(): void {
    const { x, z, count } = this;
    const { apart } = this.rules;
    if (!apart) return;
    for (let a = 1; a < count; a++)
      for (let b = 0; b < a; b++) {
        const dx = x[a] - x[b];
        const dz = z[a] - z[b];
        const d = Math.hypot(dx, dz);
        if (d >= apart) continue;
        const half = (apart - d) / 2;
        // (Two on the very same spot part sideways.)
        const [ux, uz] = d > 1e-4 ? [dx / d, dz / d] : [1, 0];
        x[a] += ux * half;
        z[a] += uz * half;
        x[b] -= ux * half;
        z[b] -= uz * half;
      }
  }

  /** Figure `k` runs at (x, z), up to `near` of it; true when it is there. */
  private walk(k: number, x: number, z: number, dt: number, near: number): boolean {
    const dx = x - this.x[k];
    const dz = z - this.z[k];
    const d = Math.hypot(dx, dz) || 1;
    if (d <= near) {
      this.yaw[k] = yawToward(dx, dz);
      return true;
    }
    this.yaw[k] = yawToward(dx, dz);
    const step = Math.min(d - near * 0.8, this.rules.speed * dt) / d;
    this.x[k] += dx * step;
    this.z[k] += dz * step;
    return false;
  }
}
