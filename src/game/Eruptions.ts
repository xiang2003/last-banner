import type { EruptionDef } from "../content/stages";
import type { Rng } from "../util/rng";
import type { Hazards } from "./Hazards";

export const LAVA_COLOR = 0xff6a1a;
/** No vent this close to where the hero starts. */
const CLEAR_RADIUS = 5;

/** A deterministic hash of a grid cell (and a salt) to [0, 1). */
export function cellHash(cx: number, cz: number, salt: number): number {
  let h = Math.imul(cx, 0x27d4eb2d) ^ Math.imul(cz, 0x165667b1) ^ Math.imul(salt, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const lerp = (range: readonly [number, number], t: number) => range[0] + (range[1] - range[0]) * t;

/**
 * Lava vents of a stage that has them. The vents are fixed spots on an endless jittered grid, the
 * same in every run, so a player can learn to keep off them; every few seconds some of the ones
 * near the hero erupt, each a telegraphed circle strike. Simulation only (render/VentView draws
 * the vents).
 */
export class Eruptions {
  def: EruptionDef | null = null;
  private timer = 0;
  /** Scratch: the vents within reach (x, z pairs). */
  private readonly near: number[] = [];

  /** Switch to a stage's vents (none: this stage has no lava). */
  use(def: EruptionDef | undefined): void {
    this.def = def ?? null;
    this.timer = def ? def.every[0] : 0;
  }

  /** Calls `each(x, z)` for every vent within `radius` of (x, z). */
  forEachVent(x: number, z: number, radius: number, each: (vx: number, vz: number) => void): void {
    const def = this.def;
    if (!def) return;
    const c = def.cell;
    const r2 = radius * radius;
    for (let cx = Math.floor((x - radius) / c); cx <= Math.floor((x + radius) / c); cx++) {
      for (let cz = Math.floor((z - radius) / c); cz <= Math.floor((z + radius) / c); cz++) {
        if (cellHash(cx, cz, 1) >= def.density) continue;
        const vx = (cx + 0.15 + cellHash(cx, cz, 2) * 0.7) * c;
        const vz = (cz + 0.15 + cellHash(cx, cz, 3) * 0.7) * c;
        if (vx * vx + vz * vz < CLEAR_RADIUS * CLEAR_RADIUS) continue;
        const dx = vx - x;
        const dz = vz - z;
        if (dx * dx + dz * dz <= r2) each(vx, vz);
      }
    }
  }

  /**
   * Advance the eruption clock. `progress` runs from 0 (run start) to 1 (the final boss) and
   * scales how often, how many and how hard.
   */
  update(
    dt: number,
    now: number,
    progress: number,
    hx: number,
    hz: number,
    hazards: Hazards,
    rng: Rng,
  ): void {
    const def = this.def;
    if (!def) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    const p = Math.min(1, Math.max(0, progress));
    this.timer = lerp(def.every, p);
    this.erupt(now, hx, hz, Math.round(lerp(def.vents, p)), lerp(def.damage, p), hazards, rng);
  }

  /** Erupt up to `count` random vents within reach of (hx, hz). Returns how many erupted. */
  erupt(
    now: number,
    hx: number,
    hz: number,
    count: number,
    damage: number,
    hazards: Hazards,
    rng: Rng,
  ): number {
    const def = this.def;
    if (!def) return 0;
    const near = this.near;
    near.length = 0;
    this.forEachVent(hx, hz, def.reach, (x, z) => near.push(x, z));
    let left = near.length / 2;
    let fired = 0;
    while (fired < count && left > 0) {
      const k = Math.floor(rng() * left);
      left--;
      hazards.strike(now, def.warn, damage, {
        shape: "circle",
        x: near[k * 2],
        z: near[k * 2 + 1],
        radius: def.radius,
        color: LAVA_COLOR,
      });
      // Swap-remove so no vent fires twice in one eruption.
      near[k * 2] = near[left * 2];
      near[k * 2 + 1] = near[left * 2 + 1];
      fired++;
    }
    return fired;
  }
}
