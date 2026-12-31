import { BUBBLES } from "../../content/omens";
import { MODE } from "../EnemySwarm";
import { blow, common, type Omen, type OmenContext } from "./Omen";

/** An enemy's mark: struck, and about to be caught; from HELD on, the bubble it is in. */
const STRUCK = 1e5;
const HELD = 1e6;
/** What becomes of a bubble in a step: it stays, bursts by itself, or the hero has run into it. */
const STAYS = 0;
const BURSTS = 1;
const POPPED = 2;

const { most, fliers, holds } = BUBBLES;

/**
 * 泡影: whoever the hero's weapons strike does not fall but floats off in a soap bubble, where nobody can
 * harm them nor they anybody. The hero bursts it by running into it, and those in it fly into the others;
 * left alone they come out angry. An enemy's mark is the omen's second from which it can be caught again, or
 * the bubble it is in.
 */
export class Bubbles implements Omen {
  readonly id = "bubbles";
  /** The bubbles: how many are in each (0: there is none), where it is, how wide (m), and when it was blown and
   * bursts by itself (the omen's clock). */
  readonly many = new Uint8Array(most);
  readonly x = new Float32Array(most);
  readonly z = new Float32Array(most);
  readonly wide = new Float32Array(most);
  readonly at = new Float32Array(most);
  readonly until = new Float32Array(most);
  private readonly vx = new Float32Array(most);
  private readonly vz = new Float32Array(most);
  private readonly fate = new Uint8Array(most);
  /** The bubble each has become one with in this step (itself: none), and how many this step found in it. */
  private readonly into = new Uint8Array(most);
  private readonly found = new Uint8Array(most);
  /** Those who fly out of one: whose, where to, and when they are there. */
  private readonly flier = new Uint32Array(fliers);
  private readonly landX = new Float32Array(fliers);
  private readonly landZ = new Float32Array(fliers);
  private readonly landAt = new Float32Array(fliers);
  private flying = 0;
  /** Bubbles that can still be blown. */
  private room: number = most;
  private landing = false;
  private crowd = 0;
  private before = { haste: 1, might: 1 };

  hold({ swarm }: OmenContext): void {
    this.before = { haste: swarm.rouseHaste, might: swarm.rouseDamage };
    swarm.rouseHaste = Math.max(swarm.rouseHaste, BUBBLES.haste);
    swarm.rouseDamage = Math.max(swarm.rouseDamage, BUBBLES.might);
  }

  lift({ swarm }: OmenContext): void {
    swarm.rouseHaste = this.before.haste;
    swarm.rouseDamage = this.before.might;
  }

  guard(c: OmenContext, i: number, amount: number): number {
    const { swarm } = c;
    if (this.landing || swarm.sourceKind !== "weapon" || !common(c, i)) return amount;
    if (swarm.mark[i] <= c.t && this.room > 0) {
      swarm.mark[i] = STRUCK;
      this.room--;
    }
    return swarm.mark[i] < STRUCK ? amount : Math.min(amount, Math.max(0, swarm.hp[i] - 1));
  }

  update(c: OmenContext): void {
    for (let b = 0; b < most; b++) this.drift(c, b);
    this.join(c);
    this.settle(c);
    for (let k = this.flying - 1; k >= 0; k--) if (c.t >= this.landAt[k]) this.land(c, k);
  }

  private drift(c: OmenContext, b: number): void {
    this.into[b] = b;
    this.found[b] = 0;
    this.fate[b] = STAYS;
    if (this.many[b] === 0) return;
    this.x[b] += this.vx[b] * c.dt;
    this.z[b] += this.vz[b] * c.dt;
    const near = Math.hypot(this.x[b] - c.hx, this.z[b] - c.hz) < this.wide[b] + BUBBLES.touch;
    if (near && c.t > this.at[b] + BUBBLES.sets) this.fate[b] = POPPED;
    else if (c.t >= this.until[b]) this.fate[b] = BURSTS;
    else return;
    c.cues?.emit("omenPop", this.x[b], this.z[b], this.wide[b], this.fate[b] === POPPED ? 1 : 0);
  }

  /** Two that touch become one. */
  private join(c: OmenContext): void {
    const { many, fate, x, z, vx, vz, wide } = this;
    for (let a = 0; a < most; a++) {
      if (many[a] === 0 || fate[a] !== STAYS) continue;
      for (let b = a + 1; b < most; b++) {
        if (many[b] === 0 || fate[b] !== STAYS || many[a] + many[b] > holds) continue;
        if (Math.hypot(x[a] - x[b], z[a] - z[b]) > (wide[a] + wide[b]) * 0.85) continue;
        const share = many[b] / (many[a] + many[b]);
        x[a] += (x[b] - x[a]) * share;
        z[a] += (z[b] - z[a]) * share;
        vx[a] += (vx[b] - vx[a]) * share;
        vz[a] += (vz[b] - vz[a]) * share;
        this.until[a] = Math.max(this.until[a], this.until[b]);
        many[a] += many[b];
        many[b] = 0;
        wide[a] = BUBBLES.wide + BUBBLES.more * (many[a] - 1);
        this.into[b] = a;
        c.cues?.emit("omenBubble", x[a], z[a], wide[a]);
      }
    }
  }

