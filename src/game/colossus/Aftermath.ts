import type { Cues } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";
import { GroundZones } from "../weapons/zones";

/** Seconds between two ticks of ground that has been set on fire. */
const BURN_TICK = 0.5;

/** Strike enemy `i` for `share` of the striker's power, and throw it back from (fromX, fromZ). */
export type Blow = (i: number, share: number, shove: number, fromX: number, fromZ: number) => void;

interface Ring {
  x: number;
  z: number;
  far: number;
  runs: number;
  /** Seconds it has run. */
  t: number;
  share: number;
  shove: number;
  /** Whom it has struck: the push must not carry anybody along with it, blow after blow. */
  struck: Set<number>;
}

/**
 * What the blows of a giant or a general leave behind: what is still to come, rings that run out, and
 * burning ground. It goes by the striker's own clock, and runs its course also once they have gone.
 */
export class Aftermath {
  /** The striker's own time (s). */
  clock = 0;
  private readonly pending: { at: number; act: () => void }[] = [];
  private readonly rings: Ring[] = [];
  private readonly fires = new GroundZones(12);
  private burnAt = 0;

  /** `burnShare`: what a second on burning ground costs whoever stands on it. */
  constructor(
    private readonly host: { swarm: EnemySwarm; cues?: Cues },
    private readonly blow: Blow,
    private readonly burnShare: number,
  ) {}

  /** Do `act` in `delay` seconds. */
  later(delay: number, act: () => void): void {
    this.pending.push({ at: this.clock + delay, act });
  }

  /** A ring that runs out from (x, z) to `far` in `runs` seconds and strikes whoever it passes. */
  ring(x: number, z: number, far: number, runs: number, share: number, shove: number): void {
    this.rings.push({ x, z, far, runs, t: 0, share, shove, struck: new Set() });
  }

  /** Ground at (x, z) that burns whoever stands on it. */
  burn(x: number, z: number, radius: number, seconds: number): void {
    this.fires.add(x, z, radius, this.clock + seconds);
    this.host.cues?.emit("colossusEmber", x, z, radius, seconds);
  }

  /** Another `own` seconds of the striker's time. */
  run(own: number): void {
    const { pending, rings, fires } = this;
    const { swarm } = this.host;
    this.clock += own;
    for (let k = 0; k < pending.length; k++) {
      if (this.clock < pending[k].at) continue;
      const [{ act }] = pending.splice(k--, 1);
      act();
    }
    for (let k = rings.length - 1; k >= 0; k--) {
      const r = rings[k];
      const from = (r.t / r.runs) * r.far;
      r.t = Math.min(r.runs, r.t + own);
      const to = (r.t / r.runs) * r.far;
      swarm.forEachAliveInRadius(r.x, r.z, to, (i) => {
        if (r.struck.has(swarm.uid[i]) || Math.hypot(swarm.x[i] - r.x, swarm.z[i] - r.z) < from) return;
        r.struck.add(swarm.uid[i]);
        this.blow(i, r.share, r.shove, r.x, r.z);
      });
      if (r.t >= r.runs) rings.splice(k, 1);
    }
    if (fires.count === 0 || this.clock < this.burnAt) return;
    this.burnAt = this.clock + BURN_TICK;
    fires.expire(this.clock);
    fires.forEachInside(swarm, (i) => this.blow(i, this.burnShare * BURN_TICK, 0, swarm.x[i], swarm.z[i]));
  }

  /** Nothing of it is left. */
  get idle(): boolean {
    return this.pending.length + this.rings.length + this.fires.count === 0;
  }

  clear(): void {
    this.pending.length = 0;
    this.rings.length = 0;
    this.fires.clear();
    this.burnAt = 0;
  }
}
