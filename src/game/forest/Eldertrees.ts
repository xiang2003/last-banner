import type { Cues } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";
import { cellHash } from "../Eruptions";
import type { Hazards } from "../Hazards";

/**
 * Great old trees: fixed spots on the ground (a jittered grid, the same every run). Whoever walks once
 * round one wakes it: its roots strike the common crowd for a while and soldiers heal under its crown.
 */
export interface EldertreeDef {
  /** Grid cell size in metres; each cell holds a tree with probability `density`. */
  cell: number;
  density: number;
  /** Radius (m) of the trunk: nobody walks through it. */
  trunk: number;
  /** Walking round it within this of its middle fills its ring… */
  reach: number;
  /** …and away from it the ring empties at this many turns a second. */
  drain: number;
  /** Awake for `seconds`: every `every` s its roots strike the common crowd within `roots`. */
  seconds: number;
  roots: number;
  every: number;
  /** What a strike does, in healths of a common enemy of that minute. */
  strike: number;
  /** Soldiers within `crown` heal this share of their max HP a second. */
  crown: number;
  heal: number;
  /** Then it sleeps this long. */
  sleeps: number;
  /** Woken against the hero (`rouse`): every so often its roots are announced under them, and strike. */
  foe: { every: number; warn: number; radius: number; damage: number };
  /** Share of the trees that are golden in a run (they hold a chest), and at most how many pay out. */
  golden: number;
  chests: number;
}

/** No tree this close to where the hero starts. */
const CLEAR_RADIUS = 7;
/** The crowd farther from the hero than this may walk through a trunk (nobody sees it). */
const SOLID_REACH = 15;
const TAU = Math.PI * 2;
/** The roots of a tree that is against the hero. */
const FOE_COLOR = 0x9a5cff;

/** Whoever can heal under a crown (a soldier). */
export interface Sheltered {
  readonly alive: boolean;
  readonly maxHp: number;
  readonly position: { readonly x: number; readonly z: number };
  hp: number;
}

/** One tree the run has touched. Times are the trees' own (`Eldertrees.t`). */
export interface Eldertree {
  readonly x: number;
  readonly z: number;
  readonly golden: boolean;
  /** Turns walked round it, signed by direction (-1..1): full at either end. */
  turn: number;
  /** Where the hero stood seen from it, when last near (radians): the head of the ring. */
  angle: number;
  near: boolean;
  /** Awake until then, and asleep until then. */
  awakeUntil: number;
  asleepUntil: number;
  /** It is awake against the hero. */
  foe: boolean;
  nextStrike: number;
}

/** The way from angle `a` to angle `b`, the short way round (-π..π). */
export function turned(a: number, b: number): number {
  const d = (b - a) % TAU;
  if (d > Math.PI) return d - TAU;
  return d < -Math.PI ? d + TAU : d;
}

/** 古樹: the great old trees of 千年古森. Simulation only; draws no random numbers. */
export class Eldertrees {
  def: EldertreeDef | null = null;
  /** Their own clock (s): it stands still while the field is put aside. */
  t = 0;
  /** Trees being walked round, awake or asleep, by cell; all others only stand there. */
  readonly touched = new Map<number, Eldertree>();
  /** Trees the hero woke this run. */
  woken = 0;
  /** Told of every tree the hero wakes; `golden`: it holds a chest. Set by the session. */
  onWake?: (x: number, z: number, golden: boolean) => void;
  /** Told when the hero steps up to one for the first time in a run. Set by the session. */
  onMeet?: () => void;
  private met = false;
  /** Which trees are golden in this run. */
  private seed = 0;
  private paid = 0;
  /** Who stands in a trunk or over the roots, collected before they are moved or struck. */
  private readonly inside: number[] = [];

  use(def: EldertreeDef | undefined, seed = 0): void {
    this.def = def ?? null;
    this.t = 0;
    this.touched.clear();
    this.woken = 0;
    this.paid = 0;
    this.met = false;
    this.seed = seed % 9973;
  }

  /** No tree stands anywhere until the function returned is called (通天塔, a rift). */
  putAside(): () => void {
    const { def } = this;
    this.def = null;
    return () => void (this.def = def);
  }

