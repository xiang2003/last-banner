import { ARMY, SOLDIERS, type SoldierId } from "../../content/army";
import { SAND } from "../../content/sand";
import type { Rng } from "../../util/rng";
import type { Spot } from "./arrays";

const { cols, rows, cell, bench } = SAND;
/** Squares on the table, counted row by row from the far left corner. */
export const SQUARES = cols * rows;
/** The places of those who wait are numbered from here. */
export const BENCH = 100;
export const MIDDLE = Math.floor(SQUARES / 2);
/** The hero, where a soldier's number is asked for. */
export const HERO = 0;

/** A soldier that was bought: on a square of the table, or waiting. */
export interface Piece {
  readonly uid: number;
  readonly type: SoldierId;
  readonly star: number;
  at: number;
}

const MAX_STAR = ARMY.starMul.length;
/** How far from the hero one stands who holds the front, and one who keeps back (squares). */
const FRONT = 2.6;
const BACK = 2;
/** What every one who stands there already takes off a side, and what it costs to stand near each other. */
const GUARD = 1.6;
const CROWD = 0.6;

const isSquare = (at: number) => Number.isInteger(at) && at >= 0 && at < SQUARES;
const isSeat = (at: number) => Number.isInteger(at) && at >= BENCH && at < BENCH + bench;

/** The middle of square `at` on the ground. */
export const spotOf = (at: number): Spot => ({
  x: ((at % cols) - (cols - 1) / 2) * cell,
  z: (Math.floor(at / cols) - (rows - 1) / 2) * cell,
});

/** How many squares lie between two (going diagonally counts as one). */
export const stepsBetween = (a: number, b: number): number =>
  Math.max(Math.abs((a % cols) - (b % cols)), Math.abs(Math.floor(a / cols) - Math.floor(b / cols)));

/** Those who keep out of it: they stand behind the others. */
const keepsBack = (type: SoldierId) => SOLDIERS[type].role !== "melee";

/** What lies on the scales when somebody is bought, sold, moved or made one of three. Bookkeeping only. */
export class Board {
  gold = 0;
  /** The tent's level, from 1. */
  level = 1;
  /** Looks at the market that cost nothing, still to be had. */
  free = 0;
  /** More places than the tent has (the hero's own, 中軍大帳). */
  extra = 0;
  /** The chance that whoever is bought has two stars already (老兵歸隊). */
  veterans = 0;
  readonly pieces: Piece[] = [];
  /** Who is at the market (null: bought), and how many at a time. */
  shop: (SoldierId | null)[] = [];
  private stalls: number = SAND.shop;
  heroAt = MIDDLE;
  /** Where the next formation comes from: whoever is bought takes a place against it. */
  facing: readonly Spot[] = [];
  /** Soldiers made one of three so far, the last one's number, and the star it has. */
  merges = 0;
  merged: Piece | null = null;
  private nextUid = 1;
  private rng: Rng = Math.random;
  private pool: readonly SoldierId[] = [];

  /** A new table: `pool` comes to its market, and whoever is there from the `first` stands beside the hero. */
  reset(
    rng: Rng,
    pool: readonly SoldierId[],
    { stalls = SAND.shop as number, first = null as SoldierId | null, extra = 0 } = {},
  ): void {
    this.rng = rng;
    this.pool = pool;
    this.stalls = stalls;
    this.gold = SAND.purse;
    this.level = 1;
    this.extra = extra;
    this.free = this.veterans = this.merges = 0;
    this.merged = null;
    this.pieces.length = 0;
    this.nextUid = 1;
    this.heroAt = MIDDLE;
    this.facing = [];
    if (first) this.pieces.push({ uid: this.nextUid++, type: first, star: 1, at: this.stand(first)! });
    this.deal();
  }

  /** How many may stand on the table. */
  get places(): number {
    return SAND.places[this.level - 1] + this.extra;
  }

  /** Those who stand on it. */
  get fielded(): Piece[] {
    return this.pieces.filter(({ at }) => isSquare(at));
  }

  get waiting(): Piece[] {
    return this.pieces.filter(({ at }) => isSeat(at));
  }

  get room(): boolean {
    return this.fielded.length < this.places;
  }

  /** What the tent's next level costs (null: there is none). */
  get growth(): number | null {
    return SAND.grows[this.level - 1] ?? null;
  }

  /** What another look at the market costs. */
  get look(): number {
    return this.free > 0 ? 0 : SAND.again;
  }

