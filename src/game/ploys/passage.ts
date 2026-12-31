import { PASSAGE } from "../../content/ploys";
import { inView, place, trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

/**
 * 暗度陳倉: on one side they mend the plank road with a great noise; from the other a crack runs through the
 * ground. Whoever stands where it ends when it opens has them come out one by one before his blade.
 */
export class Passage implements Ploy {
  readonly id = "passage";
  /** Where they will come out. */
  x = 0;
  z = 0;
  /** How far the crack has come. */
  private headX = 0;
  private headZ = 0;
  /** Which way the noise is, and how far to the side of the way back they come out (m). */
  private readonly noise = { x: 1, z: 0 };
  private off = 0;
  /** Those who make the noise (uids). */
  readonly men: number[] = [];
  private cracks = 0;
  /** Seconds the hero has stood where it will end. */
  private stood = 0;

  start(c: PloyContext): void {
    const side = inView(c.rng);
    const ux = (this.noise.x = Math.cos(side));
    const uz = (this.noise.z = Math.sin(side));
    this.off = (c.rng() < 0.5 ? -1 : 1) * PASSAGE.off;
    this.aim(c);
    this.headX = c.hx - ux * PASSAGE.from;
    this.headZ = c.hz - uz * PASSAGE.from;
    for (let k = 0; k < PASSAGE.builders; k++) {
      const across = (k - (PASSAGE.builders - 1) / 2) * 1.1;
      const at = PASSAGE.front + (k % 2) * 0.8;
      this.men.push(place(c, c.cast.foot, c.hx + ux * at - uz * across, c.hz + uz * at + ux * across, 1));
    }
    c.cues?.emit("ployDrums", c.hx + ux * PASSAGE.front, c.hz + uz * PASSAGE.front, 4, side);
  }

  /** Behind the back of whoever looks at them. */
  private aim({ hx, hz }: PloyContext): void {
    const { x, z } = this.noise;
    this.x = hx - x * PASSAGE.away - z * this.off;
    this.z = hz - z * PASSAGE.away + x * this.off;
  }

  update(c: PloyContext): Outcome | null {
    const { swarm } = c;
    for (const uid of this.men) {
      const i = swarm.indexOf(uid);
      if (i >= 0) swarm.root(i, c.now + 0.3);
    }
    if (c.t < PASSAGE.settles) this.aim(c);
    for (; this.cracks * PASSAGE.every < c.t; this.cracks++) this.dig(c);
    let there = Math.hypot(c.hx - this.x, c.hz - this.z) < PASSAGE.near;
    if (there && c.t >= PASSAGE.settles) this.stood += c.dt;
    const blocked = this.stood >= PASSAGE.blocks;
    if (c.t < PASSAGE.digs + (blocked ? 0 : PASSAGE.opens)) return null;
    there ||= blocked;
    for (let k = 0; k < PASSAGE.column; k++) {
      const a = (k / PASSAGE.column) * 2 * Math.PI;
      const r = there ? 1.5 : 2.8;
      const [ox, oz] = there ? [this.x, this.z] : [c.hx, c.hz];
      const i = swarm.indexOf(place(c, c.cast.rider, ox + Math.cos(a) * r, oz + Math.sin(a) * r, 1));
      if (i < 0 || !there) continue;
      swarm.root(i, c.now + 3);
      swarm.expose(i, c.now + 6);
    }
    c.cues?.emit("ployBurst", this.x, this.z, 1.6);
    if (there) return "seen";
    trap(c);
    return "fallen";
  }

  /** On through the ground, winding, so as to be there in time; then it only shakes where it will open. */
  private dig(c: PloyContext): void {
    const left = PASSAGE.digs - this.cracks * PASSAGE.every;
    if (left <= 0) {
      if (this.cracks % 3 === 0) c.cues?.emit("ployHole", this.x, this.z, PASSAGE.near);
      return;
    }
    const [dx, dz] = [this.x - this.headX, this.z - this.headZ];
    const long = Math.hypot(dx, dz) || 1;
    const go = Math.min(1, PASSAGE.every / left);
    this.headX += dx * go;
    this.headZ += dz * go;
    const bend = 0.9 * Math.sin(this.cracks * 0.18) * Math.min(1, left / 2);
    const [x, z] = [this.headX - (dz / long) * bend, this.headZ + (dx / long) * bend];
    c.cues?.emit("ployCrack", x, z, 0, Math.atan2(dz, dx));
  }
}
