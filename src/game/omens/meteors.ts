import { METEORS } from "../../content/omens";
import { blow, type Omen, type OmenContext } from "./Omen";

/** At most so many in the sky at once. */
const SKY = 8;

/**
 * 流星祭: meteors come down on the thickest of the crowd, and on a hero who stands still. The ground
 * shows each long ahead; its crater leaves experience.
 */
export class Meteors implements Omen {
  readonly id = "meteors";
  private readonly x = new Float32Array(SKY);
  private readonly z = new Float32Array(SKY);
  private readonly at = new Float32Array(SKY);
  private count = 0;
  private next = 0.4;
  private still = 0;
  private stillNext = 0;
  private crowd = 0;

  update(c: OmenContext): void {
    this.still = c.moving ? 0 : this.still + c.dt;
    if (c.t >= this.next) {
      this.next = c.t + METEORS.every;
      this.aim(c);
    }
    if (this.still >= METEORS.still && c.t >= this.stillNext) {
      this.stillNext = c.t + METEORS.stillEvery;
      this.call(c, c.hx, c.hz);
    }
    for (let k = this.count - 1; k >= 0; k--) if (c.t >= this.at[k]) this.land(c, k);
  }

  private readonly tally = () => void this.crowd++;

  /** The thickest of a few places where somebody stands. */
  private aim(c: OmenContext): void {
    const { swarm, rng } = c;
    let best = -1;
    let most = 0;
    for (let look = 0; look < METEORS.looks && swarm.count > 0; look++) {
      const i = Math.floor(rng() * swarm.count);
      if (!swarm.isAlive(i) || Math.hypot(swarm.x[i] - c.hx, swarm.z[i] - c.hz) > METEORS.far) continue;
      this.crowd = 0;
      swarm.forEachAliveInRadius(swarm.x[i], swarm.z[i], METEORS.radius, this.tally);
      if (this.crowd <= most) continue;
      most = this.crowd;
      best = i;
    }
    if (best >= 0) this.call(c, swarm.x[best], swarm.z[best]);
  }

  private call(c: OmenContext, x: number, z: number): void {
    if (this.count >= SKY) return;
    const k = this.count++;
    this.x[k] = x;
    this.z[k] = z;
    this.at[k] = c.t + METEORS.warn;
    c.hazards.strike(c.now, METEORS.warn, METEORS.hurt, { shape: "circle", x, z, radius: METEORS.radius });
    c.cues?.emit("meteorFall", x, z, METEORS.radius, METEORS.warn);
  }

  private land(c: OmenContext, k: number): void {
    const [x, z] = [this.x[k], this.z[k]];
    const last = --this.count;
    this.x[k] = this.x[last];
    this.z[k] = this.z[last];
    this.at[k] = this.at[last];
    const { swarm } = c;
    swarm.forEachAliveInRadius(x, z, METEORS.radius, (i) => {
      blow(c, this.id, i, METEORS.damage * c.baseHp, x, z);
    });
    const worth = METEORS.worth + METEORS.worthPerMinute * c.minutes;
    for (let g = 0; g < METEORS.gems; g++) {
      const a = (g / METEORS.gems) * Math.PI * 2 + x;
      c.gems.drop(x + Math.cos(a) * 0.6, z + Math.sin(a) * 0.6, worth);
    }
    c.cues?.emit("meteor", x, z, METEORS.radius);
  }
}
