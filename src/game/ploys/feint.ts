import { FEINT } from "../../content/ploys";
import { place, standing, trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

/** How fast the riders cross (m/s), and for how long. */
const GALLOP = { speed: 19, seconds: 1.5 };

/** One wave of riders: laid down as a warning, then through it. */
interface Charge {
  at: number;
  uids: number[];
}

/**
 * 聲東擊西: drums and banners on one side, all straw. On the other the birds rise, and a little later the
 * riders come from there: through the place where the hero stood when the birds rose.
 */
export class Feint implements Ploy {
  readonly id = "feint";
  /** Where the noise is (rad), and where the birds rise. */
  side = 0;
  readonly birds = { x: 0, z: 0, up: false, since: 0 };
  /** The middle of the riders' way, and where it leads. */
  readonly way = { x: 0, z: 0, dx: 1, dz: 0 };
  private readonly charges: Charge[] = [];
  private laid = 0;
  /** The straw men (uids). */
  readonly men: number[] = [];

  start(c: PloyContext): void {
    this.side = c.rng() * Math.PI * 2;
    const [dx, dz] = [Math.cos(this.side), Math.sin(this.side)];
    for (let k = 0; k < FEINT.straw; k++) {
      const across = ((k % (FEINT.straw / 2)) / (FEINT.straw / 2 - 1) - 0.5) * FEINT.front;
      const off = FEINT.from + (k < FEINT.straw / 2 ? 0 : 1.3);
      const x = c.hx + dx * off - dz * across;
      const z = c.hz + dz * off + dx * across;
      this.men.push(place(c, c.cast.foot, x, z, 0.02));
    }
    c.cues?.emit("ployDrums", c.hx + dx * FEINT.from, c.hz + dz * FEINT.from, FEINT.front / 2);
  }

  update(c: PloyContext): Outcome | null {
    const { birds, way } = this;
    if (!birds.up && c.t >= FEINT.birds) {
      birds.up = true;
      Object.assign(way, { x: c.hx, z: c.hz, dx: Math.cos(this.side), dz: Math.sin(this.side) });
      birds.x = way.x - way.dx * FEINT.birdsAt;
      birds.z = way.z - way.dz * FEINT.birdsAt;
      c.cues?.emit("ployBirds", birds.x, birds.z);
    }
    if (birds.up) birds.since += c.dt;
    while (this.laid < FEINT.waves && c.t >= FEINT.ride + this.laid * FEINT.every) this.lay(c);
    for (const charge of this.charges) if (this.ride(c, charge)) return "fallen";
    const last = FEINT.ride + (FEINT.waves - 1) * FEINT.every + FEINT.warn + GALLOP.seconds;
    return c.t >= last ? "seen" : null;
  }

  straw(c: PloyContext, i: number): boolean {
    return this.men.includes(c.swarm.uid[i]);
  }

  /** Those who are left are a crowd like any other… of straw: they fall down. */
  end(c: PloyContext): void {
    for (const i of standing(c, this.men)) c.swarm.dismiss(i);
  }

  private lay(c: PloyContext): void {
    this.laid++;
    const { way } = this;
    const from = -FEINT.length / 2;
    for (let k = 0; k < FEINT.lanes; k++) {
      const across = (k - (FEINT.lanes - 1) / 2) * FEINT.apart;
      c.hazards.warning(c.now, FEINT.warn, {
        shape: "line",
        x: way.x + way.dx * from - way.dz * across,
        z: way.z + way.dz * from + way.dx * across,
        dirX: way.dx,
        dirZ: way.dz,
        length: FEINT.length,
        width: FEINT.wide / 2,
      });
    }
    this.charges.push({ at: c.t + FEINT.warn, uids: [] });
  }

  /** Whether the hero is ridden down. */
  private ride(c: PloyContext, charge: Charge): boolean {
    const since = c.t - charge.at;
    if (since < 0 || since > GALLOP.seconds) return false;
    const { way } = this;
    const front = -FEINT.length / 2 + since * GALLOP.speed;
    const spot = (k: number): [number, number] => {
      const across = (k - (FEINT.lanes - 1) / 2) * FEINT.apart;
      return [way.x + way.dx * front - way.dz * across, way.z + way.dz * front + way.dx * across];
    };
    if (charge.uids.length === 0) {
      for (let k = 0; k < FEINT.lanes; k++) charge.uids.push(place(c, c.cast.rider, ...spot(k), 1));
      c.cues?.emit("ployRide", way.x, way.z, FEINT.length / 2);
    }
    charge.uids.forEach((uid, k) => {
      const i = uid < 0 ? -1 : c.swarm.indexOf(uid);
      if (i >= 0 && c.swarm.isAlive(i)) c.swarm.moveTo(i, ...spot(k));
    });
    const [x, z] = [c.hx - way.x, c.hz - way.z];
    const along = x * way.dx + z * way.dz;
    const across = Math.abs(z * way.dx - x * way.dz);
    const reach = ((FEINT.lanes - 1) / 2) * FEINT.apart + FEINT.wide / 2;
    if (across > reach || Math.abs(along - front) > 1.4) return false;
    trap(c);
    return true;
  }
}
