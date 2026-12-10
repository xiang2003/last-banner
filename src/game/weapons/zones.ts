import type { EnemySwarm } from "../EnemySwarm";

/**
 * Circles of hurtful ground (poison clouds, fire trails), each until its own end time. They tick
 * together: an enemy standing where several overlap is still hit once per tick.
 */
export class GroundZones {
  count = 0;
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly radius: Float32Array;
  readonly until: Float32Array;
  /** Per enemy slot: the last tick that hit it (so overlapping zones hit once). */
  private stamps = new Uint32Array(0);
  private stamp = 0;

  constructor(readonly cap: number) {
    this.x = new Float32Array(cap);
    this.z = new Float32Array(cap);
    this.radius = new Float32Array(cap);
    this.until = new Float32Array(cap);
  }

  /**
   * Add a zone. When full, the zone nearest its end makes room, unless `evict` is false: then
   * nothing is added. Returns whether it was added.
   */
  add(x: number, z: number, radius: number, until: number, evict = true): boolean {
    let k = this.count;
    if (k >= this.cap) {
      if (!evict) return false;
      k = 0;
      for (let j = 1; j < this.count; j++) if (this.until[j] < this.until[k]) k = j;
    } else {
      this.count++;
    }
    this.x[k] = x;
    this.z[k] = z;
    this.radius[k] = radius;
    this.until[k] = until;
    return true;
  }

  /** Drop the zones that have run out. */
  expire(now: number): void {
    for (let k = this.count - 1; k >= 0; k--) {
      if (now < this.until[k]) continue;
      const last = --this.count;
      this.x[k] = this.x[last];
      this.z[k] = this.z[last];
      this.radius[k] = this.radius[last];
      this.until[k] = this.until[last];
    }
  }

  /** Call `hit` once for every living enemy inside at least one zone. */
  forEachInside(swarm: EnemySwarm, hit: (i: number) => void): void {
    if (this.count === 0) return;
    if (this.stamps.length < swarm.x.length) this.stamps = new Uint32Array(swarm.x.length);
    const stamp = ++this.stamp;
    const stamps = this.stamps;
    for (let k = 0; k < this.count; k++) {
      swarm.forEachAliveInRadius(this.x[k], this.z[k], this.radius[k], (i) => {
        if (stamps[i] === stamp) return;
        stamps[i] = stamp;
        hit(i);
      });
    }
  }

  clear(): void {
    this.count = 0;
  }
}
