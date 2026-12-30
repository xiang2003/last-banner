import type { DollId } from "../../content/claw";
import { PUSHER, THROWN, TOKEN_IDS, TOKENS, type TokenId } from "../../content/pusher";
import { seededRng, type Rng } from "../../util/rng";

const { wide, back, front, open, shelf } = PUSHER;
const STEP = 1 / 60;
const ROUNDS = 7;
/** Two that are this far apart in height or nearer lie on one another, and do not shove. */
const SKIN = 0.008;
/** How fast something slides off what does not hold it (m/s). */
const SLIPS = 0.75;
/** How many steps of what goes by beforehand fit into one frame. */
const WARMS = 24;
/** How far a falling piece is shoved in one step at most (m). */
const GENTLE = 0.02;

/** Whatever lies on the table: a disc. */
export interface Piece {
  readonly id: TokenId;
  readonly key: number;
  readonly doll: DollId | null;
  readonly r: number;
  readonly h: number;
  readonly mass: number;
  /** Where its middle is, and its underside. */
  x: number;
  y: number;
  z: number;
  vy: number;
  /** How far it went in the last step: whatever lies on it goes along. */
  sx: number;
  sz: number;
  /** Which way it faces, and how it tumbles once it is over the edge. */
  turn: number;
  roll: number;
  /** Over the edge: on its way into the tray (`mine`), or into the house's. */
  out: null | { mine: boolean; vx: number; vz: number };
}

export type PusherNews =
  | { kind: "pour"; piece: Piece }
  | { kind: "land"; piece: Piece; hard: number }
  | { kind: "fell"; piece: Piece; mine: boolean }
  | { kind: "throw"; piece: Piece }
  | { kind: "rain" }
  | { kind: "turn"; forward: boolean }
  | { kind: "over" };

export type PusherPhase = "rest" | "pour" | "wait";

/** 推金山. Nothing on it has a speed of its own: it is shoved, carried along, or falls. */
export class Pusher {
  readonly pieces: Piece[] = [];
  readonly news: PusherNews[] = [];
  phase: PusherPhase = "rest";
  /** Where the spout is (x), whether it pours, and how many coins it still has. */
  spout = 0;
  pours = true;
  left = 0;
  /** What has fallen into the tray in this round. */
  readonly won: Piece[] = [];
  /** Where the face of the shelf is (z). */
  face: number;
  private clock = 0;
  private wants = 0;
  private due = 0;
  private idle = 0;
  /** When the round is over (by the machine's clock). */
  private ends = 0;
  private showers = 0;
  private keys = 0;
  private owes = 0;
  /** Steps left until the heap is as it should be when somebody comes. */
  private cold = 0;
  private forward = true;
  private readonly rng: Rng;
  /** Who is near whom in this step. */
  private readonly near: number[][] = [];
  private readonly grid = new Map<number, number[]>();

  constructor(
    seed: number,
    /** Whose dolls may lie here. */
    private readonly dolls: readonly DollId[],
  ) {
    this.rng = seededRng(seed);
    this.clock = this.rng() * shelf.seconds;
    this.face = this.at(this.clock);
    this.begin();
  }

  get busy(): boolean {
    return this.phase !== "rest";
  }

  /** What has been won so far (times the stake). */
  get worth(): number {
    return this.won.reduce((sum, { id }) => sum + TOKENS[id].pays, 0);
  }

  start(): void {
    if (this.busy) return;
    this.warm(Infinity);
    this.won.length = 0;
    this.phase = "pour";
    this.left = PUSHER.coins;
    this.pours = true;
    this.due = 0.5;
    this.idle = 0;
    if (this.rng() < THROWN) this.toss();
  }

  steer(x: number): void {
    this.wants = Math.max(-1, Math.min(1, x));
  }

  update(dt: number): void {
    if (this.cold > 0) this.warm(WARMS);
    if (!this.busy) return;
    this.owes = Math.min(this.owes + dt, 0.1);
    for (; this.busy && this.owes >= STEP; this.owes -= STEP) this.tick();
  }

