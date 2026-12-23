import { ECHO } from "../../content/omens";
import type { CueName } from "../cues";
import type { Heading } from "../EnemySwarm";
import { blow, common, type Omen, type OmenContext } from "./Omen";

/** The hero's way is noted this often (s). */
const TICK = 0.05;
const STEPS = Math.ceil(ECHO.lag / TICK) + 2;
/** The hero's blows and moments of the last seconds: the latest of them, if there are more. */
const BLOWS = 4096;
const MOMENTS = 512;
/** Enemies this near to the echo have reached it (m). */
const THERE = 0.9;

/** One of the crowd who fell, and will stand up again. */
export interface Fallen {
  x: number;
  z: number;
  kind: number;
  hp: number;
  /** When it rises (the omen's clock). */
  at: number;
}

interface Moment {
  name: CueName;
  x: number;
  z: number;
  size: number;
  value: number;
  at: number;
}

/**
 * 時光殘影: the hero of some seconds ago is still there. Its echo walks the hero's way after it and every
 * blow falls once more where it fell; the enemies nearer to it take it for the hero. But time repeats
 * for them as well: whoever fell stands up again after as long, once. (Their mark is 1.)
 */
export class Echo implements Omen {
  readonly id = "echo";
  /** Seconds it has ruled. */
  clock = 0;
  /** Where the echo is. */
  x = 0;
  z = 0;
  /** Those who will rise again, the next one first. */
  readonly fallen: Fallen[] = [];
  private readonly wayX = new Float32Array(STEPS);
  private readonly wayZ = new Float32Array(STEPS);
  private steps = 0;
  private readonly blowAt = new Float32Array(BLOWS);
  private readonly blowX = new Float32Array(BLOWS);
  private readonly blowZ = new Float32Array(BLOWS);
  private readonly amount = new Float32Array(BLOWS);
  /** Blows noted and blows repeated so far. */
  private noted = 0;
  private repeated = 0;
  private readonly moments: Moment[] = [];
  private readonly found = new Int32Array(1);
  private readonly spot = { x: 0, z: 0 };
  private c!: OmenContext;

  hold(c: OmenContext): void {
    this.c = c;
  }

  start(c: OmenContext): void {
    this.x = c.hx;
    this.z = c.hz;
  }

  update(c: OmenContext): void {
    this.clock = c.t;
    while (this.steps * TICK <= c.t) {
      const k = this.steps++ % STEPS;
      this.wayX[k] = c.hx;
      this.wayZ[k] = c.hz;
    }
    const { x, z } = this.at(c.t - ECHO.lag);
    this.x = x;
    this.z = z;
    this.repeat(c);
    this.raise(c);
  }

  /** Where the hero was at `t` (the omen's clock; as far back as the echo is). Overwritten by the next call. */
  at(t: number): Readonly<{ x: number; z: number }> {
    const last = this.steps - 1;
    const f = Math.min(last, Math.max(0, this.steps - STEPS, t / TICK));
    const a = Math.floor(f);
    const b = Math.min(last, a + 1);
    const k = f - a;
    const { spot, wayX, wayZ } = this;
    spot.x = wayX[a % STEPS] * (1 - k) + wayX[b % STEPS] * k;
    spot.z = wayZ[a % STEPS] * (1 - k) + wayZ[b % STEPS] * k;
    return spot;
  }

  /** A blow of the hero's: noted, and it goes through as it is. */
  guard(c: OmenContext, i: number, amount: number): number {
    const { swarm } = c;
    if (swarm.sourceKind !== "weapon" || this.noted - this.repeated >= BLOWS) return amount;
    const k = this.noted++ % BLOWS;
    this.blowAt[k] = c.t + ECHO.lag;
    this.blowX[k] = swarm.x[i];
    this.blowZ[k] = swarm.z[i];
    this.amount[k] = amount;
    return amount;
  }

  /** What the hero's weapons made seen and heard. */
  heard(c: OmenContext, name: CueName, x: number, z: number, size: number, value: number): void {
    if (this.moments.length < MOMENTS) this.moments.push({ name, x, z, size, value, at: c.t + ECHO.lag });
  }

  /** What the hero did so long ago happens again. */
  private repeat(c: OmenContext): void {
    const { swarm } = c;
    let seen = 0;
    while (seen < this.moments.length && this.moments[seen].at <= c.t) {
      const { name, x, z, size, value } = this.moments[seen++];
      c.cues?.emit(name, x, z, size, value);
    }
    if (seen > 0) this.moments.splice(0, seen);
    while (this.repeated < this.noted) {
      const k = this.repeated % BLOWS;
      if (this.blowAt[k] > c.t) break;
      this.repeated++;
      const x = this.blowX[k];
      const z = this.blowZ[k];
      if (swarm.nearestAlive(x, z, 1, ECHO.reach, this.found) > 0)
        blow(c, this.id, this.found[0], this.amount[k] * ECHO.share, x, z);
    }
  }

  /** Whoever fell so long ago stands up again. */
  private raise(c: OmenContext): void {
    const { swarm } = c;
    let up = 0;
    while (up < this.fallen.length && this.fallen[up].at <= c.t) {
      const { x, z, kind, hp } = this.fallen[up++];
      if (swarm.summonRoom <= 0) continue;
      const i = swarm.spawnAt(x, z, hp, kind, c.hx, c.hz);
      if (i < 0) continue;
      swarm.mark[i] = 1;
      swarm.shade[i] = 1;
      c.cues?.emit("omenRise", x, z);
    }
    if (up > 0) this.fallen.splice(0, up);
  }

  died(c: OmenContext, x: number, z: number, kind: number, i: number): void {
    const { swarm } = c;
    if (!common(c, i) || swarm.mark[i] > 0 || this.fallen.length >= ECHO.most) return;
    this.fallen.push({ x, z, kind, hp: swarm.maxHp[i] * ECHO.hp, at: c.t + ECHO.lag });
  }

  /** Whoever is nearer to the echo goes for it. */
  heading(i: number, way: Heading): void {
    const { swarm, hx, hz } = this.c;
    const dx = this.x - swarm.x[i];
    const dz = this.z - swarm.z[i];
    const d = Math.hypot(dx, dz);
    if (d > ECHO.sight || d >= Math.hypot(hx - swarm.x[i], hz - swarm.z[i])) return;
    way.x = d < THERE ? 0 : dx / d;
    way.z = d < THERE ? 0 : dz / d;
  }

  end({ swarm }: OmenContext): void {
    for (let i = 0; i < swarm.count; i++) swarm.mark[i] = 0;
    this.fallen.length = 0;
    this.moments.length = 0;
  }
}
