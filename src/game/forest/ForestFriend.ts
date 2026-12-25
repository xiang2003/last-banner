import type { Cues } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";

/** 森林之友: what the white stag does (content/secrets.ts has its numbers). */
export interface FriendDef {
  /** Seconds between two of its runs. */
  every: number;
  /** How fast it runs (m/s), how far, and how wide a way it makes. */
  speed: number;
  length: number;
  width: number;
  /** What it does to whoever is in its way, in healths of a common enemy of that minute. */
  strike: number;
  /** The common crowd flies this far aside (m), for so long, and lies there dazed (s). */
  toss: number;
  air: number;
  daze: number;
}

/** Ways it may come from, and how far beside the hero it passes (m), never over them. */
const WAYS = 8;
const ASIDE = [-2.6, 2.6] as const;
/** With nobody in the way it waits this long and looks again. */
const WAIT = 1;

/**
 * 森林之友, the boon of the forest's secret: every so often a white stag runs through the thickest of the
 * crowd near the hero and tosses whoever is in its way. Simulation only (render/forest/StagView draws it);
 * draws no random numbers.
 */
export class ForestFriend {
  def: FriendDef | null = null;
  running = false;
  x = 0;
  z = 0;
  /** Which way it runs (ground heading, radians), and how far it still has to go. */
  heading = 0;
  left = 0;
  private wait = 0;
  /** Whom it has met on this run, by uid. */
  private readonly met = new Set<number>();
  private readonly inWay: number[] = [];

  /** It comes to the hero from now on (none: no more, a new run). */
  use(def: FriendDef | null): void {
    this.def = def;
    this.running = false;
    this.left = 0;
    this.wait = 0.5;
  }

  /** `hp`: what a common enemy of this minute has. */
  update(dt: number, hx: number, hz: number, hp: number, swarm: EnemySwarm, cues?: Cues): void {
    const { def } = this;
    if (!def) return;
    if (!this.running) {
      this.wait -= dt;
      if (this.wait > 0) return;
      this.wait = this.setOut(hx, hz, swarm, cues) ? def.every : WAIT;
      return;
    }
    this.wait -= dt;
    const step = Math.min(this.left, def.speed * dt);
    this.x += Math.cos(this.heading) * step;
    this.z += Math.sin(this.heading) * step;
    this.left -= step;
    this.running = this.left > 0;
    this.trample(hp, swarm, cues);
  }

  /** Choose the way through the most enemies; false if there is nobody. */
  private setOut(hx: number, hz: number, swarm: EnemySwarm, cues?: Cues): boolean {
    const def = this.def!;
    let most = 0;
    for (let w = 0; w < WAYS; w++) {
      const heading = (w / WAYS) * Math.PI * 2 + 0.2;
      const dx = Math.cos(heading);
      const dz = Math.sin(heading);
      for (const aside of ASIDE) {
        const x = hx - dz * aside - (dx * def.length) / 2;
        const z = hz + dx * aside - (dz * def.length) / 2;
        let n = 0;
        for (let far = def.width; far < def.length; far += def.width * 2)
          swarm.forEachAliveInRadius(x + dx * far, z + dz * far, def.width, () => n++);
        if (n <= most) continue;
        most = n;
        this.x = x;
        this.z = z;
        this.heading = heading;
      }
    }
    if (most === 0) return false;
    this.running = true;
    this.left = def.length;
    this.met.clear();
    cues?.emit("stagRun", this.x, this.z, def.length, this.heading);
    return true;
  }

  private trample(hp: number, swarm: EnemySwarm, cues?: Cues): void {
    const def = this.def!;
    const { met, inWay } = this;
    inWay.length = 0;
    swarm.forEachAliveInRadius(this.x, this.z, def.width, (i) => {
      if (!met.has(swarm.uid[i])) inWay.push(i);
    });
    const dx = Math.cos(this.heading);
    const dz = Math.sin(this.heading);
    for (const i of inWay) {
      met.add(swarm.uid[i]);
      // To the side they stand on already, and a little along with it.
      const side = (swarm.x[i] - this.x) * -dz + (swarm.z[i] - this.z) * dx >= 0 ? 1 : -1;
      const x = swarm.x[i] + (-dz * side + dx * 0.5) * def.toss;
      const z = swarm.z[i] + (dx * side + dz * 0.5) * def.toss;
      cues?.emit("stagToss", swarm.x[i], swarm.z[i]);
      if (swarm.common(i)) swarm.toss(i, x, z, def.air, def.daze);
      swarm.damage(i, hp * def.strike, this.x, this.z);
    }
  }
}