  /** Plays the round out at once. */
  finish(): void {
    this.wants = 0;
    this.pours = true;
    for (let k = 0; k < 6000 && this.busy; k++) this.tick();
  }

  private at(clock: number): number {
    const { from, to, seconds } = shelf;
    return (from + to) / 2 - ((to - from) / 2) * Math.cos((clock / seconds) * Math.PI * 2);
  }

  /** What lies there before anybody has played: a bed of coins below, another on the shelf, a few tokens. */
  private begin(): void {
    const { below, above, tokens } = PUSHER.begins;
    const { rng } = this;
    const fill = (many: number, from: number, to: number, y: number): void => {
      for (let k = 0; k < many; k++) {
        const piece = this.put("coin", (rng() * 2 - 1) * (wide - 0.12), from + rng() * (to - from));
        piece.y = y + (k / many) * 0.3;
      }
    };
    fill(below, shelf.to + 0.12, front - 0.1, 0);
    fill(above, back + 0.12, shelf.from - 0.05, shelf.high);
    for (let k = 0; k < tokens; k++) {
      const token = this.put(this.pick(), (rng() * 2 - 1) * 1.2, 0.05 + rng() * 0.75);
      token.y = 0.45 + k * 0.3;
    }
    this.cold = Math.round((PUSHER.begins.strokes * shelf.seconds) / STEP);
    this.warm(WARMS * 2);
  }

  /** Some of what has to go by before anybody plays (a little at a time, or the picture would stand still). */
  private warm(steps: number): void {
    if (this.cold <= 0) return;
    const { rng, pieces, news } = this;
    const { strokes, poured } = PUSHER.begins;
    const every = Math.floor((strokes * shelf.seconds) / STEP / poured);
    for (let k = 0; k < steps && this.cold > 0; k++) {
      if (--this.cold % every === 0)
        this.put("coin", (rng() * 2 - 1) * (wide - 0.12), PUSHER.pours).y = shelf.high + 0.5;
      this.step();
    }
    // (Nobody's.)
    if (this.cold === 0) pieces.splice(0, pieces.length, ...pieces.filter(({ out }) => !out));
    this.won.length = 0;
    news.length = 0;
  }

  private put(id: TokenId, x: number, z: number): Piece {
    const { r, h, heavy } = TOKENS[id];
    const { rng } = this;
    const doll = id === "doll" ? this.dolls[Math.floor(rng() * this.dolls.length)] : null;
    const at = { x, z, y: PUSHER.from, vy: 0, sx: 0, sz: 0, turn: rng() * 6.28, roll: 0, out: null };
    const piece: Piece = { id, key: ++this.keys, doll, r, h, mass: heavy, ...at };
    this.pieces.push(piece);
    return piece;
  }

  private pick(): TokenId {
    const all = TOKEN_IDS.filter((id) => id !== "doll" || this.dolls.length > 0);
    let left = this.rng() * all.reduce((sum, id) => sum + TOKENS[id].often, 0);
    return all.find((id) => (left -= TOKENS[id].often) < 0) ?? "wood";
  }

  /** The house throws something in. */
  private toss(): void {
    const { rng } = this;
    const piece = this.put(this.pick(), (rng() * 2 - 1) * 1.15, back + 0.3 + rng() * 0.2);
    piece.y = PUSHER.from + 0.4;
    this.news.push({ kind: "throw", piece });
  }

  private tick(): void {
    const { rng } = this;
    this.spout = clamp(this.spout + this.wants * PUSHER.runs * STEP, wide - 0.14);
    if (this.phase === "pour") {
      this.idle = this.pours ? 0 : this.idle + STEP;
      if (this.idle > PUSHER.waits) this.pours = true;
      if (this.pours) this.due -= STEP;
      if (this.due <= 0) {
        this.due += PUSHER.every;
        const piece = this.put(
          "coin",
          clamp(this.spout + (rng() * 2 - 1) * 0.05, wide - 0.12),
          PUSHER.pours + (rng() * 2 - 1) * PUSHER.spread,
        );
        this.news.push({ kind: "pour", piece });
        if (--this.left === 0) this.wait();
      }
    } else if (this.showers > 0) {
      this.due -= STEP;
      if (this.due <= 0) {
        this.due += 0.07;
        this.showers--;
        const z = this.face + 0.2 + rng() * (front - 0.35 - this.face);
        const piece = this.put("coin", (rng() * 2 - 1) * (wide - 0.3), z);
        this.news.push({ kind: "pour", piece });
        if (this.showers === 0) this.wait();
      }
    } else if (this.clock > this.ends && !this.pieces.some(({ out }) => out)) {
      this.phase = "rest";
      this.news.push({ kind: "over" });
      return;
    }
    this.step();
  }

