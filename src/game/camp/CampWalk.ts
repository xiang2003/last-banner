import { CAMP, CLUTTER, NOOKS, SEATS, SPOT_IDS, SPOTS, type SpotId } from "../../content/campGround";
import type { HeroId } from "../../content/heroes";
import type { MoveVector } from "../Input";
import type { CampGrowth } from "./growth";

/** Somebody or something in the way. */
interface Post {
  x: number;
  z: number;
  r: number;
}

/** Someone by the fire. */
export interface Seat {
  hero: HeroId;
  x: number;
  z: number;
}

/** Where somebody was sent. */
interface Goal {
  x: number;
  z: number;
  /** Near enough (m). */
  at: number;
  /** The place, or who by the fire, that was meant. */
  spot: SpotId | null;
  hero: HeroId | null;
  /** The nearest one has been, and how long it has got no nearer (s). */
  best: number;
  since: number;
  /** The side everything is gone round on (0: the one that is nearer), and the last one taken. */
  side: number;
  last: number;
}

/** Setting out. */
const GOING = { spot: null, hero: null, best: Infinity, since: 0, side: 0, last: 1 } as const;

/** Leaving a place takes this much more than coming to it, so that its sign does not flicker. */
const LINGER = 1.2;
/** Whoever is sent somewhere starts to go round what is in the way from this far off (m). */
const FORESEES = 2.4;
/** …and is there when this near (m): to a spot on the ground, to a place's edge, to somebody by the fire. */
const THERE = 0.12;
const BEFORE = 0.35;
const FACING = 1.25;
/** Where one stands to talk with a keeper (m from them). */
const BESIDE = { x: 0.95, z: 0.32 };
/** A tap this near to one of those by the fire (m) means them. */
const MEANT = 1;
/** Sent somewhere and no nearer after so long (s): the other way round is tried, and then it is given up. */
const STUCK = { first: 0.6, again: 1.5 } as const;

/**
 * Walking about in the camp: the hero goes where the keys or the stick say, or straight to a place that was
 * tapped; nobody walks through the fire, the people or the fence. `near` is the place they are at.
 */
export class CampWalk {
  x = 0;
  z = 0;
  /** The way walked now (both 0: standing). */
  readonly way: MoveVector = { x: 0, z: 0 };
  near: SpotId | null = null;
  /** Who of those round the fire is close enough to be heard. */
  hears: HeroId | null = null;
  /** The place a tap meant has been reached. */
  onArrive: ((spot: SpotId) => void) | null = null;
  seats: readonly Seat[] = [];
  /** The places there are today. */
  spots: readonly SpotId[] = SPOT_IDS;
  private posts: readonly Post[] = [];
  private goal: Goal | null = null;
  /** Between the posts of the gate: they have been told. */
  private leaving = false;

  /** Where a tap has sent the hero, until they are there. */
  get aim(): { x: number; z: number } | null {
    return this.goal;
  }

  /** Come in: from the title beside the fire, back from the field through the gate, else where one was. */
  enter(growth: CampGrowth, from: "title" | "field" | "menu"): void {
    this.furnish(growth);
    const { start, back } = CAMP;
    // (Who had just walked out is let in again, not sent out once more.)
    if (from !== "menu" || this.leaving) ({ x: this.x, z: this.z } = from === "title" ? start : back);
    this.leaving = false;
    this.goal = null;
    this.near = this.hears = null;
    this.way.x = this.way.z = 0;
    this.look();
  }

  /** What stands in the camp by now. */
  furnish({ heroes, board, festival, gift }: CampGrowth): void {
    this.seats = heroes.slice(0, SEATS.length).map((hero, k) => ({
      hero,
      x: Math.cos(SEATS[k]) * CAMP.circle,
      z: Math.sin(SEATS[k]) * CAMP.circle,
    }));
    this.spots = SPOT_IDS.filter((id) => (id !== "board" || board) && (id !== "gift" || gift));
    // (What was put up for the festival stays in its place when the gift is gone.)
    const { gift: stand } = SPOTS;
    this.posts = [
      { x: 0, z: 0, r: CAMP.fire },
      ...Object.values(CLUTTER),
      ...this.seats.map(({ x, z }) => ({ x, z, r: CAMP.hero })),
      ...this.spots.map((id) => ({ x: SPOTS[id].x, z: SPOTS[id].z, r: SPOTS[id].body })),
      ...(festival ? [{ x: stand.x, z: stand.z, r: stand.body }, ...NOOKS] : []),
    ].filter(({ r }) => r > 0);
  }

  /** Go to (x, z); a place close by, or somebody by the fire, is what was meant. */
  send(x: number, z: number): void {
    const seat = this.seats.find((s) => Math.hypot(s.x - x, s.z - z) < MEANT);
    if (seat) {
      this.goal = { ...GOING, x: seat.x, z: seat.z, at: FACING, hero: seat.hero };
      return;
    }
    let spot: SpotId | null = null;
    let least: number = CAMP.tap;
    for (const id of this.spots) {
      const d = Math.hypot(SPOTS[id].x - x, SPOTS[id].z - z);
      if (d < least) {
        least = d;
        spot = id;
      }
    }
    if (spot) ({ x, z } = SPOTS[spot]);
    // (The gate is walked through, not up to.)
    const at = spot && spot !== "gate" ? SPOTS[spot].body + CAMP.hero + BEFORE : THERE;
    this.goal = { ...GOING, x, z, at, spot };
  }