  /** Every enemy where its bubble is, out of one that has burst, or into a new one. */
  private settle(c: OmenContext): void {
    const { swarm } = c;
    for (let i = 0; i < swarm.count; i++) {
      const mark = swarm.mark[i];
      if (mark < STRUCK) continue;
      if (!swarm.isAlive(i)) swarm.mark[i] = 0;
      else if (mark < HELD) this.wrap(c, i);
      else if (this.fate[this.into[mark - HELD]] === STAYS) this.carry(c, i, this.into[mark - HELD]);
      else this.release(c, i, mark - HELD);
    }
    this.many.set(this.found);
    this.room = 0;
    for (let b = 0; b < most; b++) if (this.many[b] === 0) this.room++;
  }

  /** A new bubble round enemy `i`. */
  private wrap(c: OmenContext, i: number): void {
    const { swarm, rng } = c;
    let b = 0;
    while (b < most && (this.many[b] > 0 || this.found[b] > 0 || this.into[b] !== b)) b++;
    if (b === most) {
      swarm.mark[i] = c.t + 0.5;
      return;
    }
    const a = Math.atan2(swarm.z[i] - c.hz, swarm.x[i] - c.hx) + (rng() - 0.5) * 1.6;
    this.x[b] = swarm.x[i];
    this.z[b] = swarm.z[i];
    this.vx[b] = Math.cos(a) * BUBBLES.drifts;
    this.vz[b] = Math.sin(a) * BUBBLES.drifts;
    this.wide[b] = BUBBLES.wide;
    this.at[b] = c.t;
    this.until[b] = c.t + BUBBLES.lasts;
    swarm.away[i] = 1;
    // Whatever it was about to do is off.
    swarm.phase[i] = 0;
    swarm.goalSpeed[i] = 0;
    swarm.mode[i] = MODE.chase;
    c.hazards.withdraw(swarm.uid[i]);
    this.carry(c, i, b);
    c.cues?.emit("omenBubble", this.x[b], this.z[b], BUBBLES.wide);
  }

  private carry({ swarm, t }: OmenContext, i: number, b: number): void {
    const place = this.found[b]++;
    const a = place * 2.4;
    const off = place === 0 ? 0 : 0.45;
    swarm.mark[i] = HELD + b;
    swarm.afloat[i] = BUBBLES.high + 0.1 * Math.sin(t * 2.4 + b);
    swarm.moveTo(i, this.x[b] + Math.cos(a) * off, this.z[b] + Math.sin(a) * off);
  }

  private release(c: OmenContext, i: number, b: number): void {
    const { swarm, rng } = c;
    swarm.away[i] = 0;
    swarm.afloat[i] = 0;
    swarm.mark[i] = c.t + BUBBLES.again;
    if (this.fate[b] === BURSTS || this.flying === fliers) {
      swarm.rouse(i, c.now + BUBBLES.angry);
      return;
    }
    // Away from the hero, to where of three places the crowd is thickest.
    const away = Math.atan2(this.z[b] - c.hz, this.x[b] - c.hx);
    const k = this.flying++;
    let best = -1;
    for (let look = 0; look < 3; look++) {
      const a = away + (rng() - 0.5) * 1.3;
      const x = this.x[b] + Math.cos(a) * BUBBLES.far;
      const z = this.z[b] + Math.sin(a) * BUBBLES.far;
      this.crowd = 0;
      swarm.forEachAliveInRadius(x, z, BUBBLES.radius, this.tally);
      if (this.crowd <= best) continue;
      best = this.crowd;
      this.landX[k] = x;
      this.landZ[k] = z;
    }
    this.flier[k] = swarm.uid[i];
    this.landAt[k] = c.t + BUBBLES.air;
    swarm.toss(i, this.landX[k], this.landZ[k], BUBBLES.air, BUBBLES.daze);
  }

  private readonly tally = () => void this.crowd++;

  private land(c: OmenContext, k: number): void {
    const { swarm } = c;
    const [uid, x, z] = [this.flier[k], this.landX[k], this.landZ[k]];
    const last = --this.flying;
    this.flier[k] = this.flier[last];
    this.landX[k] = this.landX[last];
    this.landZ[k] = this.landZ[last];
    this.landAt[k] = this.landAt[last];
    this.landing = true;
    swarm.forEachAliveInRadius(x, z, BUBBLES.radius, (i) => {
      const self = swarm.uid[i] === uid;
      blow(c, this.id, i, (self ? BUBBLES.own : BUBBLES.damage) * c.baseHp, x, z);
      if (!self) swarm.shove(i, x, z, BUBBLES.shove);
    });
    this.landing = false;
    c.cues?.emit("omenFall", x, z, BUBBLES.radius);
  }

  /** The bubble nearest to (x, z) that can be burst at the omen's second `t` (-1: none). */
  nearest(x: number, z: number, t: number): number {
    let best = -1;
    let near = Infinity;
    for (let b = 0; b < most; b++) {
      if (this.many[b] === 0 || t <= this.at[b] + BUBBLES.sets) continue;
      const d = Math.hypot(this.x[b] - x, this.z[b] - z);
      if (d >= near) continue;
      near = d;
      best = b;
    }
    return best;
  }

  /** They all come down softly. */
  end({ swarm }: OmenContext): void {
    for (let i = 0; i < swarm.count; i++) {
      if (swarm.mark[i] < HELD || !swarm.isAlive(i)) continue;
      swarm.away[i] = 0;
      swarm.afloat[i] = 0;
      swarm.toss(i, swarm.x[i], swarm.z[i], 0.3, 0.2);
    }
    this.many.fill(0);
    this.flying = 0;
    swarm.mark.fill(0, 0, swarm.count);
    swarm.rousedUntil.fill(0, 0, swarm.count);
  }
}
