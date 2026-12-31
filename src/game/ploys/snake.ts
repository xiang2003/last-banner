import { SNAKE } from "../../content/ploys";
import { standOff } from "../generals/standOff";
import { place, trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

/**
 * 打草驚蛇: something comes through the grass. Footsteps startle it, and it bites; whoever stands still for a
 * moment sees it raise its head.
 */
export class Snake implements Ploy {
  readonly id = "snake";
  /** Seconds the hero has stood still, and has walked about, since it began to matter. */
  still = 0;
  stirred = 0;
  /** The side it comes from (radians). */
  private side = 0;
  private wasX = 0;
  private wasZ = 0;
  private rustles = 0;

  start(c: PloyContext): void {
    this.side = c.rng() * 2 * Math.PI;
    this.wasX = c.hx;
    this.wasZ = c.hz;
  }

  /** How far off they are at the ploy's second `t` (m). */
  private far(t: number): number {
    return SNAKE.from - (SNAKE.from - SNAKE.to) * Math.min(1, t / SNAKE.comes);
  }

  update(c: PloyContext): Outcome | null {
    const walked = Math.hypot(c.hx - this.wasX, c.hz - this.wasZ) > c.dt;
    this.wasX = c.hx;
    this.wasZ = c.hz;
    const r = this.far(c.t);
    for (; this.rustles * SNAKE.rustles < c.t; this.rustles++) {
      const k = this.rustles % SNAKE.ripples;
      const a = this.side + (k - (SNAKE.ripples - 1) / 2) * 0.34 + 0.16 * Math.sin(c.t * 2.6 + k * 1.9);
      c.cues?.emit("ployGrass", c.hx + Math.cos(a) * r, c.hz + Math.sin(a) * r, 0, a + Math.PI);
    }
    standOff(c.swarm, c.hx, c.hz, SNAKE.clear, 7 * c.dt, () => true);
    if (c.t < SNAKE.warns) return null;
    if (walked) this.stirred += c.dt;
    else this.still += c.dt;
    if (this.still >= SNAKE.waits) {
      // Head, neck and body, in the open and at a loss.
      for (let k = 0; k < SNAKE.long; k++) {
        const a = this.side + 0.2 * Math.sin(k * 1.4);
        const at = SNAKE.to + 0.6 + k * 0.85;
        this.show(c, c.hx + Math.cos(a) * at, c.hz + Math.sin(a) * at);
      }
      return "seen";
    }
    if (this.stirred < SNAKE.startles) return null;
    for (let k = 0; k < SNAKE.long; k++) {
      const a = this.side + ((k + 0.5) / SNAKE.long - 0.5) * 4;
      place(c, c.cast.rider, c.hx + Math.cos(a) * 2.8, c.hz + Math.sin(a) * 2.8, 1);
    }
    c.cues?.emit("ployBite", c.hx, c.hz);
    trap(c);
    return "fallen";
  }

  private show(c: PloyContext, x: number, z: number): void {
    const i = c.swarm.indexOf(place(c, c.cast.rider, x, z, 1));
    if (i < 0) return;
    c.swarm.root(i, c.now + 3);
    c.swarm.expose(i, c.now + 6);
  }
}
