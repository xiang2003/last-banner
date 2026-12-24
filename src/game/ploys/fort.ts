import { FORT, FORT_TOLD } from "../../content/ploys";
import { standOff } from "../generals/standOff";
import { place, trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

/**
 * 空城計: an open gate, and on it an old man who plays the lute. Where the birds sit there is nobody; where they
 * have flown up, somebody waits.
 */
export class Fort implements Ploy {
  readonly id = "fort";
  x = 0;
  z = 0;
  /** From the gate to where the hero stood. */
  readonly front = { x: 0, z: 1 };
  /** Nobody is in there. */
  empty = true;

  start(c: PloyContext): void {
    // (Up the picture, so that its open gate is seen: the hero is always south of it.)
    const a = -Math.PI / 2 + (c.rng() - 0.5) * 1.2;
    this.x = c.hx + Math.cos(a) * FORT.away;
    this.z = c.hz + Math.sin(a) * FORT.away;
    this.front.x = 0;
    this.front.z = 1;
    this.empty = c.rng() < 0.5;
    c.cues?.emit("ployLute", this.x, this.z);
    if (!this.empty) c.cues?.emit("ployBirds", this.x, this.z);
  }

  /** Where the door is: whoever comes this near is in. */
  get door(): { x: number; z: number } {
    return { x: this.x + this.front.x * 1.2, z: this.z + this.front.z * 1.2 };
  }

  update(c: PloyContext): Outcome | null {
    const { x, z } = this.door;
    standOff(c.swarm, x, z, FORT.clear, 7 * c.dt, () => true);
    if (Math.hypot(x - c.hx, z - c.hz) < FORT.door) {
      if (this.empty) {
        c.chest(x, z + 1.6);
        return "seen";
      }
      c.cues?.emit("ploySpears", x, z, FORT.thrust);
      trap(c);
      this.pour(c);
      return "fallen";
    }
    if (c.t < FORT.waits) return null;
    if (this.empty) return "fallen";
    this.pour(c);
    return "seen";
  }

  told(outcome: Outcome): string {
    return FORT_TOLD[this.empty ? "empty" : "ambush"][outcome === "seen" ? "seen" : "fallen"];
  }

  /** Out they come: in good order, or (nobody walked into it) sheepishly. */
  private pour(c: PloyContext): void {
    const { x, z } = this.door;
    for (let k = 0; k < FORT.spears; k++) {
      const a = ((k + 0.5) / FORT.spears) * Math.PI;
      const uid = place(c, c.cast.foot, x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, 1);
      const i = uid < 0 ? -1 : c.swarm.indexOf(uid);
      if (i < 0) continue;
      c.swarm.root(i, c.now + 2.5);
      c.swarm.expose(i, c.now + 6);
    }
  }
}