  /** What is paid for `piece`: as much for each of those it was made of. */
  worthOf({ star }: Piece): number {
    return SAND.worth * ARMY.mergeCount ** (star - 1);
  }

  get(uid: number): Piece | undefined {
    return this.pieces.find((p) => p.uid === uid);
  }

  at(place: number): Piece | undefined {
    return this.pieces.find((p) => p.at === place);
  }

  private count(type: SoldierId, star: number): number {
    return this.pieces.filter((p) => p.type === type && p.star === star).length;
  }

  /** The star the one at place `k` of the market would end up as (0: cannot be had). */
  preview(k: number): number {
    const type = this.shop[k];
    if (!type || this.gold < SAND.price) return 0;
    let star = 1;
    while (star < MAX_STAR && this.count(type, star) >= ARMY.mergeCount - 1) star++;
    return star > 1 || this.room || this.seat() !== null ? star : 0;
  }

  /** Buy the one at place `k` of the market: onto the table while there is room, and then to those who wait. */
  buy(k: number): boolean {
    const type = this.shop[k];
    if (!type || this.preview(k) === 0) return false;
    this.gold -= SAND.price;
    this.shop[k] = null;
    const star = this.veterans > 0 && this.rng() < this.veterans ? 2 : 1;
    const at = this.room ? this.stand(type) : this.seat();
    // (With nowhere to go it is there only to be made one of three.)
    this.pieces.push({ uid: this.nextUid++, type, star, at: at ?? -1 });
    this.merge();
    // (A veteran who found nobody like him, and no seat either.)
    for (const p of this.pieces) if (p.at === -1) p.at = this.seat() ?? p.at;
    const lost = this.pieces.findIndex((p) => p.at === -1);
    if (lost >= 0) this.gold += this.worthOf(this.pieces.splice(lost, 1)[0]);
    return true;
  }

  /** Three alike are one of the next star, where the foremost of them stood. */
  private merge(): void {
    for (let star = 1; star < MAX_STAR; star++) {
      for (const type of new Set(this.pieces.map((p) => p.type))) {
        const alike = this.pieces.filter((p) => p.type === type && p.star === star);
        if (alike.length < ARMY.mergeCount) continue;
        // (Whoever stands on the table before whoever waits, and those before whoever has just come.)
        const rank = ({ at }: Piece) => (at < 0 ? 2 : isSquare(at) ? 0 : 1);
        const gone = alike.toSorted((a, b) => rank(a) - rank(b) || a.uid - b.uid).slice(0, ARMY.mergeCount);
        for (const p of gone) this.pieces.splice(this.pieces.indexOf(p), 1);
        const [{ at }] = gone;
        this.merged = { uid: this.nextUid++, type, star: star + 1, at };
        this.pieces.push(this.merged);
        this.merges++;
      }
    }
  }

  sell(uid: number): boolean {
    const k = this.pieces.findIndex((p) => p.uid === uid);
    if (k < 0) return false;
    this.gold += this.worthOf(this.pieces[k]);
    this.pieces.splice(k, 1);
    return true;
  }

  /** Put soldier `uid` (or the hero) at `to`; whoever is there already changes places with them. */
  move(uid: number, to: number): boolean {
    if (uid === HERO) {
      if (!isSquare(to) || to === this.heroAt) return false;
      const other = this.at(to);
      if (other) other.at = this.heroAt;
      this.heroAt = to;
      return true;
    }
    const piece = this.get(uid);
    if (!piece || piece.at === to || !(isSquare(to) || isSeat(to))) return false;
    const from = piece.at;
    if (to === this.heroAt) {
      // (The hero never waits.)
      if (!isSquare(from)) return false;
      this.heroAt = from;
      piece.at = to;
      return true;
    }
    const other = this.at(to);
    if (!other && isSquare(to) && !isSquare(from) && !this.room) return false;
    if (other) other.at = from;
    piece.at = to;
    return true;
  }

  /** Other faces at the market. */
  again(): boolean {
    if (this.gold < this.look) return false;
    this.gold -= this.look;
    if (this.free > 0) this.free--;
    this.deal();
    return true;
  }

  /** A bigger tent: one more on the table, and a better weapon in the hero's hands. */
  grow(): boolean {
    const { growth } = this;
    if (growth === null || this.gold < growth) return false;
    this.gold -= growth;
    this.level++;
    return true;
  }

