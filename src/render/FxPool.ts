import { createFx, type Frame, type FxInstance, type FxOptions } from "pixelfx";
import { FX_LIBRARY, NO_FIGURE, type FxId } from "./fxLibrary";

/** Projects a ground point (x, z) to frame pixels, writing them into `out`. */
export type Project = (x: number, z: number, out: { x: number; y: number }) => void;

/** Where an effect points, and how long it may play. */
export interface FxPlacement {
  /**
   * The ground direction it points along (radians, atan2(z, x)): a directional effect, which pixelfx
   * draws facing right, is turned to follow it on screen.
   */
  heading?: number;
  /** Seconds before it is told to end (a loop fades out, a long one-shot is cut short). */
  life?: number;
  /**
   * Seconds of the effect already played when it appears: skips a wind-up (a bolt's charge, a block
   * of ice cracking) so its blow lands on the moment the game deals it.
   */
  start?: number;
}

interface Live {
  id: FxId;
  fx: FxInstance;
  cost: number;
  priority: number;
  /** Ground anchor; re-projected every frame so effects stay put while the camera moves. */
  x: number;
  z: number;
  /** Ground heading (NaN: none), turned into a screen angle every frame. */
  heading: number;
  /** Seconds left before it is stopped (Infinity: plays to its end). */
  left: number;
}

/** How fast the pool's idea of this machine's speed follows the measured draw times. */
const LEARN_RATE = 0.05;
/**
 * The library's costs may be off by this much either way on some machine, and no more. A slow
 * phone can draw eight times slower than the laptop the costs were measured on.
 */
const SCALE_LIMITS: [number, number] = [0.5, 8];

/**
 * The pixelfx effects playing right now. Drawing pixel effects costs real CPU time (a big
 * explosion is about a millisecond a frame), so the pool keeps the summed cost of live effects
 * under a budget and each effect under its own cap.
 *
 * The library's costs were measured on one machine. The layer reports how long each frame's
 * drawing really took (`measured`), and the pool learns the ratio, so the budget is real
 * milliseconds on whatever machine runs the game: a slower laptop plays fewer effects at once. When something important arrives (a boss
 * dying) it pushes out less important effects; when something unimportant arrives (one more
 * skeleton dying) and there is no room, it is simply skipped.
 *
 * No DOM here, so it runs (and is tested) in Node; the canvas lives in PixelFxLayer.
 */
export class FxPool {
  private readonly live: Live[] = [];
  private readonly at = { x: 0, y: 0 };
  private readonly ahead = { x: 0, y: 0 };
  private seed = 1;
  private spent = 0;
  /** Real milliseconds per cost unit on this machine (learnt; 1 until measured). */
  private msPerUnit = 1;

  /** `budget`: milliseconds of drawing per frame that live effects may take together. */
  constructor(public budget = 2.5) {}

  /**
   * Start effect `id` on the ground at (x, z). Returns false if there was no room for it.
   * Higher `priority` wins room from lower; equal priority never evicts.
   */
  spawn(
    id: FxId,
    x: number,
    z: number,
    options: FxOptions = {},
    priority = 0,
    place: FxPlacement = {},
  ): boolean {
    // pixelfx loops forever drawing at a NaN position, so one bad coordinate would freeze the tab.
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const entry = FX_LIBRARY[id];
    let same = 0;
    for (const l of this.live) if (l.id === id) same++;
    if (same >= entry.cap && !this.evict(priority, id)) return false;
    while ((this.spent + entry.cost) * this.msPerUnit > this.budget) {
      if (!this.evict(priority)) return false;
    }
    const fx = createFx(entry.mod, { seed: this.seed++, actor: NO_FIGURE, ...options });
    if (place.start) fx.update(place.start);
    this.live.push({
      id,
      fx,
      cost: entry.cost,
      priority,
      x,
      z,
      heading: place.heading ?? Number.NaN,
      left: place.life ?? Infinity,
    });
    this.spent += entry.cost;
    return true;
  }

  update(dt: number): void {
    for (let k = this.live.length - 1; k >= 0; k--) {
      const l = this.live[k];
      l.fx.update(dt);
      l.left -= dt;
      if (l.left <= 0) {
        l.fx.stop();
        l.left = Infinity;
      }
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
      if (!Number.isNaN(l.heading)) {
        // A metre along the heading, on screen: the camera's tilt foreshortens it.
        project(l.x + Math.cos(l.heading), l.z + Math.sin(l.heading), this.ahead);
        l.fx.options.angle = Math.atan2(this.ahead.y - this.at.y, this.ahead.x - this.at.x);
      }
      l.fx.draw(frame);
    }
  }

  /**
   * The last `draw` took `ms` of real time: nudge the machine-speed estimate toward what that says.
   * Frames with almost nothing live say little, so they are ignored.
   */
  measured(ms: number): void {
    if (this.spent < 0.1 || !Number.isFinite(ms)) return;
    const ratio = Math.min(SCALE_LIMITS[1], Math.max(SCALE_LIMITS[0], ms / this.spent));
    this.msPerUnit += (ratio - this.msPerUnit) * LEARN_RATE;
  }

  /** Real milliseconds per cost unit, as learnt so far. */
  get scale(): number {
    return this.msPerUnit;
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
