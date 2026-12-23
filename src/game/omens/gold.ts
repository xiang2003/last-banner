import { GOLD } from "../../content/omens";
import type { Heading } from "../EnemySwarm";
import { common, type Omen, type OmenContext } from "./Omen";

/** How much bigger an enemy is drawn with `eaten` nuggets in it. */
const sizeWith = (eaten: number) => 1 + GOLD.grow * eaten;

/**
 * 黃金雨: gold falls all over the field. The hero picks it up as experience; the crowd goes after it as
 * well, and whoever eats it grows. An enemy's mark is how many it has eaten: slain, it gives them back
 * with interest.
 */
export class Gold implements Omen {
  readonly id = "gold";
  /** The nuggets (the view draws them): where, and when each lands (the omen's clock). */
  readonly x = new Float32Array(GOLD.most);
  readonly z = new Float32Array(GOLD.most);
  readonly at = new Float32Array(GOLD.most);
  count = 0;
  private next = 0;
  private c!: OmenContext;

  hold(c: OmenContext): void {
    this.c = c;
  }

  private worth(c: OmenContext): number {
    return GOLD.worth + GOLD.worthPerMinute * c.minutes;
  }

  update(c: OmenContext): void {
    if (c.t >= this.next && this.count < GOLD.most) {
      this.next = c.t + GOLD.every;
      const a = c.rng() * Math.PI * 2;
      const r = GOLD.near + c.rng() * (GOLD.far - GOLD.near);
      const k = this.count++;
      this.x[k] = c.hx + Math.cos(a) * r;
      this.z[k] = c.hz + Math.sin(a) * r;
      this.at[k] = c.t + GOLD.fall;
    }
    for (let k = this.count - 1; k >= 0; k--) {
      if (c.t < this.at[k]) continue;
      const near = (this.x[k] - c.hx) ** 2 + (this.z[k] - c.hz) ** 2 < GOLD.reach ** 2;
      if (near) c.gems.drop(this.x[k], this.z[k], this.worth(c));
      if (near || this.eaten(c, k)) this.remove(k);
    }
  }

  /** Does somebody stand on nugget `k`? Then it is gone, and they are the bigger for it. */
  private eaten(c: OmenContext, k: number): boolean {
    const { swarm } = c;
    for (let i = 0; i < swarm.count; i++) {
      const dx = swarm.x[i] - this.x[k];
      const dz = swarm.z[i] - this.z[k];
      if (dx * dx + dz * dz > GOLD.bite ** 2 || !swarm.isAlive(i) || !common(c, i)) continue;
      const before = swarm.mark[i];
      if (before >= GOLD.fill) continue;
      swarm.mark[i] = before + 1;
      swarm.scale[i] *= sizeWith(before + 1) / sizeWith(before);
      swarm.hp[i] += GOLD.hp * c.baseHp;
      swarm.maxHp[i] += GOLD.hp * c.baseHp;
      c.cues?.emit("omenEaten", swarm.x[i], swarm.z[i], 0, before + 1);
      return true;
    }
    return false;
  }

  /** The crowd turns to the nearest gold it can smell. */
  heading(i: number, way: Heading): void {
    const { swarm, t } = this.c;
    if (swarm.mark[i] >= GOLD.fill || !common(this.c, i)) return;
    let best = GOLD.smell ** 2;
    for (let k = 0; k < this.count; k++) {
      if (t < this.at[k]) continue;
      const dx = this.x[k] - swarm.x[i];
      const dz = this.z[k] - swarm.z[i];
      const d2 = dx * dx + dz * dz;
      if (d2 >= best) continue;
      best = d2;
      const d = Math.sqrt(d2) || 1;
      way.x = dx / d;
      way.z = dz / d;
    }
  }

  died(c: OmenContext, x: number, z: number, _kind: number, i: number): void {
    if (i < 0 || c.swarm.mark[i] === 0) return;
    const eaten = c.swarm.mark[i];
    for (let k = 0; k < eaten; k++) {
      const a = (k / eaten) * Math.PI * 2 + x;
      c.gems.drop(x + Math.cos(a) * 0.7, z + Math.sin(a) * 0.7, this.worth(c) * GOLD.interest);
    }
    c.cues?.emit("omenTreasure", x, z, 0.6 + 0.2 * eaten, eaten);
  }

  private remove(k: number): void {
    const last = --this.count;
    this.x[k] = this.x[last];
    this.z[k] = this.z[last];
    this.at[k] = this.at[last];
  }

  /** What lies on the ground is the hero's; those who ate shrink back and give up what they ate. */
  end(c: OmenContext): void {
    const { swarm } = c;
    if (!c.hero.alive) this.count = 0;
    for (let k = 0; k < this.count; k++) c.gems.drop(this.x[k], this.z[k], this.worth(c));
    this.count = 0;
    for (let i = 0; i < swarm.count; i++) {
      const eaten = swarm.mark[i];
      if (eaten === 0) continue;
      swarm.mark[i] = 0;
      swarm.scale[i] /= sizeWith(eaten);
      const own = swarm.maxHp[i] - GOLD.hp * eaten * c.baseHp;
      if (own > 0) {
        swarm.hp[i] = Math.max(1, (swarm.hp[i] / swarm.maxHp[i]) * own);
        swarm.maxHp[i] = own;
      }
      if (swarm.isAlive(i)) c.gems.drop(swarm.x[i], swarm.z[i], this.worth(c) * eaten);
    }
  }
}
