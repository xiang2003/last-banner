import { LAVA } from "../../content/omens";
import type { EnemySwarm, Heading } from "../EnemySwarm";
import type { MoveVector } from "../Input";
import { blow, type Omen, type OmenContext } from "./Omen";

/** An island: where it stands, how wide it is, and when it rose and goes down (the omen's own clock). */
export interface Isle {
  x: number;
  z: number;
  radius: number;
  born: number;
  until: number;
}

/** Places tried for the next island before it waits a while. */
const TRIES = 14;

/**
 * 岩漿地板, the children's game in earnest: the ground is lava, and islands rise out of it and go
 * down again, each within reach of the last. The hero burns off them; so does everybody else, but
 * they come all the same.
 */
export class Lava implements Omen {
  readonly id = "lava";
  readonly isles: Isle[] = [];
  /** Seconds the hero has been in the lava. */
  burning = 0;
  private next = 0;
  private hurtAt = 0;
  private part = 0;
  private swarm: EnemySwarm | null = null;
  private t = 0;

  start(c: OmenContext): void {
    this.raise(c, c.hx, c.hz, LAVA.radius[1], -LAVA.rises);
    this.near(c);
    this.near(c);
    this.next = LAVA.every;
  }

  update(c: OmenContext): void {
    const { isles } = this;
    const { t } = c;
    this.t = t;
    for (let k = isles.length - 1; k >= 0; k--) {
      const isle = isles[k];
      const far = Math.hypot(isle.x - c.hx, isle.z - c.hz) > LAVA.far;
      if (t < isle.until && !far) continue;
      isles.splice(k, 1);
      c.cues?.emit("omenSink", isle.x, isle.z, isle.radius);
    }
    if (t >= this.next) {
      this.next = t + LAVA.every;
      if (isles.length < LAVA.most) this.near(c);
    }
    this.scald(c);
    if (this.stands(c.hx, c.hz)) {
      this.burning = 0;
      return;
    }
    this.burning += c.dt;
    if (this.burning < LAVA.grace || t < this.hurtAt) return;
    this.hurtAt = t + LAVA.tick;
    if (c.hero.takeDamage(LAVA.hurt, c.now)) c.cues?.emit("omenSear", c.hx, c.hz, 1);
  }

  hold(c: OmenContext): void {
    this.swarm = c.swarm;
  }

  /** They wade: slower than they walk. */
  heading(i: number, way: Heading): void {
    const { x, z } = this.swarm!;
    if (this.stands(x[i], z[i])) return;
    way.x *= LAVA.wade;
    way.z *= LAVA.wade;
  }

  /** How far (m) an island reaches now: it grows as it rises, and shrinks a little as it goes down. */
  reach(isle: Isle): number {
    const up = Math.min(1, Math.max(0, (this.t - isle.born) / LAVA.rises));
    return isle.radius * up * (1 - 0.18 * this.sinking(isle));
  }

  /** How far gone it is, 0–1. */
  sinking(isle: Isle): number {
    return Math.max(0, 1 - (isle.until - this.t) / LAVA.sinks);
  }

  /** Is there ground under (x, z)? */
  stands(x: number, z: number): boolean {
    return this.isles.some((isle) => Math.hypot(x - isle.x, z - isle.z) <= this.reach(isle));
  }

  /** The way to a place to stand for one at (x, z); null where it is. */
  refuge(x: number, z: number, into: MoveVector): MoveVector | null {
    let best: Isle | null = null;
    let least = Infinity;
    for (const isle of this.isles) {
      const left = isle.until - this.t;
      const d = Math.max(0, Math.hypot(x - isle.x, z - isle.z) - isle.radius * 0.5);
      // One that is about to go is worth little.
      const cost = d + (left < LAVA.sinks ? 5 : 0) + Math.max(0, 3 - left) * 0.4;
      if (cost < least) {
        least = cost;
        best = isle;
      }
    }
    if (!best) return null;
    const dx = best.x - x;
    const dz = best.z - z;
    const d = Math.hypot(dx, dz);
    if (d < best.radius * 0.5) return null;
    into.x = dx / d;
    into.z = dz / d;
    return into;
  }

  /** Everybody who wades through it burns, bosses as much as the crowd. */
  private scald(c: OmenContext): void {
    if (c.t < this.part) return;
    this.part = c.t + LAVA.part;
    const { swarm } = c;
    const amount = LAVA.burn * LAVA.part * c.baseHp;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const [x, z] = [swarm.x[i], swarm.z[i]];
      if (this.stands(x, z)) continue;
      blow(c, this.id, i, amount, x, z);
      if (c.rng() < 0.12) c.cues?.emit("omenSear", x, z);
    }
  }

  /** The next island: one step from the one nearest to the hero, clear of all others. */
  private near(c: OmenContext): void {
    const { isles } = this;
    let from = { x: c.hx, z: c.hz };
    let least = Infinity;
    for (const isle of isles) {
      const d = Math.hypot(isle.x - c.hx, isle.z - c.hz);
      if (d >= least) continue;
      least = d;
      from = isle;
    }
    const { rng } = c;
    const [small, wide] = LAVA.radius;
    const radius = small + (wide - small) * rng();
    const [close, far] = LAVA.step;
    for (let k = 0; k < TRIES; k++) {
      const a = rng() * Math.PI * 2;
      const d = close + (far - close) * rng();
      const x = from.x + Math.cos(a) * d;
      const z = from.z + Math.sin(a) * d;
      if (isles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + radius + LAVA.gap)) continue;
      this.raise(c, x, z, radius, c.t);
      return;
    }
  }

  private raise(c: OmenContext, x: number, z: number, radius: number, born: number): void {
    const [least, most] = LAVA.stands;
    const until = born + LAVA.rises + least + (most - least) * c.rng();
    this.isles.push({ x, z, radius, born, until });
    c.cues?.emit("omenIsle", x, z, radius);
  }
}