  private wait(): void {
    this.phase = "wait";
    this.ends = this.clock + PUSHER.strokes * shelf.seconds;
  }

  /** One step of everything that lies there. */
  private step(): void {
    const { pieces } = this;
    this.clock += STEP;
    const face = this.at(this.clock);
    const push = face - this.face;
    this.face = face;
    if (push > 0 !== this.forward) {
      this.forward = push > 0;
      this.news.push({ kind: "turn", forward: this.forward });
    }
    // (Whoever is below comes first: whoever lies on it goes along.)
    pieces.sort((a, b) => a.y - b.y);
    this.meet();
    const was = pieces.map(({ x, z }) => [x, z] as const);
    pieces.forEach((piece, k) => this.rest(piece, k, push));
    for (let round = 0; round < ROUNDS; round++) {
      pieces.forEach((piece, k) => this.shove(piece, k));
      for (const piece of pieces) this.keep(piece);
    }
    pieces.forEach((piece, k) => {
      piece.sx = piece.x - was[k][0];
      piece.sz = piece.z - was[k][1];
    });
    for (let k = pieces.length - 1; k >= 0; k--) if (pieces[k].y < -0.9) pieces.splice(k, 1);
  }

  /** Finds out who is near whom. */
  private meet(): void {
    const { pieces, near, grid } = this;
    grid.clear();
    pieces.forEach((piece, k) => {
      (near[k] ??= []).length = 0;
      if (piece.out) return;
      const [cx, cz] = [cell(piece.x), cell(piece.z)];
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++)
          for (const other of grid.get((cx + dx) * 64 + cz + dz) ?? []) {
            const o = pieces[other];
            const reach = piece.r + o.r + 0.03;
            const [x, z] = [o.x - piece.x, o.z - piece.z];
            if (x * x + z * z < reach * reach) near[k].push(other);
          }
      const key = cx * 64 + cz;
      const here = grid.get(key);
      if (here) here.push(k);
      else grid.set(key, [k]);
    });
  }

  /** What holds a piece up, and what that does to it: it falls, goes along, or slips off. */
  private rest(piece: Piece, k: number, push: number): void {
    const { pieces, near, rng } = this;
    if (piece.out) {
      piece.vy -= PUSHER.gravity * STEP;
      piece.y += piece.vy * STEP;
      piece.x += piece.out.vx * STEP;
      piece.z += piece.out.vz * STEP;
      piece.roll += STEP * 9;
      return;
    }
    const { x, y, z } = piece;
    const above = y > shelf.high - 0.02;
    const floor =
      above && z < this.face ? shelf.high : z < front && (z < open || Math.abs(x) < wide) ? 0 : -9;
    let top = floor;
    for (const n of near[k]) {
      const o = pieces[n];
      const high = o.y + o.h;
      if (high > top && high < y + 0.02 && Math.hypot(o.x - x, o.z - z) < 0.9 * (o.r + piece.r)) top = high;
    }
    if (y > top + 0.002) {
      piece.vy -= PUSHER.gravity * STEP;
      piece.y = Math.max(top, y + piece.vy * STEP);
      if (piece.y > top) {
        if (piece.y < -0.04) this.lose(piece);
        return;
      }
      if (piece.vy < -1.2) this.news.push({ kind: "land", piece, hard: -piece.vy });
      piece.vy = 0;
    } else {
      piece.y = top;
      piece.vy = 0;
    }
    if (top === floor) {
      if (floor === shelf.high) piece.z += push;
      return;
    }
    // On others: it goes along with them, if they are under its middle or all round it.
    let [many, sx, sz, hx, hz] = [0, 0, 0, 0, 0];
    let held = false;
    const turns: number[] = [];
    for (const n of near[k]) {
      const o = pieces[n];
      if (Math.abs(o.y + o.h - top) > 0.012) continue;
      const [dx, dz] = [o.x - x, o.z - z];
      const far = Math.hypot(dx, dz);
      if (far > 0.92 * (o.r + piece.r)) continue;
      many++;
      sx += o.sx;
      sz += o.sz;
      hx += dx;
      hz += dz;
      if (far < o.r * 0.95) held = true;
      else turns.push(Math.atan2(dz, dx));
    }
    if (many === 0) return;
    piece.x += sx / many;
    piece.z += sz / many;
    if (held || around(turns)) return;
    const long = Math.hypot(hx, hz);
    const turn = long < 1e-4 ? rng() * 6.28 : Math.atan2(-hz, -hx);
    piece.x += Math.cos(turn) * SLIPS * STEP;
    piece.z += Math.sin(turn) * SLIPS * STEP;
  }

  /** Over an edge: in front it is the player's. */
  private lose(piece: Piece): void {
    const mine = Math.abs(piece.x) < wide;
    const way = 0.35 + this.rng() * 0.5;
    piece.out = { mine, vx: mine ? 0 : Math.sign(piece.x) * way, vz: mine ? way : 0 };
    if (mine) {
      this.won.push(piece);
      if (piece.id === "bell" && this.busy) this.shower();
    }
    this.news.push({ kind: "fell", piece, mine });
  }

  /** The bell has rung: it rains coins. */
  private shower(): void {
    // (Whatever is still to be poured comes first.)
    this.showers += PUSHER.rain;
    this.ends = Infinity;
    this.news.push({ kind: "rain" });
  }

  /** Nobody is where somebody else is. */
  private shove(piece: Piece, k: number): void {
    if (piece.out) return;
    const { pieces, near } = this;
    for (const n of near[k]) {
      const o = pieces[n];
      if (o.out || o.y + o.h - SKIN < piece.y || piece.y + piece.h - SKIN < o.y) continue;
      const [dx, dz] = [piece.x - o.x, piece.z - o.z];
      const reach = piece.r + o.r;
      const far = Math.hypot(dx, dz);
      if (far >= reach || far < 1e-6) continue;
      const falls = piece.vy < 0 || o.vy < 0;
      const by = falls ? Math.min(reach - far, GENTLE) : reach - far;
      const share = o.mass / (o.mass + piece.mass);
      const [ux, uz] = [dx / far, dz / far];
      piece.x += ux * by * share;
      piece.z += uz * by * share;
      o.x -= ux * by * (1 - share);
      o.z -= uz * by * (1 - share);
    }
  }

  /** Walls: the back one, the shelf's face, and the sides as far as they go. */
  private keep(piece: Piece): void {
    if (piece.out) return;
    const { r } = piece;
    if (piece.y > shelf.high - 0.02) piece.z = Math.max(piece.z, back + r);
    else if (piece.z < this.face + r) {
      const by = this.face + r - piece.z;
      piece.z += piece.vy < 0 ? Math.min(by, GENTLE) : by;
    }
    if (piece.z < open) piece.x = clamp(piece.x, wide - r);
  }
}

const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));

/** Which square of the grid that is, along one side. */
const cell = (v: number) => Math.floor(v / 0.4) + 20;

/** Whether whoever lies in these directions is all round: no half of the circle is empty. */
function around(turns: number[]): boolean {
  if (turns.length < 2) return false;
  turns.sort((a, b) => a - b);
  let gap = turns[0] + Math.PI * 2 - turns[turns.length - 1];
  for (let k = 1; k < turns.length; k++) gap = Math.max(gap, turns[k] - turns[k - 1]);
  return gap < Math.PI * 1.04;
}
