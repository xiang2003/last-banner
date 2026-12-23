import { CHESS } from "../../content/rifts";
import { shuffled } from "../../util/rng";
import type { Heading } from "../EnemySwarm";
import type { RiftContext, Spot, World } from "./world";

type Rank = "pawn" | "rook" | "bishop" | "knight" | "king";
type Steps = readonly (readonly [number, number])[];

const STRAIGHT: Steps = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const SLANTING: Steps = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const LEAPS: Steps = [
  [1, 2],
  [2, 1],
  [-1, 2],
  [-2, 1],
  [1, -2],
  [2, -1],
  [-1, -2],
  [-2, -1],
];
/** How each rank moves (columns, rows), and how often over in one go. */
const WAYS: Readonly<Record<Rank, { steps: Steps; far: number }>> = {
  pawn: { steps: STRAIGHT, far: 1 },
  rook: { steps: STRAIGHT, far: 4 },
  bishop: { steps: SLANTING, far: 4 },
  knight: { steps: LEAPS, far: 1 },
  king: { steps: [...STRAIGHT, ...SLANTING], far: 1 },
};
/** Whoever goes on foot, in the order of the hour's crowd. */
const ON_FOOT: readonly Rank[] = ["pawn", "rook", "bishop"];

const SIDE = CHESS.side;
export const CHESS_HALF = (SIDE * CHESS.cell) / 2;

export interface Piece {
  uid: number;
  rank: Rank;
  /** The square it stands on (column + 8 × row), and the one it is about to go to (-1: it stays). */
  on: number;
  to: number;
}

/**
 * 棋盤王國: the enemies are pieces and move by the rules of chess, all on the same beat, to squares
 * that light up beforehand. Whoever steps on a piece takes it; whoever stands where one lands is taken.
 */
export class Chess implements World {
  /** The middle of the board. */
  x = 0;
  z = 0;
  readonly pieces: Piece[] = [];
  /** The hero, taken: on the way back to the rim. */
  thrown: { from: Spot; to: Spot; at: number } | null = null;
  /** Shared clock: the squares lit up; the pieces lift off; they land. */
  private litAt = 0;
  private hopAt = Infinity;
  private landAt = Infinity;
  /** Seconds in there: the next beat; the next king. */
  private beatAt: number = CHESS.first;
  private kingAt: number = CHESS.king.first;
  private flying = false;
  /** How many stand beside the board, left and right. */
  private readonly aside = [0, 0];
  private c!: RiftContext;

  start(c: RiftContext): void {
    this.c = c;
    this.x = c.hx;
    this.z = c.hz;
    for (let k = 0; k < CHESS.pieces; k++) this.enter(c, 2, false);
  }

  update(c: RiftContext): void {
    const { hero, now, t, swarm } = c;
    if (this.thrown) this.fly(now);
    // Nobody steps off the board.
    const edge = CHESS_HALF - 0.4;
    const { position } = hero;
    c.hx = position.x = Math.min(this.x + edge, Math.max(this.x - edge, position.x));
    c.hz = position.z = Math.min(this.z + edge, Math.max(this.z - edge, position.z));
    for (let k = this.pieces.length - 1; k >= 0; k--)
      if (swarm.indexOf(this.pieces[k].uid) < 0) this.pieces.splice(k, 1);
    if (now >= this.landAt) this.land(c);
    else if (now >= this.hopAt) this.hop(c);
    else if (t >= this.beatAt) this.light(c);
    if (!this.thrown && t >= 0) this.take(c);
  }

  /** How near the pieces are to landing (0: the squares have just lit up). */
  due(now: number): number {
    return Math.min(1, Math.max(0, (now - this.litAt) / CHESS.warn));
  }

  /** How high the hero is thrown (m). */
  height(now: number): number {
    return this.thrown
      ? CHESS.high * Math.sin(Math.PI * Math.min(1, (now - this.thrown.at) / CHESS.fling))
      : 0;
  }

  square(x: number, z: number): number {
    const place = (d: number) => Math.min(SIDE - 1, Math.max(0, Math.floor((d + CHESS_HALF) / CHESS.cell)));
    return place(x - this.x) + SIDE * place(z - this.z);
  }