  /** Calls `each` for every tree within `reach` of (x, z); `state` once touched. */
  forEachTree(
    x: number,
    z: number,
    reach: number,
    each: (tx: number, tz: number, state: Eldertree | undefined, key: number, golden: boolean) => void,
  ): void {
    const def = this.def;
    if (!def) return;
    const c = def.cell;
    for (let cx = Math.floor((x - reach) / c); cx <= Math.floor((x + reach) / c); cx++) {
      for (let cz = Math.floor((z - reach) / c); cz <= Math.floor((z + reach) / c); cz++) {
        if (cellHash(cx, cz, 41) >= def.density) continue;
        const tx = (cx + 0.2 + cellHash(cx, cz, 42) * 0.6) * c;
        const tz = (cz + 0.2 + cellHash(cx, cz, 43) * 0.6) * c;
        if (tx * tx + tz * tz < CLEAR_RADIUS * CLEAR_RADIUS) continue;
        if ((tx - x) ** 2 + (tz - z) ** 2 > reach * reach) continue;
        const key = (cx + 50_000) * 100_000 + (cz + 50_000);
        each(tx, tz, this.touched.get(key), key, cellHash(cx, cz, 44 + this.seed) < def.golden);
      }
    }
  }

  /** Whether one stands within `reach` of (x, z). */
  anyWithin(x: number, z: number, reach: number): boolean {
    let any = false;
    this.forEachTree(x, z, reach, () => (any = true));
    return any;
  }

  isAwake(t: Eldertree): boolean {
    return t.awakeUntil > this.t;
  }

  /** The nearest tree within `reach` of (x, z) that the hero could wake now, or null. */
  nearestAsleep(x: number, z: number, reach: number): { x: number; z: number; turn: number } | null {
    let best: { x: number; z: number; turn: number } | null = null;
    let bestD = Infinity;
    this.forEachTree(x, z, reach, (tx, tz, state) => {
      if (state && !state.foe && state.asleepUntil > this.t) return;
      const d = Math.hypot(tx - x, tz - z);
      if (d >= bestD) return;
      bestD = d;
      best = { x: tx, z: tz, turn: state?.turn ?? 0 };
    });
    return best;
  }

  /** Whether (x, z) is under the crown of a tree that is awake for the hero. */
  shelters(x: number, z: number): boolean {
    const { def } = this;
    if (!def) return false;
    for (const t of this.touched.values())
      if (this.isAwake(t) && !t.foe && (t.x - x) ** 2 + (t.z - z) ** 2 <= def.crown ** 2) return true;
    return false;
  }

  /**
   * The master of the forest wakes the trees within `reach` of (x, z), `most` of them, against the hero:
   * for `seconds` their roots reach for them, announced on the ground. Walking round one wins it back.
   * Trees awake for the hero stay theirs. Returns where those he woke stand.
   */
  rouse(x: number, z: number, reach: number, most = 3, seconds?: number): { x: number; z: number }[] {
    const { def } = this;
    if (!def) return [];
    const near: { x: number; z: number; key: number; golden: boolean; d: number }[] = [];
    this.forEachTree(x, z, reach, (tx, tz, state, key, golden) => {
      if (state && this.isAwake(state)) return;
      near.push({ x: tx, z: tz, key, golden, d: Math.hypot(tx - x, tz - z) });
    });
    const woken = near.toSorted((a, b) => a.d - b.d).slice(0, most);
    for (const at of woken) {
      const t = this.touch(at.key, at.x, at.z, at.golden, 0);
      t.near = false;
      t.turn = 0;
      t.foe = true;
      t.awakeUntil = this.t + (seconds ?? def.seconds);
      t.asleepUntil = t.awakeUntil;
      t.nextStrike = this.t + 0.6;
    }
    return woken;
  }

  /** Soldiers under the crown of a tree that is awake heal slowly. */
  mend(dt: number, soldiers: readonly Sheltered[]): void {
    const { def } = this;
    if (!def) return;
    for (const t of this.touched.values()) {
      if (!this.isAwake(t) || t.foe) continue;
      for (const s of soldiers) {
        const { x, z } = s.position;
        if (s.alive && (t.x - x) ** 2 + (t.z - z) ** 2 <= def.crown ** 2)
          s.hp = Math.min(s.maxHp, s.hp + s.maxHp * def.heal * dt);
      }
    }
  }

  /** Nobody walks through a trunk: moves `at`, a body of `radius`, out of the one it is in. */
  keepOut(at: { x: number; z: number }, radius: number): void {
    const { def } = this;
    if (!def) return;
    const r = def.trunk + radius;
    this.forEachTree(at.x, at.z, r, (x, z) => {
      const dx = at.x - x;
      const dz = at.z - z;
      const d = Math.hypot(dx, dz);
      // (Right in the middle of it: out to the south, where it is seen.)
      at.x = d > 1e-4 ? x + (dx / d) * r : x;
      at.z = d > 1e-4 ? z + (dz / d) * r : z + r;
    });
  }

