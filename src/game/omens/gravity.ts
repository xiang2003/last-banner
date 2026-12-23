import { GRAVITY } from "../../content/omens";
import type { MoveVector } from "../Input";
import { blow, common, type Omen, type OmenContext } from "./Omen";

/**
 * 顛倒重力: whoever is struck is flung up and comes down on the others; the hero slides on as if on
 * ice. An enemy's mark is the omen's second from which it can be thrown again.
 */
export class Gravity implements Omen {
  readonly id = "gravity";
  /** Bodies in the air: whose, where they come down and when (the omen's clock). */
  private readonly uid = new Uint32Array(GRAVITY.most);
  private readonly x = new Float32Array(GRAVITY.most);
  private readonly z = new Float32Array(GRAVITY.most);
  private readonly at = new Float32Array(GRAVITY.most);
  private count = 0;
  /** Struck since the last step, still to be thrown. */
  private readonly struck = new Uint32Array(GRAVITY.most);
  private readonly struckAt = new Int32Array(GRAVITY.most);
  private queued = 0;
  private falling = false;
  private crowd = 0;
  private readonly slide: MoveVector = { x: 0, z: 0 };

  steer(move: MoveVector, dt: number): MoveVector {
    const { slide } = this;
    const k = 1 - Math.exp((-dt * 2) / GRAVITY.glide);
    slide.x += (move.x - slide.x) * k;
    slide.z += (move.z - slide.z) * k;
    if (move.x === 0 && move.z === 0 && Math.hypot(slide.x, slide.z) < 0.06) slide.x = slide.z = 0;
    return slide;
  }

  guard(c: OmenContext, i: number, amount: number): number {
    if (this.falling || this.queued + this.count >= GRAVITY.most) return amount;
    if (!common(c, i) || c.swarm.mark[i] > c.t) return amount;
    c.swarm.mark[i] = c.t + GRAVITY.again;
    this.struck[this.queued] = c.swarm.uid[i];
    this.struckAt[this.queued++] = i;
    return amount;
  }

  update(c: OmenContext): void {
    for (let k = 0; k < this.queued; k++) {
      let i = this.struckAt[k];
      if (c.swarm.uid[i] !== this.struck[k]) i = c.swarm.indexOf(this.struck[k]);
      if (i >= 0 && c.swarm.isAlive(i)) this.fling(c, i);
    }
    this.queued = 0;
    for (let k = this.count - 1; k >= 0; k--) if (c.t >= this.at[k]) this.land(c, k);
  }

  /** Up it goes, to come down where the crowd is thickest of three places on the far side of the hero. */
  private fling(c: OmenContext, i: number): void {
    const { swarm, rng } = c;
    const away = Math.atan2(swarm.z[i] - c.hz, swarm.x[i] - c.hx);
    let most = -1;
    const k = this.count++;
    for (let look = 0; look < 3; look++) {
      const a = away + (rng() - 0.5) * 2.2;
      const far = GRAVITY.near + rng() * (GRAVITY.far - GRAVITY.near);
      const x = swarm.x[i] + Math.cos(a) * far;
      const z = swarm.z[i] + Math.sin(a) * far;
      this.crowd = 0;
      swarm.forEachAliveInRadius(x, z, GRAVITY.radius, this.tally);
      if (this.crowd <= most) continue;
      most = this.crowd;
      this.x[k] = x;
      this.z[k] = z;
    }
    this.uid[k] = swarm.uid[i];
    this.at[k] = c.t + GRAVITY.air;
    swarm.toss(i, this.x[k], this.z[k], GRAVITY.air, GRAVITY.daze);
  }

  private readonly tally = () => void this.crowd++;

  private land(c: OmenContext, k: number): void {
    const { swarm } = c;
    const [uid, x, z] = [this.uid[k], this.x[k], this.z[k]];
    const last = --this.count;
    this.uid[k] = this.uid[last];
    this.x[k] = this.x[last];
    this.z[k] = this.z[last];
    this.at[k] = this.at[last];
    // Slain in the air, it is nobody's harm.
    const own = swarm.indexOf(uid);
    if (own < 0 || !swarm.isAlive(own)) return;
    this.falling = true;
    swarm.forEachAliveInRadius(x, z, GRAVITY.radius, (i) => {
      const self = swarm.uid[i] === uid;
      blow(c, this.id, i, (self ? GRAVITY.own : GRAVITY.damage) * c.baseHp, x, z);
      if (!self) swarm.shove(i, x, z, GRAVITY.shove);
    });
    this.falling = false;
    c.cues?.emit("omenFall", x, z, GRAVITY.radius);
  }

  end(c: OmenContext): void {
    c.swarm.mark.fill(0, 0, c.swarm.count);
  }
}