  middle(square: number): Spot {
    return {
      x: this.x - CHESS_HALF + ((square % SIDE) + 0.5) * CHESS.cell,
      z: this.z - CHESS_HALF + (Math.floor(square / SIDE) + 0.5) * CHESS.cell,
    };
  }

  /** Half of them choose a square, and it lights up. */
  private light(c: RiftContext): void {
    const here = this.square(c.hx, c.hz);
    const held = new Set(this.pieces.map((p) => p.on));
    let moves: number = CHESS.moves;
    for (const piece of shuffled(this.pieces, c.rng)) {
      const king = piece.rank === "king";
      if (!king && moves-- <= 0) continue;
      piece.to = this.choose(piece, here, held);
      if (piece.to >= 0) held.add(piece.to);
    }
    this.litAt = c.now;
    this.landAt = c.now + CHESS.warn;
    this.hopAt = this.landAt - CHESS.hop;
    this.beatAt = c.t + CHESS.beat;
  }

  /** Onto the hero if it can; else nearer, or, for the king, away. */
  private choose({ rank, on }: Piece, here: number, held: ReadonlySet<number>): number {
    const { rng } = this.c;
    const { steps, far } = WAYS[rank];
    const king = rank === "king";
    let best = -1;
    let least = Infinity;
    for (const [dc, dr] of steps)
      for (let k = 1; k <= far; k++) {
        const col = (on % SIDE) + dc * k;
        const row = Math.floor(on / SIDE) + dr * k;
        const to = col + SIDE * row;
        if (col < 0 || row < 0 || col >= SIDE || row >= SIDE || held.has(to)) break;
        const d = Math.hypot(col - (here % SIDE), row - Math.floor(here / SIDE));
        const cost = (king ? -d : d) + CHESS.whim * rng();
        if (cost >= least || (king && to === here)) continue;
        least = to === here ? -1 : cost;
        best = to;
      }
    return best;
  }

  private hop({ swarm }: RiftContext): void {
    this.hopAt = Infinity;
    this.flying = true;
    for (const { uid, to } of this.pieces) {
      if (to < 0) continue;
      const { x, z } = this.middle(to);
      swarm.toss(swarm.indexOf(uid), x, z, CHESS.hop, 0);
    }
  }

  private land(c: RiftContext): void {
    const { hx, hz, cues, t } = c;
    const here = this.square(hx, hz);
    this.landAt = Infinity;
    this.flying = false;
    let hit = false;
    for (const piece of this.pieces) {
      if (piece.to < 0) continue;
      piece.on = piece.to;
      piece.to = -1;
      if (piece.on === here && piece.rank !== "king") hit = true;
    }
    cues?.emit("riftHop", hx, hz);
    if (hit && !this.thrown) this.throwBack(c, here);
    while (this.pieces.length < CHESS.pieces && this.enter(c, 3, true));
    if (t >= this.kingAt) this.crown(c);
  }

  /** The hero is taken: back to a square at the rim, some way off. */
  private throwBack(c: RiftContext, here: number): void {
    const { hx, hz, now, cues } = c;
    const to = this.free(here, CHESS.back, true) ?? here;
    this.thrown = { from: { x: hx, z: hz }, to: this.middle(to), at: now };
    cues?.emit("riftCaught", hx, hz);
  }

  private fly(now: number): void {
    const { from, to, at } = this.thrown!;
    const k = Math.min(1, (now - at) / CHESS.fling);
    const { position } = this.c.hero;
    position.x = from.x + (to.x - from.x) * k;
    position.z = from.z + (to.z - from.z) * k;
    if (k >= 1) this.thrown = null;
  }

  /** Whoever stands on the hero's square is taken off the board, and set down beside it with the others. */
  private take(c: RiftContext): void {
    const { swarm, hx, hz, cues, score } = c;
    const here = this.square(hx, hz);
    const k = this.pieces.findIndex((p) => p.on === here && !(this.flying && p.to >= 0));
    if (k < 0) return;
    const [{ uid, rank }] = this.pieces.splice(k, 1);
    const king = rank === "king";
    if (king) this.kingAt = c.t + CHESS.king.every;
    const i = swarm.indexOf(uid);
    cues?.emit(king ? "riftKing" : "riftTake", swarm.x[i], swarm.z[i]);
    const right = hx > this.x ? 1 : 0;
    const n = this.aside[right]++;
    const out = CHESS_HALF + (king ? 3.6 : 1.2 + 0.95 * Math.floor(n / CHESS.file));
    const down = -CHESS_HALF + 1 + (n % CHESS.file) * ((2 * CHESS_HALF - 2) / (CHESS.file - 1));
    swarm.toss(i, this.x + (right ? out : -out), this.z + down, CHESS.fling, 0);
    score(king ? CHESS.king.worth : 1);
  }

