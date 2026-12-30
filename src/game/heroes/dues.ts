import type { EnemySwarm } from "../EnemySwarm";

/**
 * Whom something that travels will reach, and when: settled when it sets out, paid as the time comes. (Its
 * creditors change places in the swarm's lists meanwhile, hence the uids.)
 */
export class Dues {
  count = 0;
  private readonly uid: Uint32Array;
  private readonly hint: Int32Array;
  private readonly at: Float32Array;
  private readonly share: Float32Array;
  private readonly tag: Uint8Array;

  constructor(private readonly most: number) {
    this.uid = new Uint32Array(most);
    this.hint = new Int32Array(most);
    this.at = new Float32Array(most);
    this.share = new Float32Array(most);
    this.tag = new Uint8Array(most);
  }

  clear(): void {
    this.count = 0;
  }

  /** Enemy `i` of `swarm` is reached at `at`, by `share` of it; `tag`: which of several things it is. */
  add(swarm: EnemySwarm, i: number, at: number, share = 1, tag = 0): void {
    if (this.count >= this.most) return;
    const k = this.count++;
    this.uid[k] = swarm.uid[i];
    this.hint[k] = i;
    this.at[k] = at;
    this.share[k] = share;
    this.tag[k] = tag;
  }

  /** Whoever is due by `t` and still stands is told to `strike`. */
  pay(swarm: EnemySwarm, t: number, strike: (i: number, share: number, tag: number) => void): void {
    for (let k = this.count - 1; k >= 0; k--) {
      if (t < this.at[k]) continue;
      let i = this.hint[k];
      // (Behind the living the lists still hold whoever has moved up.)
      if (i >= swarm.count || swarm.uid[i] !== this.uid[k]) i = swarm.indexOf(this.uid[k]);
      const share = this.share[k];
      const tag = this.tag[k];
      const last = --this.count;
      this.uid[k] = this.uid[last];
      this.hint[k] = this.hint[last];
      this.at[k] = this.at[last];
      this.share[k] = this.share[last];
      this.tag[k] = this.tag[last];
      if (i >= 0 && swarm.isAlive(i)) strike(i, share, tag);
    }
  }
}
