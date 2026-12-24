import type { RelicId } from "../content/relics";
import type { Cues } from "./cues";

export const MAX_RELICS = 8;
const MAGNET_SPEED = 12;
const COLLECT_RADIUS = 0.6;

/** Directions a falling relic chooses from, and how wide a path to each must be clear (m). */
const WAYS = 12;
const PATH_WIDTH = 5;

/** The enemies on the field, as far as `openSpot` cares. */
interface Crowd {
  readonly count: number;
  readonly x: ArrayLike<number>;
  readonly z: ArrayLike<number>;
}

/**
 * The spot `distance` metres from (x, z) with the fewest enemies on the way there, of a dozen
 * directions starting at angle `turn` (the first of equals wins).
 */
export function openSpot(
  crowd: Crowd,
  x: number,
  z: number,
  distance: number,
  turn: number,
): [number, number] {
  let best: [number, number] = [x, z];
  let fewest = Infinity;
  for (let k = 0; k < WAYS; k++) {
    const angle = turn + (k / WAYS) * Math.PI * 2;
    const ux = Math.cos(angle);
    const uz = Math.sin(angle);
    let inWay = 0;
    for (let i = 0; i < crowd.count; i++) {
      const dx = crowd.x[i] - x;
      const dz = crowd.z[i] - z;
      const along = Math.min(distance, Math.max(0, dx * ux + dz * uz));
      if (Math.hypot(dx - ux * along, dz - uz * along) < PATH_WIDTH) inWay++;
    }
    if (inWay >= fewest) continue;
    fewest = inWay;
    best = [x + ux * distance, z + uz * distance];
  }
  return best;
}

interface Relic {
  id: RelicId;
  x: number;
  z: number;
  /** On its way to the hero (it never lets go again). */
  pulled: boolean;
  /** A number of its own, so views can tell a fresh drop from one moved by a removal. */
  serial: number;
}

/**
 * The relics lying on the field. Like soul crystals, one inside the pickup radius flies to the hero.
 * Only where they are and what was picked up; `RelicView` draws them.
 */
export class Relics {
  /** Where drops and pickups are reported as moments to feel (set by the session). */
  cues?: Cues;
  private readonly list: Relic[] = [];
  private drops = 0;
  /** Reused by `update` for what was picked up this frame. */
  private readonly picked: RelicId[] = [];

  get count(): number {
    return this.list.length;
  }

  x(k: number): number {
    return this.list[k].x;
  }

  z(k: number): number {
    return this.list[k].z;
  }

  id(k: number): RelicId {
    return this.list[k].id;
  }

  serial(k: number): number {
    return this.list[k].serial;
  }

  /** Whether one of these is already on the ground. */
  has(id: RelicId): boolean {
    return this.list.some((r) => r.id === id);
  }

  /** Leave a relic at (x, z). Returns false when the field holds all it can. */
  drop(id: RelicId, x: number, z: number): boolean {
    if (this.list.length >= MAX_RELICS) return false;
    this.list.push({ id, x, z, pulled: false, serial: ++this.drops });
    this.cues?.emit("relicDrop", x, z);
    return true;
  }

  /** Pull every relic in (引力場, a chest opening), wherever it lies. */
  magnetAll(): void {
    for (const r of this.list) r.pulled = true;
  }

  /**
   * Bring in the relics inside `pickupRadius` and collect those that reach the hero. Returns what was
   * collected (a reused array: read it before the next call).
   */
  update(dt: number, hx: number, hz: number, pickupRadius: number): readonly RelicId[] {
    this.picked.length = 0;
    for (let k = this.list.length - 1; k >= 0; k--) {
      const r = this.list[k];
      const dx = hx - r.x;
      const dz = hz - r.z;
      const d = Math.hypot(dx, dz);
      if (d <= pickupRadius) r.pulled = true;
      const step = r.pulled ? Math.min(d, MAGNET_SPEED * dt) : 0;
      if (step > 0) {
        r.x += (dx / d) * step;
        r.z += (dz / d) * step;
      }
      if (d - step > COLLECT_RADIUS) continue;
      this.picked.push(r.id);
      this.cues?.emit("relicPickup", r.x, r.z);
      this.list.splice(k, 1);
    }
    return this.picked;
  }

  /** They have come along to another field (遠征): all of them lie at (x, z). */
  gather(x: number, z: number): void {
    for (const r of this.list) [r.x, r.z] = [x, z];
  }

  /** Take every relic off the field; the function returned puts them back (通天塔). */
  putAside(): () => void {
    const kept = this.list.splice(0);
    return () => void this.list.splice(0, this.list.length, ...kept);
  }

  clear(): void {
    this.list.length = 0;
  }
}
