import type { EnemySwarm } from "../../EnemySwarm";

/** A barrel of 爆破大師's once he fights for the hero. */
export interface Keg {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  /** Seconds until it is down, and until it goes off (`of`: how many that were at first). */
  falls: number;
  left: number;
  readonly of: number;
}

/** One that has not gone off so long after its time never will: he has been called away (s). */
const LATE = 0.5;

/** His flare: it hangs over enemy `uid`. */
export interface Flare {
  readonly uid: number;
  left: number;
  readonly of: number;
}

/**
 * What 爆破大師 sets up as a general of the hero's. What it does to the enemies is his great move's
 * (game/generals/demolitionMaster.ts); this is where it stands meanwhile, for the view.
 */
export class Kegs {
  readonly list: Keg[] = [];
  flare: Flare | null = null;
  swarm: EnemySwarm | null = null;
  private nextId = 1;

  get busy(): boolean {
    return this.list.length > 0 || this.flare !== null;
  }

  /** One that is down in `falls` seconds, and goes off in `left`. */
  set(x: number, z: number, falls: number, left: number): Keg {
    const keg: Keg = { id: this.nextId++, x, z, falls, left, of: left };
    this.list.push(keg);
    return keg;
  }

  /** It goes off: he says when, by his own time. */
  goOff(keg: Keg): void {
    const k = this.list.indexOf(keg);
    if (k >= 0) this.list.splice(k, 1);
  }

  mark(swarm: EnemySwarm, i: number, seconds: number): void {
    this.swarm = swarm;
    this.flare = { uid: swarm.uid[i], left: seconds, of: seconds };
  }

  /** Whom the flare hangs over (their place in the swarm; −1: nobody). */
  marked(): number {
    const { flare, swarm } = this;
    const i = flare && swarm ? swarm.indexOf(flare.uid) : -1;
    return i >= 0 && swarm!.isAlive(i) ? i : -1;
  }

  update(dt: number): void {
    for (let k = this.list.length - 1; k >= 0; k--) {
      const keg = this.list[k];
      keg.falls -= dt;
      keg.left -= dt;
      if (keg.left <= -LATE) this.list.splice(k, 1);
    }
    if (!this.flare) return;
    this.flare.left -= dt;
    if (this.flare.left <= 0 || this.marked() < 0) this.flare = null;
  }

  clear(): void {
    this.list.length = 0;
    this.flare = null;
  }
}
