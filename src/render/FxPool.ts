import { createFx, type Frame, type FxInstance, type FxOptions } from "pixelfx";
import { FX_LIBRARY, type FxId } from "./fxLibrary";

/** Projects a ground point (x, z) to frame pixels, writing them into `out`. */
export type Project = (x: number, z: number, out: { x: number; y: number }) => void;

interface Live {
  id: FxId;
  fx: FxInstance;
  cost: number;
  priority: number;
  /** Ground anchor; re-projected every frame so effects stay put while the camera moves. */
  x: number;
  z: number;
}

/**
 * The pixelfx effects playing right now. Drawing pixel effects costs real CPU time (a big
 * explosion is about a millisecond a frame), so the pool keeps the summed cost of live effects
 * under a budget and each effect under its own cap. When something important arrives (a boss
 * dying) it pushes out less important effects; when something unimportant arrives (one more
 * skeleton dying) and there is no room, it is simply skipped.
 *
 * No DOM here, so it runs (and is tested) in Node; the canvas lives in PixelFxLayer.
 */
export class FxPool {
  private readonly live: Live[] = [];
  private readonly at = { x: 0, y: 0 };
  private seed = 1;
  private spent = 0;

  /** `budget` in the library's cost units (≈ milliseconds of drawing per frame). */
  constructor(public budget = 2.5) {}

  /**
   * Start effect `id` on the ground at (x, z). Returns false if there was no room for it.
   * Higher `priority` wins room from lower; equal priority never evicts.
   */
  spawn(id: FxId, x: number, z: number, options: FxOptions = {}, priority = 0): boolean {
    // pixelfx loops forever drawing at a NaN position, so one bad coordinate would freeze the tab.
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const entry = FX_LIBRARY[id];
    let same = 0;
    for (const l of this.live) if (l.id === id) same++;
    if (same >= entry.cap && !this.evict(priority, id)) return false;
    while (this.spent + entry.cost > this.budget) {
      if (!this.evict(priority)) return false;
    }
    const fx = createFx(entry.mod, { seed: this.seed++, ...options });
    this.live.push({ id, fx, cost: entry.cost, priority, x, z });
    this.spent += entry.cost;
    return true;
  }

  update(dt: number): void {
    for (let k = this.live.length - 1; k >= 0; k--) {
      const l = this.live[k];
      l.fx.update(dt);
      if (l.fx.done()) this.removeAt(k);
    }
  }

  /** Draw every live effect into `frame`, oldest first (newer ones on top). */
  draw(frame: Frame, project: Project): void {
    for (const l of this.live) {
      project(l.x, l.z, this.at);
      if (!Number.isFinite(this.at.x) || !Number.isFinite(this.at.y)) continue;
      l.fx.options.x = this.at.x;
      l.fx.options.y = this.at.y;
      l.fx.draw(frame);
    }
  }

  get count(): number {
    return this.live.length;
  }

  /** Summed cost of the live effects. */
  get cost(): number {
    return this.spent;
  }

  countOf(id: FxId): number {
    let n = 0;
    for (const l of this.live) if (l.id === id) n++;
    return n;
  }

  clear(): void {
    this.live.length = 0;
    this.spent = 0;
  }

  /**
   * Drop the oldest live effect with priority below `priority` (or, given `id`, the oldest of that
   * effect with priority at most `priority`). Returns false if none qualifies.
   */
  private evict(priority: number, id?: FxId): boolean {
    let pick = -1;
    for (let k = 0; k < this.live.length; k++) {
      const l = this.live[k];
      const ok = id ? l.id === id && l.priority <= priority && priority > 0 : l.priority < priority;
      if (ok && (pick < 0 || l.priority < this.live[pick].priority)) pick = k;
    }
    if (pick < 0) return false;
    this.removeAt(pick);
    return true;
  }

  private removeAt(k: number): void {
    this.spent -= this.live[k].cost;
    this.live.splice(k, 1);
    if (this.live.length === 0) this.spent = 0;
  }
}
