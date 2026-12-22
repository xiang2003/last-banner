import type { BannerDef } from "../content/stages";
import type { Cues } from "./cues";
import type { EnemySwarm } from "./EnemySwarm";
import { cellHash } from "./Eruptions";

/** No banner this close to where the hero starts. */
const CLEAR_RADIUS = 9;
/** Red banners farther from the hero than this rouse nobody (the crowd despawns past it anyway). */
const ROUSE_REACH = 32;
/** The crowd around red banners is roused this often, each time for a little longer than that. */
const ROUSE_TICK = 0.2;
const ROUSE_FOR = 0.35;

/** One war banner the run has touched: how far its capture has come, or that it is ours. */
export interface BannerState {
  readonly x: number;
  readonly z: number;
  /** 0..1 while the hero stands by it. */
  progress: number;
  gold: boolean;
}

/** What happened to a banner: the session answers a capture with its light and healing. */
export type BannerEvent = "captured" | "lost";

/**
 * The war banners of a stage that has them: fixed spots on an endless jittered grid, the same in
 * every run (the vents' grid, other salts). They start in the usurper's red, and the common crowd
 * near a red one runs faster and hits harder (elites and bosses do not care for it). The hero takes
 * one by standing beside it; a gold banner then quickens the soldiers near it and shelters from the
 * usurper's ultimate. Simulation only (render/BannerView draws them); draws no random numbers.
 */
export class Banners {
  def: BannerDef | null = null;
  /** Banners being captured or ours, by cell; every other banner is red and untouched. */
  private readonly touched = new Map<number, BannerState>();
  /** Every banner that is ours. */
  readonly gold: BannerState[] = [];
  /** Banners captured this run (one taken back and captured again counts twice). */
  captures = 0;
  /** Multiplies how fast banners are captured (殘旗歸位, a secret's boon). */
  captureMul = 1;
  /** Told of every capture and loss; set by the session. */
  onEvent?: (event: BannerEvent, x: number, z: number) => void;
  private nextTick = 0;

  /** Switch to a stage's banners (none: this stage has none), all of them red. */
  use(def: BannerDef | undefined): void {
    this.def = def ?? null;
    this.touched.clear();
    this.gold.length = 0;
    this.captures = 0;
    this.captureMul = 1;
    this.nextTick = 0;
  }

  /** No banner stands anywhere until the function returned is called (通天塔). */
  putAside(): () => void {
    const { def } = this;
    this.def = null;
    return () => void (this.def = def);
  }

  /** Calls `each(x, z, state)` for every banner within `reach` of (x, z); `state` once touched. */
  forEachBanner(
    x: number,
    z: number,
    reach: number,
    each: (bx: number, bz: number, state: BannerState | undefined, key: number) => void,
  ): void {
    const def = this.def;
    if (!def) return;
    const c = def.cell;
    const r2 = reach * reach;
    for (let cx = Math.floor((x - reach) / c); cx <= Math.floor((x + reach) / c); cx++) {
      for (let cz = Math.floor((z - reach) / c); cz <= Math.floor((z + reach) / c); cz++) {
        if (cellHash(cx, cz, 31) >= def.density) continue;
        const bx = (cx + 0.2 + cellHash(cx, cz, 32) * 0.6) * c;
        const bz = (cz + 0.2 + cellHash(cx, cz, 33) * 0.6) * c;
        if (bx * bx + bz * bz < CLEAR_RADIUS * CLEAR_RADIUS) continue;
        if ((bx - x) ** 2 + (bz - z) ** 2 > r2) continue;
        const key = cellKey(cx, cz);
        each(bx, bz, this.touched.get(key), key);
      }
    }
  }

  /** The nearest red banner within `reach` of (x, z), or null. */
  nearestRed(x: number, z: number, reach: number): { x: number; z: number; progress: number } | null {
    let best: { x: number; z: number; progress: number } | null = null;
    let bestD = Infinity;
    this.forEachBanner(x, z, reach, (bx, bz, state) => {
      if (state?.gold) return;
      const d = Math.hypot(bx - x, bz - z);
      if (d >= bestD) return;
      bestD = d;
      best = { x: bx, z: bz, progress: state?.progress ?? 0 };
    });
    return best;
  }

  /** Whether one of our gold banners guards (x, z). */
  guards(x: number, z: number): boolean {
    const def = this.def;
    if (!def) return false;
    const r2 = def.guard * def.guard;
    for (const b of this.gold) if ((b.x - x) ** 2 + (b.z - z) ** 2 <= r2) return true;
    return false;
  }

  /** Fill the capture the hero stands at, drain the others, and rouse the crowd at red banners. */
  update(dt: number, now: number, hx: number, hz: number, swarm: EnemySwarm, cues?: Cues): void {
    const def = this.def;
    if (!def) return;
    const reach2 = def.captureRadius * def.captureRadius;
    const step = dt / def.captureSeconds;
    this.forEachBanner(hx, hz, def.captureRadius, (x, z, state, key) => {
      if (!state) this.touched.set(key, { x, z, progress: 0, gold: false });
    });
    for (const [key, b] of this.touched) {
      if (b.gold) continue;
      if ((b.x - hx) ** 2 + (b.z - hz) ** 2 <= reach2) {
        if (b.progress === 0) cues?.emit("bannerTouch", b.x, b.z, def.captureRadius);
        b.progress += step * this.captureMul;
        if (b.progress < 1) continue;
        b.progress = 1;
        b.gold = true;
        this.gold.push(b);
        this.captures++;
        this.onEvent?.("captured", b.x, b.z);
      } else {
        b.progress -= step * def.drain;
        // Back to an untouched red banner.
        if (b.progress <= 0) this.touched.delete(key);
      }
    }
    if (now < this.nextTick) return;
    this.nextTick = now + ROUSE_TICK;
    this.forEachBanner(hx, hz, ROUSE_REACH, (x, z, state) => {
      if (state?.gold) return;
      swarm.forEachAliveInRadius(x, z, def.aura, (i) => {
        if (swarm.kinds[swarm.kind[i]].raisable) swarm.rouse(i, now + ROUSE_FOR);
      });
    });
  }

  /** The usurper takes back every gold banner within `reach` of (x, z). Returns how many. */
  retake(x: number, z: number, reach: number): number {
    let n = 0;
    for (const [key, b] of this.touched) {
      if (!b.gold || (b.x - x) ** 2 + (b.z - z) ** 2 > reach * reach) continue;
      this.gold.splice(this.gold.indexOf(b), 1);
      this.touched.delete(key);
      this.onEvent?.("lost", b.x, b.z);
      n++;
    }
    return n;
  }
}

/** One number per grid cell (cells stay within ±50 000 in any run). */
function cellKey(cx: number, cz: number): number {
  return (cx + 50_000) * 100_000 + (cz + 50_000);
}
