import { TWINS } from "../../content/omens";
import { blow, common, type Omen, type OmenContext } from "./Omen";

/** New ties a step at most, once the first are made. */
const TIES = 3;

/**
 * 雙生命運: the enemies are tied two and two by a thread of light, and what one suffers both suffer.
 * Whoever loses its twin goes wild for a while, and is then tied to another. An enemy's mark is the
 * number of its thread (from 1).
 */
export class Twins implements Omen {
  readonly id = "twins";
  /** Both ends of each thread by uid (0: the thread is free), and where they were in the last step. */
  private readonly uids = new Uint32Array(TWINS.most * 2);
  private readonly at = new Int32Array(TWINS.most * 2);
  /** What each end still has to suffer for the other. */
  private readonly owed = new Float32Array(TWINS.most * 2);
  /** For the view: x, z of both ends of every living thread, and how lately it was plucked (s). */
  readonly ends = new Float32Array(TWINS.most * 4);
  readonly plucked = new Float32Array(TWINS.most);
  count = 0;
  private readonly pluckedAt = new Float32Array(TWINS.most).fill(-9);
  private paying = false;
  private before = { haste: 1, might: 1 };

  hold({ swarm }: OmenContext): void {
    this.before = { haste: swarm.rouseHaste, might: swarm.rouseDamage };
    swarm.rouseHaste = Math.max(swarm.rouseHaste, TWINS.haste);
    swarm.rouseDamage = Math.max(swarm.rouseDamage, TWINS.might);
  }

  lift({ swarm }: OmenContext): void {
    swarm.rouseHaste = this.before.haste;
    swarm.rouseDamage = this.before.might;
  }

  start(c: OmenContext): void {
    this.tie(c, TWINS.most);
  }

  guard(c: OmenContext, i: number, amount: number): number {
    const pair = c.swarm.mark[i] - 1;
    if (pair < 0 || this.paying) return amount;
    // The other end's share: what this one really loses.
    const end = this.uids[pair * 2] === c.swarm.uid[i] ? pair * 2 + 1 : pair * 2;
    this.owed[end] += Math.min(amount, c.swarm.hp[i]);
    return amount;
  }

  update(c: OmenContext): void {
    this.find(c);
    this.pay(c);
    this.tie(c, TIES);
    this.trace(c);
  }

  /** Where both ends of every thread are now. */
  private find(c: OmenContext): void {
    const { swarm } = c;
    this.at.fill(-1);
    for (let i = 0; i < swarm.count; i++) {
      const pair = swarm.mark[i] - 1;
      if (pair < 0 || !swarm.isAlive(i)) continue;
      const end = pair * 2 + (this.uids[pair * 2] === swarm.uid[i] ? 0 : 1);
      if (this.uids[end] === swarm.uid[i]) this.at[end] = i;
    }
  }

  /** What one suffered since the last step, the other suffers now; a thread with one end left breaks. */
  private pay(c: OmenContext): void {
    const { swarm } = c;
    this.paying = true;
    for (let end = 0; end < this.uids.length; end++) {
      const owed = this.owed[end];
      if (owed <= 0) continue;
      this.owed[end] = 0;
      const i = this.at[end];
      if (i < 0) continue;
      this.pluckedAt[end >> 1] = c.t;
      if (blow(c, this.id, i, owed, swarm.x[i], swarm.z[i])) this.at[end] = -1;
    }
    this.paying = false;
    for (let pair = 0; pair < TWINS.most; pair++) {
      if (this.uids[pair * 2] === 0) continue;
      const [a, b] = [this.at[pair * 2], this.at[pair * 2 + 1]];
      if (a >= 0 && b >= 0) continue;
      this.uids[pair * 2] = this.uids[pair * 2 + 1] = 0;
      const left = Math.max(a, b);
      if (left < 0) continue;
      swarm.mark[left] = 0;
      if (!common(c, left)) continue;
      swarm.rouse(left, c.now + TWINS.frenzy);
      c.cues?.emit("omenAlone", swarm.x[left], swarm.z[left]);
    }
  }

  /** Tie up to `most` pairs of those who have no twin: each to the nearest other. */
  private tie(c: OmenContext, most: number): void {
    const { swarm } = c;
    let pair = 0;
    for (let i = 0; i < swarm.count && most > 0; i++) {
      if (!this.free(c, i)) continue;
      while (pair < TWINS.most && this.uids[pair * 2] !== 0) pair++;
      if (pair === TWINS.most) return;
      let twin = -1;
      let best = TWINS.reach ** 2;
      for (let j = 0; j < swarm.count; j++) {
        // A great one takes a small one: two of them would share nothing worth having.
        if (j === i || !this.free(c, j) || !(common(c, i) || common(c, j))) continue;
        const d2 = (swarm.x[i] - swarm.x[j]) ** 2 + (swarm.z[i] - swarm.z[j]) ** 2;
        if (d2 >= best) continue;
        best = d2;
        twin = j;
      }
      if (twin < 0) continue;
      this.uids[pair * 2] = swarm.uid[i];
      this.uids[pair * 2 + 1] = swarm.uid[twin];
      this.at[pair * 2] = i;
      this.at[pair * 2 + 1] = twin;
      this.owed[pair * 2] = this.owed[pair * 2 + 1] = 0;
      this.pluckedAt[pair] = c.t;
      swarm.mark[i] = swarm.mark[twin] = pair + 1;
      most--;
    }
  }

  private free(c: OmenContext, i: number): boolean {
    return c.swarm.mark[i] === 0 && c.swarm.isAlive(i) && !c.swarm.isRoused(i);
  }

  private trace(c: OmenContext): void {
    const { swarm } = c;
    const { ends } = this;
    this.count = 0;
    for (let pair = 0; pair < TWINS.most; pair++) {
      if (this.uids[pair * 2] === 0) continue;
      const [a, b] = [this.at[pair * 2], this.at[pair * 2 + 1]];
      if (a < 0 || b < 0) continue;
      // Pulled too far apart, it lets go of both; nobody has lost anyone.
      if ((swarm.x[a] - swarm.x[b]) ** 2 + (swarm.z[a] - swarm.z[b]) ** 2 > TWINS.slack ** 2) {
        this.uids[pair * 2] = this.uids[pair * 2 + 1] = 0;
        swarm.mark[a] = swarm.mark[b] = 0;
        continue;
      }
      const o = this.count * 4;
      ends[o] = swarm.x[a];
      ends[o + 1] = swarm.z[a];
      ends[o + 2] = swarm.x[b];
      ends[o + 3] = swarm.z[b];
      this.plucked[this.count++] = c.t - this.pluckedAt[pair];
    }
  }

  end({ swarm }: OmenContext): void {
    this.count = 0;
    swarm.mark.fill(0, 0, swarm.count);
    swarm.rousedUntil.fill(0, 0, swarm.count);
  }
}
