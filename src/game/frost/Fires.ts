import type { FiresDef } from "../../content/lands/frost/terrain";
import type { Cues } from "../cues";
import { cellHash } from "../Eruptions";

/** No brazier this close to where the hero starts. */
const CLEAR_RADIUS = 7;

/** What lighting a brazier costs, in metres one could have walked meanwhile. */
const WAITS = 6;

/** Where to run to from a blizzard: how far it is, all told, and whether it burns already. */
export interface Haven {
  readonly x: number;
  readonly z: number;
  readonly d: number;
  readonly burns: boolean;
}

/** A brazier somebody has been at. Every other one stands cold and dark. */
export interface Fire {
  readonly key: number;
  readonly x: number;
  readonly z: number;
  /** How far it has been kindled, 0..1. */
  progress: number;
  /** Seconds it still burns (0: it does not), then seconds until its ashes can be lit again. */
  left: number;
  ashes: number;
}

/**
 * The iron braziers of 霜嶺雪原: fixed spots on an endless jittered grid, the same in every run. Whoever
 * stands by one lights it; it burns for a while and then lies in ashes. Draws no random numbers.
 */
export class Fires {
  def: FiresDef | null = null;
  /** Those that are being kindled, burn, or lie in ashes, by cell. */
  private readonly touched = new Map<number, Fire>();
  /** Lit in this run. */
  lit = 0;
  private readonly best = { x: 0, z: 0, d: Infinity, burns: false };
  /** From where, and for how long, a `haven` is asked for. */
  private readonly from = [0, 0, 0];
  private readonly weigh = (x: number, z: number, state: Fire | undefined): void => {
    const [px, pz, lasting] = this.from;
    const burns = state !== undefined && state.left > 0;
    // (About to go out, or out just now: it could not be lit again in time.)
    if (state && (state.ashes > 0 || (burns && state.left <= lasting))) return;
    // (One that burns saves the time it takes to light another.)
    const d = Math.hypot(x - px, z - pz) + (burns ? 0 : WAITS);
    const { best } = this;
    if (d >= best.d) return;
    best.x = x;
    best.z = z;
    best.d = d;
    best.burns = burns;
  };

  /** Somebody stands by it: from now on it is looked after. */
  private readonly touch = (x: number, z: number, state: Fire | undefined, key: number): void => {
    if (!state) this.touched.set(key, { key, x, z, progress: 0, left: 0, ashes: 0 });
  };

  use(def: FiresDef | undefined): void {
    this.def = def ?? null;
    this.touched.clear();
    this.lit = 0;
  }

  /** Calls `each(x, z, state)` for every brazier within `reach` of (x, z); `state` once touched. */
  forEachFire(
    x: number,
    z: number,
    reach: number,
    each: (fx: number, fz: number, state: Fire | undefined, key: number) => void,
  ): void {
    const { def } = this;
    if (!def) return;
    const c = def.cell;
    for (let cx = Math.floor((x - reach) / c); cx <= Math.floor((x + reach) / c); cx++) {
      for (let cz = Math.floor((z - reach) / c); cz <= Math.floor((z + reach) / c); cz++) {
        if (cellHash(cx, cz, 61) >= def.density) continue;
        const fx = (cx + 0.2 + cellHash(cx, cz, 62) * 0.6) * c;
        const fz = (cz + 0.2 + cellHash(cx, cz, 63) * 0.6) * c;
        if (fx * fx + fz * fz < CLEAR_RADIUS * CLEAR_RADIUS) continue;
        if ((fx - x) ** 2 + (fz - z) ** 2 > reach * reach) continue;
        const key = (cx + 50_000) * 100_000 + (cz + 50_000);
        each(fx, fz, this.touched.get(key), key);
      }
    }
  }

  /** Whether a fire warms (x, z). */
  warms(x: number, z: number): boolean {
    const { def } = this;
    if (!def) return false;
    const r2 = def.warm * def.warm;
    for (const f of this.touched.values())
      if (f.left > 0 && (f.x - x) ** 2 + (f.z - z) ** 2 <= r2) return true;
    return false;
  }

  /**
   * The brazier best run to from (x, z), within `reach`: one that burns for `lasting` seconds yet, or can be
   * lit. The same object every time, until asked again.
   */
  haven(x: number, z: number, reach: number, lasting: number): Haven | null {
    const { best } = this;
    best.d = Infinity;
    this.from[0] = x;
    this.from[1] = z;
    this.from[2] = lasting;
    this.forEachFire(x, z, reach, this.weigh);
    return best.d < Infinity ? best : null;
  }

  /** `dt` seconds later, with the hero at (hx, hz); who carries fire (`torch`) lights them at once. */
  update(dt: number, hx: number, hz: number, torch: boolean, cues?: Cues): void {
    const { def } = this;
    if (!def) return;
    this.forEachFire(hx, hz, def.reach, this.touch);
    for (const f of this.touched.values()) {
      if (f.left > 0) {
        f.left -= dt;
        if (f.left > 0) continue;
        f.left = f.progress = 0;
        f.ashes = def.ashes;
        cues?.emit("fireOut", f.x, f.z);
      } else if (f.ashes > 0) f.ashes -= dt;
      else if ((f.x - hx) ** 2 + (f.z - hz) ** 2 <= def.reach * def.reach) {
        f.progress = torch ? 1 : f.progress + dt / def.kindle;
        if (f.progress < 1) continue;
        f.left = def.burns;
        this.lit++;
        cues?.emit("fireLit", f.x, f.z, def.warm);
      } else {
        f.progress -= dt / def.kindle;
        if (f.progress <= 0) this.touched.delete(f.key);
      }
    }
  }
}
