import type { IceDef } from "../../content/lands/frost/terrain";
import { cellHash } from "../Eruptions";
import type { Fires } from "./Fires";

/** No lake reaches this close to where the hero starts, nor to a brazier (m). */
const CLEAR_RADIUS = 9;
const SHORE = 2;
/** Between the giant's lake and the next (m). */
const APART = 1.5;

/** How far a lake's shore is from its middle, `a` radians round it, for a radius of 1 (the shader has it too). */
export const shoreAt = (a: number, turn: number): number =>
  0.84 + 0.1 * Math.sin(2 * a + turn) + 0.06 * Math.sin(3 * a + 2.3 * turn);

/** The lakes this far from the hero (m) are kept at hand, until he has gone this far. */
const REACH = 34;
const STALE = 6;
const MOST = 32;

/** The frozen lakes of 霜嶺雪原: fixed spots, the same in every run, clear of the braziers. */
export class Ice {
  def: IceDef | null = null;
  private crowded = false;
  private readonly crowds = () => void (this.crowded = true);
  /** The lakes at hand (x, z, r, turn), and where the hero was when they were looked up. */
  private readonly near = new Float64Array(MOST * 4);
  private count = 0;
  private atX = Infinity;
  private atZ = Infinity;
  private readonly keep = (x: number, z: number, r: number, turn: number) => {
    if (this.count < MOST) this.near.set([x, z, r, turn], 4 * this.count++);
  };

  constructor(private readonly fires: Fires) {}

  use(def: IceDef | undefined): void {
    this.def = def ?? null;
    this.count = 0;
    this.atX = Infinity;
  }

  /** The hero is at (hx, hz): `holds` answers for what is round there. */
  follow(hx: number, hz: number): void {
    if (!this.def || Math.hypot(hx - this.atX, hz - this.atZ) < STALE) return;
    this.atX = hx;
    this.atZ = hz;
    this.count = 0;
    this.forEachLake(hx, hz, REACH, this.keep);
  }

  /** Whether (x, z) is on the ice. */
  holds(x: number, z: number): boolean {
    const { near } = this;
    for (let k = 0; k < this.count * 4; k += 4) {
      const dx = x - near[k];
      const dz = z - near[k + 1];
      const r = near[k + 2];
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r && d2 < (r * shoreAt(Math.atan2(dz, dx), near[k + 3])) ** 2) return true;
    }
    return false;
  }

  /** Calls `each(x, z, r, turn)` for every lake whose middle is within `reach` of (x, z). */
  forEachLake(
    x: number,
    z: number,
    reach: number,
    each: (lx: number, lz: number, r: number, turn: number) => void,
  ): void {
    const { def } = this;
    if (!def) return;
    const c = def.cell;
    const [least, most] = def.radius;
    const [gx, gz, gr, turn] = def.giant;
    if ((gx - x) ** 2 + (gz - z) ** 2 <= reach * reach) each(gx, gz, gr, turn);
    for (let cx = Math.floor((x - reach) / c); cx <= Math.floor((x + reach) / c); cx++) {
      for (let cz = Math.floor((z - reach) / c); cz <= Math.floor((z + reach) / c); cz++) {
        if (cellHash(cx, cz, 71) >= def.density) continue;
        const r = least + (most - least) * cellHash(cx, cz, 74);
        const lx = (cx + 0.25 + cellHash(cx, cz, 72) * 0.5) * c;
        const lz = (cz + 0.25 + cellHash(cx, cz, 73) * 0.5) * c;
        if (Math.hypot(lx, lz) < CLEAR_RADIUS + r || Math.hypot(lx - gx, lz - gz) < gr + r + APART) continue;
        if ((lx - x) ** 2 + (lz - z) ** 2 > reach * reach) continue;
        this.crowded = false;
        this.fires.forEachFire(lx, lz, r + SHORE, this.crowds);
        if (!this.crowded) each(lx, lz, r, cellHash(cx, cz, 75) * Math.PI * 2);
      }
    }
  }
}
