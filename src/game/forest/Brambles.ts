import type { CueName, Cues } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";
import { cellHash } from "../Eruptions";
import type { Eldertrees } from "./Eldertrees";

/**
 * Strips of bramble: low thorny bushes in a row, on fixed spots (a jittered grid, the same every run),
 * that slow whoever walks through them. A blow of the hero's cuts the bushes it reaches for a while.
 */
export interface BrambleDef {
  /** Grid cell size in metres; each cell holds a strip with probability `density`. */
  cell: number;
  density: number;
  /** Bushes in a strip, picked per cell in this range, `gap` metres apart. */
  bushes: readonly [number, number];
  gap: number;
  /** How far (m) a bush reaches. */
  radius: number;
  /** Speed multiplier of the hero in one, and how long (s) the crowd stays slowed by one. */
  slow: number;
  crowd: number;
  /** Seconds until a bush that was cut has grown back. */
  regrow: number;
}

/** None this close to where the hero starts. */
const CLEAR_RADIUS = 6;
/** The crowd farther from the hero than this walks through unslowed (nobody sees it). */
const REACH = 16;
/** The crowd in them is looked for this often. */
const TICK = 0.25;
/** At most this many bushes in one strip (their share of a key). */
const MOST = 16;

/** A blow at one enemy clears this much (m) round them; one over an area at most this much. */
const POINT = 0.9;
const WIDEST = 6;
/** What the weapons announce that strikes nothing yet, or never does. */
const NO_BLOW: ReadonlySet<CueName> = new Set<CueName>([
  "axeThrow",
  "crit",
  "deadlyCrit",
  "frenzyStack",
  "meteorFall",
  "starMark",
  "holyMark",
  "hammerFall",
  "singularity",
  "diceSix",
  "gamble",
  "echo",
  "sanctuary",
]);
/** What goes out from (x, z) along its heading, as far as its size. */
const THRUSTS: ReadonlySet<CueName> = new Set<CueName>([
  "lanceThrust",
  "dragonThrust",
  "flurryThrust",
  "crossThrust",
  "arcaneBeam",
  "flamethrower",
  "vacuumBlade",
]);

/** The way round a great old tree stays free of them, this far (m) from its middle. */
const ROUND = 3.7;

/** 荊棘 of 千年古森. Simulation only; draws no random numbers. */
export class Brambles {
  def: BrambleDef | null = null;
  /** Counts up with every cut and every bush grown back: the view redraws when it changed. */
  version = 0;
  /** Who is told of a cut (set by the session). */
  cues: Cues | undefined;
  /** Its own clock (s): it stands still while the field is put aside. */
  private t = 0;
  private nextTick = 0;
  /** Bushes that are cut, by key: when each has grown back. */
  private readonly gone = new Map<number, number>();

  /** `trees`: the great old trees they grow between. */
  constructor(private readonly trees?: Eldertrees) {}

  use(def: BrambleDef | undefined): void {
    this.def = def ?? null;
    this.gone.clear();
    this.t = 0;
    this.nextTick = 0;
    this.version++;
  }

  /** None anywhere until the function returned is called (通天塔, a rift). */
  putAside(): () => void {
    const { def } = this;
    this.def = null;
    return () => void (this.def = def);
  }

  /** Calls `each` for every bush within `reach` of (x, z), cut ones too. */
  forEachBush(
    x: number,
    z: number,
    reach: number,
    each: (bx: number, bz: number, key: number, cut: boolean) => void,
  ): void {
    const { def } = this;
    if (!def) return;
    const c = def.cell;
    // A strip reaches out of its cell by up to half its length.
    const far = reach + (def.bushes[1] * def.gap) / 2;
    for (let cx = Math.floor((x - far) / c); cx <= Math.floor((x + far) / c); cx++) {
      for (let cz = Math.floor((z - far) / c); cz <= Math.floor((z + far) / c); cz++) {
        if (cellHash(cx, cz, 51) >= def.density) continue;
        const mx = (cx + 0.2 + cellHash(cx, cz, 52) * 0.6) * c;
        const mz = (cz + 0.2 + cellHash(cx, cz, 53) * 0.6) * c;
        const turn = cellHash(cx, cz, 54) * Math.PI;
        const [few, many] = def.bushes;
        const n = few + Math.floor(cellHash(cx, cz, 55) * (many - few + 1));
        const strip = ((cx + 50_000) * 100_000 + (cz + 50_000)) * MOST;
        for (let k = 0; k < n; k++) {
          // The row bends a little: a hedge, not a fence.
          const along = (k - (n - 1) / 2) * def.gap;
          const aside = Math.sin(along * 0.9 + turn * 7) * 0.5;
          const bx = mx + Math.cos(turn) * along - Math.sin(turn) * aside;
          const bz = mz + Math.sin(turn) * along + Math.cos(turn) * aside;
          if (bx * bx + bz * bz < CLEAR_RADIUS * CLEAR_RADIUS) continue;
          if ((bx - x) ** 2 + (bz - z) ** 2 > reach * reach || this.trees?.anyWithin(bx, bz, ROUND)) continue;
          each(bx, bz, strip + k, this.gone.has(strip + k));
        }
      }
    }
  }

  /** What is left of the speed of somebody at (x, z). */
  slowAt(x: number, z: number): number {
    const { def } = this;
    if (!def) return 1;
    let slow = 1;
    this.forEachBush(x, z, def.radius, (_x, _z, _key, cut) => {
      if (!cut) ({ slow } = def);
    });
    return slow;
  }

  /** A blow that reaches `radius` round (x, z) cuts the bushes there. Returns how many. */
  cut(x: number, z: number, radius: number): number {
    const { def } = this;
    if (!def) return 0;
    let n = 0;
    this.forEachBush(x, z, radius + def.radius * 0.5, (_x, _z, key, cut) => {
      this.gone.set(key, this.t + def.regrow);
      if (!cut) n++;
    });
    if (n > 0) {
      this.version++;
      this.cues?.emit("brambleCut", x, z, radius, n);
    }
    return n;
  }

  /** What the hero's weapons announce: their blows cut whatever they reach. */
  heard(name: CueName, x = 0, z = 0, size = 0, value = 0): void {
    if (!this.def || NO_BLOW.has(name)) return;
    if (!THRUSTS.has(name)) this.cut(x, z, Math.min(size || POINT, WIDEST));
    else
      for (let far = POINT; far < size; far += POINT * 2)
        this.cut(x + Math.cos(value) * far, z + Math.sin(value) * far, POINT);
  }

  update(dt: number, now: number, hx: number, hz: number, swarm: EnemySwarm): void {
    const { def } = this;
    if (!def) return;
    this.t += dt;
    if (this.t < this.nextTick) return;
    this.nextTick = this.t + TICK;
    for (const [key, back] of this.gone) {
      if (back > this.t) continue;
      this.gone.delete(key);
      this.version++;
    }
    this.forEachBush(hx, hz, REACH, (x, z, _key, cut) => {
      if (cut) return;
      swarm.forEachAliveInRadius(x, z, def.radius, (i) => {
        if (swarm.common(i)) swarm.chill(i, now + def.crowd);
      });
    });
  }
}