  /** Beside whoever keeps the place one is at, on the side of the fire: so that both are seen. */
  beside(): void {
    if (!this.near || SPOTS[this.near].body > BESIDE.x) return;
    const { x, z } = SPOTS[this.near];
    this.goal = {
      ...GOING,
      x: x + (x < 0 ? BESIDE.x : -BESIDE.x),
      z: z + BESIDE.z,
      at: THERE,
    };
  }

  /** `speed` in m/s. */
  update(dt: number, { x: mx, z: mz }: MoveVector, speed: number): void {
    const { way } = this;
    way.x = mx;
    way.z = mz;
    // Whoever takes the stick has changed their mind.
    if (mx !== 0 || mz !== 0) this.goal = null;
    else if (this.goal) this.steer(dt, speed);
    if (way.x !== 0 || way.z !== 0) {
      this.x += way.x * speed * dt;
      this.z += way.z * speed * dt;
      this.keepOut();
    }
    this.look();
    const { out } = CAMP;
    if (this.z > out.z || Math.abs(this.x) > out.wide) this.leaving = false;
    else if (!this.leaving) {
      this.leaving = true;
      this.goal = null;
      this.onArrive?.("gate");
    }
  }

  private steer(dt: number, speed: number): void {
    const { way } = this;
    const goal = this.goal!;
    const dx = goal.x - this.x;
    const dz = goal.z - this.z;
    const d = Math.hypot(dx, dz);
    if (d <= goal.at) {
      this.goal = null;
      if (goal.spot) this.onArrive?.(goal.spot);
      // (Between two of them, it is the one that was meant who talks.)
      if (goal.hero) this.hears = goal.hero;
      return;
    }
    if (d < goal.best - 0.02) {
      goal.best = d;
      goal.since = 0;
    } else if ((goal.since += dt) > (goal.side ? STUCK.again : STUCK.first)) {
      if (!goal.side && !(goal.spot && this.near === goal.spot)) {
        // Caught between two of them: round the other way, once.
        goal.side = -goal.last;
        goal.best = Infinity;
        goal.since = 0;
        return;
      }
      // As near as one can get: near enough for a place, or else that is that.
      this.goal = null;
      if (goal.spot && this.near === goal.spot) this.onArrive?.(goal.spot);
      return;
    }
    way.x = dx / d;
    way.z = dz / d;
    // Round whoever is in the way, on the side one is on already.
    for (const { x, z, r } of this.posts) {
      if (x === goal.x && z === goal.z) continue;
      const ox = x - this.x;
      const oz = z - this.z;
      const ahead = ox * (dx / d) + oz * (dz / d);
      if (ahead < -r || ahead > Math.min(d, FORESEES + r)) continue;
      const aside = ox * (-dz / d) + oz * (dx / d);
      const room = r + CAMP.hero + 0.15;
      if (Math.abs(aside) >= room) continue;
      goal.last = goal.side || (aside > 0 ? -1 : 1);
      const turn = goal.last * (1.4 - Math.max(0, ahead - room) / FORESEES);
      way.x += (-dz / d) * turn;
      way.z += (dx / d) * turn;
    }
    const n = Math.hypot(way.x, way.z);
    // (The last step is no longer than what is left.)
    const pace = Math.min(1, d / (speed * dt));
    way.x *= pace / n;
    way.z *= pace / n;
  }

  /** Out of the fire, the people and the fence. */
  private keepOut(): void {
    for (const { x, z, r } of this.posts) {
      const dx = this.x - x;
      const dz = this.z - z;
      const room = r + CAMP.hero;
      const d = Math.hypot(dx, dz);
      if (d >= room) continue;
      const k = d > 1e-6 ? room / d : 0;
      this.x = k ? x + dx * k : x + room;
      this.z = z + dz * k;
    }
    const { bounds } = CAMP;
    const out = Math.hypot(this.x / bounds.x, this.z / bounds.z);
    if (out <= 1) return;
    this.x /= out;
    this.z /= out;
  }

  /** What is close by now. */
  private look(): void {
    let near: SpotId | null = null;
    let least = 1;
    for (const id of this.spots) {
      const { x, z, reach } = SPOTS[id];
      const share = Math.hypot(this.x - x, this.z - z) / (id === this.near ? reach * LINGER : reach);
      if (share < least) {
        least = share;
        near = id;
      }
    }
    this.near = near;
    let hears: HeroId | null = null;
    least = 1;
    for (const { hero, x, z } of this.seats) {
      const share =
        Math.hypot(this.x - x, this.z - z) / (hero === this.hears ? CAMP.hear * LINGER : CAMP.hear);
      if (share < least) {
        least = share;
        hears = hero;
      }
    }
    // At a place it is its keeper who talks.
    this.hears = near ? null : hears;
  }
}
