import { VIGIL } from "../../../content/tales";
import type { Heading } from "../../EnemySwarm";
import { around, each, gap, Tide, toward, type Spot, type Story, type TaleContext } from "../story";

export interface Lamp extends Spot {
  /** How much oil is in it (0: it is out). */
  oil: number;
  /** It was low when the hero came to it: full, it sends its light out. */
  low: boolean;
}

/** So near they throw themselves at it (m). */
const LEAPS = 0.85;

/** 守夜: five lamps burn down, and only the hero fills them; what comes out of the dark wants them out. */
export class Vigil implements Story {
  readonly lamps: Lamp[] = [];
  private lit = 0;
  private told = false;
  private readonly tide = new Tide(VIGIL.rate, VIGIL.most, [0.35, 0.62, 0.84]);
  private c!: TaleContext;

  /** How much of the light that could have been there was there (%). */
  get score(): number {
    const { c } = this;
    return c && c.t > 0 ? Math.round((100 * this.lit) / c.t) : 100;
  }

  get burning(): number {
    return this.lamps.filter(({ oil }) => oil > 0).length;
  }

  get tally(): string {
    return `光 ${this.score}%`;
  }

  start(c: TaleContext): void {
    this.c = c;
    const a = VIGIL.apart;
    const spots = [
      [0, 0],
      [-0.78 * a, -0.63 * a],
      [0.78 * a, -0.63 * a],
      [0.78 * a, 0.63 * a],
      [-0.78 * a, 0.63 * a],
    ];
    spots.forEach(([x, z], k) => this.lamps.push({ x, z, oil: 1 - k * 0.12, low: false }));
    c.hero.position.z = 2.4;
  }

  step(c: TaleContext): void {
    const { lamps } = this;
    if (c.t < 0) return;
    this.tide.flow(c, () => {
      const at = lamps[Math.floor(c.rng() * lamps.length)];
      return around(c.rng, at.x * 0.5, at.z * 0.5, VIGIL.from);
    });
    for (const lamp of lamps) this.burn(c, lamp);
    each(c.swarm, (i) => {
      const { x, z } = c.swarm;
      const lamp = lamps.find((l) => l.oil > 0 && gap(x[i], z[i], l) < LEAPS);
      if (!lamp) return;
      const great = !c.swarm.common(i);
      lamp.oil -= (VIGIL.bite * (great ? 4 : 1)) / VIGIL.burns;
      c.cues?.emit("lampBitten", lamp.x, lamp.z);
      c.swarm.dismiss(i);
      if (lamp.oil <= 0) this.goesOut(c, lamp);
    });
    this.lit += (this.burning / lamps.length) * c.dt;
    // In the light one's wounds close.
    if (lamps.some((l) => l.oil > 0 && gap(c.hx, c.hz, l) < VIGIL.light))
      c.hero.heal(c.hero.maxHp * 0.016 * c.dt);
    if (this.burning === 0) c.end(false);
  }

  private burn(c: TaleContext, lamp: Lamp): void {
    const before = lamp.oil;
    if (gap(c.hx, c.hz, lamp) < VIGIL.near) {
      if (lamp.oil < VIGIL.low) lamp.low = true;
      lamp.oil = Math.min(1, lamp.oil + c.dt / VIGIL.fills);
      if (lamp.oil < 1 || !lamp.low) return;
      lamp.low = false;
      c.blast(lamp.x, lamp.z, VIGIL.burst, VIGIL.might);
      c.cues?.emit("lampFull", lamp.x, lamp.z);
      return;
    }
    lamp.low = false;
    if (lamp.oil <= 0) return;
    lamp.oil -= ((1 + 0.3 * c.u) * c.dt) / VIGIL.burns;
    if (lamp.oil <= 0) this.goesOut(c, lamp);
    else if (before >= 0.25 && lamp.oil < 0.25) c.cues?.emit("lampLow", lamp.x, lamp.z);
  }

  private goesOut(c: TaleContext, lamp: Lamp): void {
    lamp.oil = 0;
    c.cues?.emit("lampOut", lamp.x, lamp.z);
    if (!this.told) c.say("燈熄了也能再點：站到它旁邊");
    this.told = true;
  }

  heading(i: number, way: Heading): void {
    const { swarm } = this.c;
    let best: Lamp | null = null;
    let near = Infinity;
    for (const lamp of this.lamps) {
      const d = gap(swarm.x[i], swarm.z[i], lamp);
      if (lamp.oil > 0 && d < near) [best, near] = [lamp, d];
    }
    if (best) toward(swarm, i, best, way);
  }

  /** The lamp that needs one most, by how long it still burns and how far it is. */
  lure(c: TaleContext): Spot | null {
    const need = (l: Lamp) => l.oil * VIGIL.burns + gap(c.hx, c.hz, l) * 0.6;
    const [worst] = this.lamps.toSorted((a, b) => need(a) - need(b));
    return worst;
  }
}
