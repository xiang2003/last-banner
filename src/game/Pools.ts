import type { PoolDef } from "../content/stages";
import { cellHash } from "./Eruptions";

/** No pool this close to where the hero starts. */
const CLEAR_RADIUS = 6;

/**
 * The poison pools of a stage that has them: fixed spots on an endless jittered grid, the same in
 * every run (the vents' grid, other salts). Hazards reads them to slow and poison whoever stands
 * in one. Simulation only (render/PoolView draws them).
 */
export class Pools {
  def: PoolDef | null = null;
  /** Multiplies every pool's radius (the Sun Priestess makes the swamp rise). */
  grow = 1;

  /** Switch to a stage's pools (none: this stage has no swamp). */
  use(def: PoolDef | undefined): void {
    this.def = def ?? null;
    this.grow = 1;
  }

  /** Calls `each(x, z, radius)` for every pool whose middle is within `reach` of (x, z). */
  forEachPool(x: number, z: number, reach: number, each: (px: number, pz: number, r: number) => void): void {
    const def = this.def;
    if (!def) return;
    const c = def.cell;
    const r2 = reach * reach;
    for (let cx = Math.floor((x - reach) / c); cx <= Math.floor((x + reach) / c); cx++) {
      for (let cz = Math.floor((z - reach) / c); cz <= Math.floor((z + reach) / c); cz++) {
        if (cellHash(cx, cz, 11) >= def.density) continue;
        const px = (cx + 0.25 + cellHash(cx, cz, 12) * 0.5) * c;
        const pz = (cz + 0.25 + cellHash(cx, cz, 13) * 0.5) * c;
        if (px * px + pz * pz < CLEAR_RADIUS * CLEAR_RADIUS) continue;
        const dx = px - x;
        const dz = pz - z;
        if (dx * dx + dz * dz > r2) continue;
        const t = cellHash(cx, cz, 14);
        each(px, pz, (def.radius[0] + (def.radius[1] - def.radius[0]) * t) * this.grow);
      }
    }
  }

  /** True when a body of radius `r` at (x, z) stands in a pool. */
  contains(x: number, z: number, r: number): boolean {
    const def = this.def;
    if (!def) return false;
    let inside = false;
    this.forEachPool(x, z, def.radius[1] * this.grow + r, (px, pz, pr) => {
      if (!inside) inside = (px - x) ** 2 + (pz - z) ** 2 <= (pr + r) ** 2;
    });
    return inside;
  }
}
