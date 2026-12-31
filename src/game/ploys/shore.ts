import { SHORE } from "../../content/ploys";
import { yawToward } from "../angles";
import { aside, inView, loose, place, trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

/**
 * 隔岸觀火: two bands fight over a chest. Whoever comes too near has both against him; whoever waits until they
 * have worn each other down picks it up.
 */
export class Shore implements Ploy {
  readonly id = "shore";
  /** Where the chest lies. */
  x = 0;
  z = 0;
  /** Both bands, by turns one of either (uids), and how many of them have fallen. */
  readonly men: number[] = [];
  private fallen = 0;
  private clashes = 0;
  /** The way from one band to the other. */
  private readonly way = { x: 1, z: 0 };

  /** They are done: only a few are left, and none of them can lift a sword. */
  get spent(): boolean {
    return this.fallen >= SHORE.fall;
  }

  start(c: PloyContext): void {
    const a = inView(c.rng);
    this.x = c.hx + Math.cos(a) * SHORE.away;
    this.z = c.hz + Math.sin(a) * SHORE.away;
    // (Side by side as the hero sees them.)
    this.way.x = -Math.sin(a);
    this.way.z = Math.cos(a);
    for (let k = 0; k < SHORE.men; k++) {
      const { x, z } = this.stand(k, 0);
      const uid = place(c, k % 2 === 0 ? c.cast.foot : c.cast.heavy, x, z, 1);
      this.men.push(uid);
      aside(c, uid);
      const i = c.swarm.indexOf(uid);
      const sign = k % 2 === 0 ? 1 : -1;
      if (i >= 0) c.swarm.yaw[i] = yawToward(this.way.x * sign, this.way.z * sign);
    }
  }

  /** Where the `k`th man is at the ploy's second `t`: he lunges and falls back. */
  private stand(k: number, t: number): { x: number; z: number } {
    const sign = k % 2 === 0 ? -1 : 1;
    const rank = Math.floor(k / 2);
    const across = ((rank % 4) - 1.5) * 1.05;
    const back = 0.95 + Math.floor(rank / 4) * 1.1 - 0.4 * Math.max(0, Math.sin(t * 7 + k * 1.7));
    const { x, z } = this.way;
    return { x: this.x + x * sign * back - z * across, z: this.z + z * sign * back + x * across };
  }

  update(c: PloyContext): Outcome | null {
    const { swarm } = c;
    const near = Math.hypot(c.hx - this.x, c.hz - this.z);
    if (this.spent) {
      if (near > SHORE.reach) return null;
      c.chest(this.x, this.z);
      return "seen";
    }
    if (near < SHORE.keep && c.t > SHORE.settles) {
      for (const uid of this.men) {
        const i = loose(c, uid);
        if (i >= 0) swarm.rouse(i, c.now + SHORE.angry);
      }
      trap(c);
      return "fallen";
    }
    for (const [k, uid] of this.men.entries()) {
      const i = swarm.indexOf(uid);
      if (i < 0 || !swarm.isAlive(i)) continue;
      const { x, z } = this.stand(k, c.t);
      swarm.moveTo(i, x, z);
    }
    for (; this.clashes * SHORE.every < c.t; this.clashes++)
      c.cues?.emit("ployClash", this.x + (c.rng() - 0.5) * 3, this.z + (c.rng() - 0.5) * 2);
    if (c.t > (this.fallen + 1) * SHORE.falls) {
      const i = loose(c, this.men[this.fallen++]);
      if (i >= 0) swarm.damage(i, swarm.hp[i] * 9, this.x, this.z);
      if (this.spent) for (const uid of this.men) this.sink(c, uid);
    }
    return null;
  }

  private sink(c: PloyContext, uid: number): void {
    const i = loose(c, uid);
    if (i < 0) return;
    c.swarm.root(i, c.now + SHORE.angry);
    c.swarm.expose(i, c.now + SHORE.angry);
  }

  end(c: PloyContext): void {
    for (const uid of this.men) loose(c, uid);
  }
}
