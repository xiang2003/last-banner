import { BALANCE } from "../content/balance";
import type { PillarDef } from "../content/stages";
import type { Rng } from "../util/rng";
import type { Cues } from "./cues";
import type { EnemySwarm } from "./EnemySwarm";
import { cellHash } from "./Eruptions";

/** No pillar this close to where the hero starts. */
const CLEAR_RADIUS = 6;
/** Most pillars lit (or warming up) at once. */
const MAX_LIT = 16;

const lerp = (range: readonly [number, number], t: number) => range[0] + (range[1] - range[0]) * t;

/**
 * The pillars of light of a stage that has them: fixed spots on an endless jittered grid, the same
 * in every run (the vents' grid, other salts). Every few seconds some of the ones near the hero
 * light up, after a short glow; the crowd standing in a lit pillar is warded (a holy shield, topped
 * up while it stays in the light). Elites and bosses are not: they have wards of their own.
 * Simulation only (render/PillarView draws them).
 */
export class Pillars {
  def: PillarDef | null = null;
  /** Lit and warming pillars, four numbers each: x, z, when the light comes on, when it goes out. */
  readonly lit: number[] = [];
  private timer = 0;
  private nextTick = 0;
  /** Scratch: the pillars within reach (x, z pairs). */
  private readonly near: number[] = [];

  /** Switch to a stage's pillars (none: this stage has none). */
  use(def: PillarDef | undefined): void {
    this.def = def ?? null;
    this.timer = def ? def.every[0] : 0;
    this.nextTick = 0;
    this.lit.length = 0;
  }

  /** Calls `each(x, z)` for every pillar within `reach` of (x, z). */
  forEachPillar(x: number, z: number, reach: number, each: (px: number, pz: number) => void): void {
    const def = this.def;
    if (!def) return;
    const c = def.cell;
    const r2 = reach * reach;
    for (let cx = Math.floor((x - reach) / c); cx <= Math.floor((x + reach) / c); cx++) {
      for (let cz = Math.floor((z - reach) / c); cz <= Math.floor((z + reach) / c); cz++) {
        if (cellHash(cx, cz, 21) >= def.density) continue;
        const px = (cx + 0.2 + cellHash(cx, cz, 22) * 0.6) * c;
        const pz = (cz + 0.2 + cellHash(cx, cz, 23) * 0.6) * c;
        if (px * px + pz * pz < CLEAR_RADIUS * CLEAR_RADIUS) continue;
        const dx = px - x;
        const dz = pz - z;
        if (dx * dx + dz * dz <= r2) each(px, pz);
      }
    }
  }

  /** True when (x, z) stands in a pillar whose light is on. */
  shining(x: number, z: number, now: number): boolean {
    const def = this.def;
    if (!def) return false;
    const lit = this.lit;
    for (let k = 0; k < lit.length; k += 4) {
      if (now < lit[k + 2]) continue;
      if ((lit[k] - x) ** 2 + (lit[k + 1] - z) ** 2 <= def.radius * def.radius) return true;
    }
    return false;
  }

  /**
   * Advance the lighting clock and ward the crowd in lit pillars. `progress` runs from 0 (run
   * start) to 1 (the final boss) and scales how often and how many.
   */
  update(
    dt: number,
    now: number,
    progress: number,
    hx: number,
    hz: number,
    swarm: EnemySwarm,
    rng: Rng,
    cues?: Cues,
  ): void {
    const def = this.def;
    if (!def) return;
    this.expire(now);
    const p = Math.min(1, Math.max(0, progress));
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = lerp(def.every, p);
      this.light(now, hx, hz, Math.round(lerp(def.count, p)), rng, cues);
    }
    if (now < this.nextTick) return;
    this.nextTick = now + BALANCE.ward.tick;
    const until = now + BALANCE.ward.seconds;
    const lit = this.lit;
    for (let k = 0; k < lit.length; k += 4) {
      if (now < lit[k + 2]) continue;
      swarm.forEachAliveInRadius(lit[k], lit[k + 1], def.radius, (i) => {
        if (swarm.kinds[swarm.kind[i]].raisable) swarm.ward(i, swarm.maxHp[i] * def.shield, until);
      });
    }
  }

  /**
   * Light up to `count` random unlit pillars within reach of (hx, hz), after the usual warning, for
   * `seconds` (default: the stage's). Returns how many it lit.
   */
  light(now: number, hx: number, hz: number, count: number, rng: Rng, cues?: Cues, seconds?: number): number {
    const def = this.def;
    if (!def) return 0;
    const near = this.near;
    near.length = 0;
    this.forEachPillar(hx, hz, def.reach, (x, z) => {
      if (!this.isLit(x, z)) near.push(x, z);
    });
    let left = near.length / 2;
    let done = 0;
    while (done < count && left > 0 && this.lit.length < MAX_LIT * 4) {
      const k = Math.floor(rng() * left);
      left--;
      const x = near[k * 2];
      const z = near[k * 2 + 1];
      this.lit.push(x, z, now + def.warn, now + def.warn + (seconds ?? def.seconds));
      cues?.emit("pillarLight", x, z, def.radius);
      // Swap-remove so no pillar is picked twice.
      near[k * 2] = near[left * 2];
      near[k * 2 + 1] = near[left * 2 + 1];
      done++;
    }
    return done;
  }

  private isLit(x: number, z: number): boolean {
    const lit = this.lit;
    for (let k = 0; k < lit.length; k += 4) if (lit[k] === x && lit[k + 1] === z) return true;
    return false;
  }

  private expire(now: number): void {
    const lit = this.lit;
    let kept = 0;
    for (let k = 0; k < lit.length; k += 4) {
      if (now >= lit[k + 3]) continue;
      for (let j = 0; j < 4; j++) lit[kept + j] = lit[k + j];
      kept += 4;
    }
    lit.length = kept;
  }
}