  /** Who comes to the market now: those one has already come more often, and nobody who has all the stars. */
  deal(): void {
    const own = new Set(this.pieces.map((p) => p.type));
    const done = new Set(this.pieces.filter((p) => p.star === MAX_STAR).map((p) => p.type));
    const open = this.pool.filter((id) => !done.has(id));
    const weights = open.map((id) => (own.has(id) ? SAND.known : 1));
    const all = weights.reduce((sum, w) => sum + w, 0);
    this.shop = Array.from({ length: this.stalls }, () => {
      let roll = this.rng() * all;
      for (let k = 0; k < open.length; k++) if ((roll -= weights[k]) < 0) return open[k];
      return open.at(-1) ?? null;
    });
  }

  /** The first free seat among those who wait. */
  private seat(): number | null {
    for (let at = BENCH; at < BENCH + bench; at++) if (!this.at(at)) return at;
    return null;
  }

  /** A free square for one of `type`: before the hero against those who come, or behind the others. */
  private stand(type: SoldierId): number | null {
    return this.pick(keepsBack(type), this.fielded);
  }

  /** The best free square beside `others`: in the front against the least guarded of those who come, or at the back. */
  private pick(back: boolean, others: readonly Piece[]): number | null {
    const hero = spotOf(this.heroAt);
    const taken = new Set([this.heroAt, ...others.map((p) => p.at)]);
    const facing = this.facing.length > 0 ? this.facing : [{ x: 0, z: -1 }];
    // How much of each threat nobody stands against yet.
    const open = facing.map(({ x, z }) => {
      const weight = Math.hypot(x, z) || 1;
      const way = { x: x / weight, z: z / weight };
      let guards = 0;
      for (const { at, type } of others) {
        if (keepsBack(type)) continue;
        const spot = spotOf(at);
        const [dx, dz] = [spot.x - hero.x, spot.z - hero.z];
        const far = Math.hypot(dx, dz) || 1;
        if ((dx * way.x + dz * way.z) / far > 0.75) guards++;
      }
      return { ...way, left: weight / (1 + guards * GUARD), weight };
    });
    const worst = open.reduce((a, b) => (b.left > a.left ? b : a));
    /** All of them together: whoever keeps back has this behind the hero. */
    const sum = open.reduce((s, w) => ({ x: s.x + w.x * w.weight, z: s.z + w.z * w.weight }), { x: 0, z: 0 });
    const total = Math.hypot(sum.x, sum.z) || 1;
    let best: number | null = null;
    let least = Infinity;
    for (let at = 0; at < SQUARES; at++) {
      if (taken.has(at)) continue;
      const { x, z } = spotOf(at);
      const [dx, dz] = [x - hero.x, z - hero.z];
      let near = 0;
      for (const p of others) {
        const spot = spotOf(p.at);
        near += Math.max(0, 2.4 - Math.hypot(spot.x - x, spot.z - z) / cell);
      }
      const away = back
        ? // (A little to the side nobody comes from.)
          Math.abs(Math.hypot(dx, dz) - BACK * cell) + ((dx * sum.x + dz * sum.z) / total) * 0.35
        : Math.hypot(dx - worst.x * cell * FRONT, dz - worst.z * cell * FRONT);
      const cost = away + near * CROWD;
      if (cost < least - 1e-9) {
        least = cost;
        best = at;
      }
    }
    return best;
  }

  /** 擺陣: whoever is on the table against the formation that comes; the strongest of those who wait fill it up. */
  arrange(): boolean {
    const was = this.pieces.map((p) => p.at).join();
    const waiting = this.waiting.toSorted((a, b) => b.star - a.star || a.uid - b.uid);
    const on = [...this.fielded, ...waiting].slice(0, this.places);
    const seats = waiting.filter((p) => !on.includes(p));
    this.heroAt = MIDDLE;
    const placed: Piece[] = [];
    // (Whoever holds the front first: the toughest against the most of them.)
    const front = on
      .filter((p) => !keepsBack(p.type))
      .toSorted((a, b) => toughness(b) - toughness(a) || a.uid - b.uid);
    for (const p of [...front, ...on.filter((q) => keepsBack(q.type))]) {
      p.at = this.pick(keepsBack(p.type), placed)!;
      placed.push(p);
    }
    seats.forEach((p, k) => (p.at = BENCH + k));
    return this.pieces.map((p) => p.at).join() !== was;
  }
}

const toughness = ({ type, star }: Piece) => {
  const { maxHp, damageTaken = 1 }: { maxHp: number; damageTaken?: number } = SOLDIERS[type];
  return (maxHp / damageTaken) * ARMY.starMul[star - 1];
};