  /** A square nobody stands on or goes to, at least `away` squares from `from`. */
  private free(from: number, away: number, rim: boolean): number | null {
    const held = new Set(this.pieces.flatMap((p) => [p.on, p.to]));
    const last = SIDE - 1;
    const open: number[] = [];
    for (let to = 0; to < SIDE * SIDE; to++) {
      const col = to % SIDE;
      const row = Math.floor(to / SIDE);
      const off = Math.max(Math.abs(col - (from % SIDE)), Math.abs(row - Math.floor(from / SIDE)));
      if (rim && col > 0 && row > 0 && col < last && row < last) continue;
      if (off >= away && !held.has(to)) open.push(to);
    }
    return open.length > 0 ? open[Math.floor(this.c.rng() * open.length)] : null;
  }

  /** One more piece, in from beyond the rim. False: there is no room for it. */
  private enter(c: RiftContext, away: number, rim: boolean): boolean {
    const { crowd, rng, swarm } = c;
    const nth = Math.floor(rng() * crowd.length);
    const rides = swarm.kinds[crowd[nth]].radius >= CHESS.rides;
    return this.place(c, crowd[nth], rides ? "knight" : ON_FOOT[nth % ON_FOOT.length], away, rim);
  }

  private crown(c: RiftContext): void {
    // (No room at the rim: on the next beat, then.)
    if (this.place(c, c.master, "king", 3, true)) this.kingAt = Infinity;
  }

  private place(c: RiftContext, kind: number, rank: Rank, away: number, rim: boolean): boolean {
    const { swarm, hx, hz } = c;
    const on = this.free(this.square(hx, hz), away, rim);
    if (on === null) return false;
    const { x, z } = this.middle(on);
    const i = swarm.spawnAt(x, z, 1e9, kind, hx, hz);
    if (i < 0) return false;
    this.pieces.push({ uid: swarm.uid[i], rank, on, to: -1 });
    if (!rim) return true;
    // From outside, straight over the rim.
    const out = 1 + (2.4 * CHESS.cell) / Math.max(Math.abs(x - this.x), Math.abs(z - this.z));
    swarm.moveTo(i, this.x + (x - this.x) * out, this.z + (z - this.z) * out);
    swarm.toss(i, x, z, CHESS.fling, 0);
    return true;
  }

  /** They stand on their squares and look at the hero. */
  heading(_i: number, way: Heading): void {
    way.x *= 0.01;
    way.z *= 0.01;
  }

  /** The nearest piece that will still be there; first of all off a square that is about to be landed on. */
  lure({ hx, hz, now }: RiftContext): Spot | null {
    const lit = new Set(this.pieces.map((p) => (p.rank === "king" ? -1 : p.to)));
    const left = this.landAt - now;
    let best: Spot | null = null;
    let least = Infinity;
    const weigh = (square: number, worth: number, leaves: boolean) => {
      const spot = this.middle(square);
      const d = Math.hypot(spot.x - hx, spot.z - hz);
      const there = Math.max(0, d - CHESS.cell / 2) / 5;
      let cost = d - worth;
      if (leaves && there > left - CHESS.hop) cost += 6;
      if (lit.has(square) && there < left) cost += 3;
      if (cost >= least) return;
      least = cost;
      best = spot;
    };
    for (const { on, to, rank } of this.pieces) weigh(on, rank === "king" ? 4 : 0, to >= 0);
    const here = this.square(hx, hz);
    if (!lit.has(here) || left > 0.55) return best;
    least = Infinity;
    for (let to = 0; to < SIDE * SIDE; to++) if (!lit.has(to)) weigh(to, 0, false);
    return best;
  }
}