  /** Count the hero's way round the trees near them, and let the ones awake strike. */
  update(
    dt: number,
    now: number,
    hx: number,
    hz: number,
    hp: number,
    swarm: EnemySwarm,
    hazards?: Hazards,
    cues?: Cues,
  ): void {
    const { def } = this;
    if (!def) return;
    this.t += dt;
    this.forEachTree(hx, hz, def.reach, (x, z, state, key, golden) => {
      if (!state) this.touch(key, x, z, golden, Math.atan2(hz - z, hx - x)).near = true;
    });
    if (!this.met && this.touched.size > 0) {
      this.met = true;
      this.onMeet?.();
    }
    this.forEachTree(hx, hz, SOLID_REACH, (x, z) => this.block(x, z, swarm));
    for (const [key, t] of this.touched) {
      const awake = this.isAwake(t);
      if (awake && !t.foe) {
        this.strike(t, hp, swarm, cues);
        continue;
      }
      if (awake) this.strikeHero(t, now, hx, hz, hazards);
      else t.foe = false;
      if (!awake && t.asleepUntil > this.t) continue;
      const left = this.walk(t, dt, hx, hz, cues);
      if (!left && !awake) this.touched.delete(key);
    }
  }

  private touch(key: number, x: number, z: number, golden: boolean, angle: number): Eldertree {
    let t = this.touched.get(key);
    if (!t) {
      t = {
        x,
        z,
        golden,
        turn: 0,
        angle,
        near: false,
        awakeUntil: -Infinity,
        asleepUntil: -Infinity,
        foe: false,
        nextStrike: Infinity,
      };
      this.touched.set(key, t);
    }
    return t;
  }

  /** The common crowd squeezes past the trunk at (x, z), on the side they are on. */
  private block(x: number, z: number, swarm: EnemySwarm): void {
    const { trunk } = this.def!;
    const { inside } = this;
    inside.length = 0;
    swarm.forEachAliveInRadius(x, z, trunk, (i) => {
      if (swarm.common(i)) inside.push(i);
    });
    for (const i of inside) {
      const dx = swarm.x[i] - x;
      const dz = swarm.z[i] - z;
      const d = Math.hypot(dx, dz) || 1;
      if (d >= trunk) continue;
      // Out to the bark, and a little round it: whoever comes straight at it does not get stuck.
      const side = i % 2 === 0 ? 0.06 : -0.06;
      swarm.x[i] = x + ((dx - dz * side) / d) * trunk;
      swarm.z[i] = z + ((dz + dx * side) / d) * trunk;
    }
  }

  /** The hero's step round `t`; false once nothing of the walk is left. */
  private walk(t: Eldertree, dt: number, hx: number, hz: number, cues?: Cues): boolean {
    const def = this.def!;
    if (Math.hypot(hx - t.x, hz - t.z) > def.reach) {
      t.near = false;
      const left = Math.max(0, Math.abs(t.turn) - def.drain * dt);
      t.turn = Math.sign(t.turn) * left;
      return left > 0;
    }
    const angle = Math.atan2(hz - t.z, hx - t.x);
    // Back after a while away: the way there does not count.
    if (t.near) t.turn += turned(t.angle, angle) / TAU;
    t.angle = angle;
    t.near = true;
    if (Math.abs(t.turn) >= 1) this.wake(t, cues);
    return true;
  }

  private wake(t: Eldertree, cues?: Cues): void {
    const def = this.def!;
    t.turn = 0;
    t.near = false;
    t.foe = false;
    t.awakeUntil = this.t + def.seconds;
    t.asleepUntil = t.awakeUntil + def.sleeps;
    t.nextStrike = this.t + 0.35;
    this.woken++;
    const pays = t.golden && this.paid < def.chests;
    if (pays) this.paid++;
    cues?.emit("treeWake", t.x, t.z, def.roots, pays ? 1 : 0);
    this.onWake?.(t.x, t.z, pays);
  }

  private strike(t: Eldertree, hp: number, swarm: EnemySwarm, cues?: Cues): void {
    const def = this.def!;
    if (this.t < t.nextStrike) return;
    t.nextStrike = this.t + def.every;
    const struck = this.inside;
    struck.length = 0;
    swarm.forEachAliveInRadius(t.x, t.z, def.roots, (i) => {
      if (swarm.common(i)) struck.push(i);
    });
    if (struck.length > 0) cues?.emit("treeRoots", t.x, t.z, def.roots, struck.length);
    for (const i of struck) swarm.damage(i, hp * def.strike, t.x, t.z);
  }

  /** The roots of a tree that is against the hero reach for them, if they are near enough. */
  private strikeHero(t: Eldertree, now: number, hx: number, hz: number, hazards?: Hazards): void {
    const def = this.def!;
    if (this.t < t.nextStrike || !hazards) return;
    t.nextStrike = this.t + def.foe.every;
    if (Math.hypot(hx - t.x, hz - t.z) > def.roots) return;
    const { warn, damage, radius } = def.foe;
    hazards.strike(now, warn, damage, {
      shape: "circle",
      x: hx,
      z: hz,
      radius,
      color: FOE_COLOR,
      look: "bone",
    });
  }
}
