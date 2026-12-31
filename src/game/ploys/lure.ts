import { LURE } from "../../content/ploys";
import { aside, inView, loose, place, trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

/**
 * 調虎離山: somebody with a chest on his back beckons, and is always a little further off. Whoever leaves the
 * camp to follow him finds the strike force between himself and it; whoever stays gets the chest in the end.
 */
export class Lure implements Ploy {
  readonly id = "lure";
  /** The camp: where the hero stood. */
  x = 0;
  z = 0;
  /** Whoever has the chest (uid). */
  bearer = -1;
  /** Which way he draws the hero (radians). */
  private way = 0;

  start(c: PloyContext): void {
    this.x = c.hx;
    this.z = c.hz;
    this.way = inView(c.rng);
    const { ahead } = LURE;
    this.bearer = place(
      c,
      c.cast.rider,
      c.hx + Math.cos(this.way) * ahead,
      c.hz + Math.sin(this.way) * ahead,
      1,
    );
    aside(c, this.bearer);
  }

  update(c: PloyContext): Outcome | null {
    const { swarm } = c;
    if (c.t < LURE.settles) {
      this.x = c.hx;
      this.z = c.hz;
    }
    const [dx, dz] = [c.hx - this.x, c.hz - this.z];
    const off = Math.hypot(dx, dz);
    const i = swarm.indexOf(this.bearer);
    if (off > LURE.leash) {
      const back = Math.atan2(-dz, -dx);
      for (let k = 0; k < LURE.force; k++) {
        const a = back + ((k + 0.5) / LURE.force - 0.5) * 2.4;
        place(c, c.cast.rider, c.hx + Math.cos(a) * 3.4, c.hz + Math.sin(a) * 3.4, 1);
      }
      if (i >= 0) swarm.dismiss(i);
      c.cues?.emit("ployRide", c.hx, c.hz, 6, back + Math.PI);
      trap(c);
      return "fallen";
    }
    if (i < 0) return "seen";
    if (c.t >= LURE.waits) {
      c.chest(swarm.x[i], swarm.z[i]);
      loose(c, this.bearer);
      swarm.expose(i, c.now + 6);
      return "seen";
    }
    // The further the hero comes, the straighter he leads him away.
    if (off > 1) this.way = Math.atan2(dz, dx);
    const to = { x: c.hx + Math.cos(this.way) * LURE.ahead, z: c.hz + Math.sin(this.way) * LURE.ahead };
    const [wx, wz] = [to.x - swarm.x[i], to.z - swarm.z[i]];
    const far = Math.hypot(wx, wz);
    const go = far > 1e-3 ? Math.min(1, (LURE.speed * c.dt) / far) : 0;
    swarm.moveTo(i, swarm.x[i] + wx * go, swarm.z[i] + wz * go);
    return null;
  }

  end(c: PloyContext): void {
    loose(c, this.bearer);
  }
}
