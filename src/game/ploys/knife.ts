import { KNIFE } from "../../content/ploys";
import { trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

/** 笑裡藏刀: three chests, and only one of them does not breathe. */
export class Knife implements Ploy {
  readonly id = "knife";
  readonly chests: { x: number; z: number }[] = [];
  /** Which of them is a chest. */
  truth = 0;
  /** Which one the hero has touched (-1: none yet). */
  touched = -1;

  start(c: PloyContext): void {
    const turn = c.rng() * Math.PI * 2;
    this.truth = Math.floor(c.rng() * KNIFE.chests);
    for (let k = 0; k < KNIFE.chests; k++) {
      const a = turn + (k / KNIFE.chests) * Math.PI * 2;
      this.chests.push({ x: c.hx + Math.cos(a) * KNIFE.away, z: c.hz + Math.sin(a) * KNIFE.away });
    }
  }

  update(c: PloyContext): Outcome | null {
    this.touched = this.chests.findIndex(({ x, z }) => Math.hypot(x - c.hx, z - c.hz) < KNIFE.reach);
    if (this.touched < 0) return null;
    const { x, z } = this.chests[this.touched];
    if (this.touched === this.truth) {
      c.chest(x, z);
      return "seen";
    }
    c.cues?.emit("ployBite", x, z);
    trap(c);
    return "fallen";
  }
}
