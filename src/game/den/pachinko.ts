import {
  LEDGES,
  PACHINKO,
  PINS,
  POCKETS,
  REELS,
  WHEELS,
  WINDOW,
  WINGS,
  type Pocket,
} from "../../content/pachinko";
import { deriveSeed, seededRng, type Rng } from "../../util/rng";

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The board's clock when it came. */
  born: number;
  /** One of the house's, that rain while the gate is open. */
  house: boolean;
}

/** One turn of the reels: what they will show, and how far they are. */
export interface Turn {
  faces: readonly [number, number, number];
  /** Seconds since it began, and how long it takes altogether. */
  t: number;
  seconds: number;
  /** Reels that stand still by now. */
  stopped: number;
}

export type BoardNews =
  | { kind: "ping"; x: number; y: number; hard: number }
  | { kind: "shot" }
  | { kind: "catch"; pocket: Pocket; x: number; y: number }
  | { kind: "turn" }
  | { kind: "stop"; reel: number; tease: boolean }
  | { kind: "jackpot"; crown: boolean }
  | { kind: "gate"; open: boolean };

const STEP = 1 / 240;
/** Pins lie in a grid of squares this wide (m), so that a ball asks only those about it. */
const CELL = 0.26;
const COLS = Math.ceil((2 * PACHINKO.wide) / CELL) + 2;
const cellOf = (x: number, y: number) =>
  Math.floor((x + PACHINKO.wide) / CELL) + 1 + (Math.floor(y / CELL) + 1) * COLS;
const GRID: ReadonlyMap<number, readonly { x: number; y: number }[]> = (() => {
  const grid = new Map<number, { x: number; y: number }[]>();
  for (const pin of PINS)
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const key = cellOf(pin.x, pin.y) + dx + dy * COLS;
        grid.set(key, [...(grid.get(key) ?? []), pin]);
      }
  return grid;
})();
/** When the first two reels stop, as shares of a turn: of any, and of one in which they agree (only the third is slow then). */
const STOPS = [0.4, 0.62] as const;
const TEASES = [0.18, 0.28] as const;

/** When each of the reels stops in this turn, in seconds from its beginning. */
export function stopsOf({ seconds }: Turn): readonly [number, number, number] {
  const [first, second] = seconds > PACHINKO.spin ? TEASES : STOPS;
  return [first * seconds, second * seconds, seconds];
}
/** A ball that has been about for so long has got stuck (s). */
const STUCK = 14;
const CROWN = REELS.length - 1;
/** Between two pings of the pins that can be told apart (s). */
const PING = 0.03;

const GATE = POCKETS.find((p) => p.kind === "gate")!;
/** The solid lines on the board: the window's roof, sides and foot, and the ledges. */
const LINES: readonly (readonly [number, number, number, number])[] = (() => {
  const { x, y, half, tall, roof } = WINDOW;
  const top = y + tall;
  return [
    [x - half - 0.04, top - 0.02, x, top + roof],
    [x, top + roof, x + half + 0.04, top - 0.02],
    [x - half, y - tall, x - half, top],
    [x + half, y - tall, x + half, top],
    [x - half, y - tall, x + half, y - tall],
    ...LEDGES,
  ];
})();
/** The gate's lid while it is shut: balls roll off it to either side. */
const LID: typeof LINES = [
  [GATE.x - GATE.half - 0.02, GATE.y, GATE.x, GATE.y + 0.1],
  [GATE.x, GATE.y + 0.1, GATE.x + GATE.half + 0.02, GATE.y],
];

/** A round at the board: so many balls to shoot, and what they bring. */
export class Pachinko {
  readonly balls: Ball[] = [];
  readonly news: BoardNews[] = [];
  t = 0;
  /** Balls still to be shot, and balls won. */
  left: number = PACHINKO.balls;
  won = 0;
  slaps: number = PACHINKO.slaps;
  /** The reels: the turn that is on, those that wait, and what they showed last. */
  turn: Turn | null = null;
  readonly waiting: Turn[] = [];
  shown: readonly [number, number, number] = [0, 1, 2];
  jackpots = 0;
  /** Whether the gate stands open; it does until the rain has stopped and all of it is down. */
  gateOpen = false;
  /** Until when it rains (the board's clock). */
  rainUntil = 0;
  private shotAt = -1;
  private rainAt = 0;
  private pingAt = 0;
  private spare = 0;
  private readonly rng: Rng;
  private readonly fate: Rng;

  constructor(seed: number) {
    this.rng = seededRng(deriveSeed(seed, "balls"));
    this.fate = seededRng(deriveSeed(seed, "reels"));
  }

  get over(): boolean {
    return (
      this.left === 0 && this.balls.length === 0 && !this.turn && this.waiting.length === 0 && !this.gateOpen
    );
  }

  /** `power` (0–1) of whoever holds the handle just now; null: nobody does. */
  update(dt: number, power: number | null): void {
    this.spare += dt;
    while (this.spare >= STEP && !this.over) {
      this.spare -= STEP;
      this.t += STEP;
      if (power !== null && this.left > 0 && this.t - this.shotAt >= PACHINKO.every) this.shoot(power);
      if (this.gateOpen) this.pour();
      this.reel();
      for (let k = this.balls.length - 1; k >= 0; k--) if (this.fall(this.balls[k])) this.balls.splice(k, 1);
    }
  }

  /** A slap on the frame: every ball hops. */
  slap(): boolean {
    if (this.slaps === 0 || this.balls.length === 0) return false;
    this.slaps--;
    for (const ball of this.balls) {
      ball.vx += (this.rng() - 0.5) * 2.4;
      ball.vy += 0.5 + this.rng() * 1.1;
    }
    return true;
  }

  private shoot(power: number): void {
    this.shotAt = this.t;
    this.left--;
    this.enter(power, false);
    this.news.push({ kind: "shot" });
  }

  /** The gate is open: the house's balls rain, and once the last of them is down it shuts. */
  private pour(): void {
    if (this.t < this.rainUntil) {
      if (this.t < this.rainAt) return;
      this.rainAt = this.t + PACHINKO.rain;
      this.enter(this.rng(), true);
    } else if (!this.balls.some(({ house }) => house)) {
      this.gateOpen = false;
      this.news.push({ kind: "gate", open: false });
    }
  }

  private enter(power: number, house: boolean): void {
    const { x, y, from, to, off } = PACHINKO.shot;
    const p = Math.min(1, Math.max(0, power)) + (this.rng() + this.rng() - 1) * off;
    this.balls.push({ x, y, vx: from + (to - from) * p, vy: 0.15, born: this.t, house });
  }

  /** A step of one ball; true: it is gone from the board. */
  private fall(ball: Ball): boolean {
    const { gravity, wide, ball: r, pin, bounce } = PACHINKO;
    const before = ball.y;
    ball.vy -= gravity * STEP;
    ball.x += ball.vx * STEP;
    ball.y += ball.vy * STEP;
    if (Math.abs(ball.x) > wide - r) {
      ball.x = Math.sign(ball.x) * (wide - r);
      ball.vx *= -0.5;
    }
    const top = PACHINKO.high - r;
    if (ball.y > top) {
      ball.y = top;
      ball.vy *= -0.4;
    }
    for (const p of GRID.get(cellOf(ball.x, ball.y)) ?? []) this.meet(ball, p.x, p.y, r + pin, bounce);
    for (const w of WHEELS) {
      const [dx, dy] = [ball.x - w.x, ball.y - w.y];
      if (!this.meet(ball, w.x, w.y, r + w.r, bounce)) continue;
      const d = Math.hypot(dx, dy) || 1;
      ball.vx += (-dy / d) * w.turns;
      ball.vy += (dx / d) * w.turns;
    }
    for (const line of LINES) this.rest(ball, line);
    for (const line of this.gateOpen ? WINGS : LID) this.rest(ball, line);
    for (const pocket of POCKETS) {
      if (before < pocket.y || ball.y >= pocket.y || Math.abs(ball.x - pocket.x) >= pocket.half) continue;
      if (pocket.kind === "gate" && !this.gateOpen) continue;
      this.catch(pocket, ball);
      return true;
    }
    return ball.y < 0.06 || this.t - ball.born > STUCK;
  }

  /** Off something round at (x, y), if the ball is within `reach` of its middle. */
  private meet(ball: Ball, x: number, y: number, reach: number, bounce: number): boolean {
    const dx = ball.x - x;
    const dy = ball.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= reach * reach || d2 === 0) return false;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    ball.x = x + nx * reach;
    ball.y = y + ny * reach;
    const into = ball.vx * nx + ball.vy * ny;
    if (into >= 0) return true;
    ball.vx -= (1 + bounce) * into * nx;
    ball.vy -= (1 + bounce) * into * ny;
    // (No pin is quite straight: a ball never comes to rest on top of one.)
    ball.vx += (this.rng() - 0.5) * 0.16;
    if (into < -0.45 && this.t - this.pingAt > PING) {
      this.pingAt = this.t;
      this.news.push({ kind: "ping", x: ball.x, y: ball.y, hard: Math.min(1, -into / 3) });
    }
    return true;
  }

  /** Off a line, along which it goes on rolling. */
  private rest(ball: Ball, [ax, ay, bx, by]: readonly [number, number, number, number]): void {
    const r = PACHINKO.ball + 0.012;
    const [lx, ly] = [bx - ax, by - ay];
    const k = Math.min(1, Math.max(0, ((ball.x - ax) * lx + (ball.y - ay) * ly) / (lx * lx + ly * ly)));
    const dx = ball.x - ax - lx * k;
    const dy = ball.y - ay - ly * k;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r || d2 === 0) return;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    ball.x += nx * (r - d);
    ball.y += ny * (r - d);
    const into = ball.vx * nx + ball.vy * ny;
    if (into >= 0) return;
    ball.vx -= 1.32 * into * nx;
    ball.vy -= 1.32 * into * ny;
  }

  private catch(pocket: Pocket, ball: Ball): void {
    this.won += pocket.pays;
    this.news.push({ kind: "catch", pocket, x: ball.x, y: pocket.y });
    if (pocket.kind === "mouth" && this.waiting.length < PACHINKO.waiting) this.waiting.push(this.deal());
  }

  /** What the reels will show this time. */
  private deal(): Turn {
    const { chance, teases, spin, tease } = PACHINKO;
    const n = REELS.length;
    const luck = this.fate();
    const a = Math.floor(this.fate() * n);
    const other = (not: number) => (not + 1 + Math.floor(this.fate() * (n - 1))) % n;
    if (luck < chance) return { faces: [a, a, a], t: 0, seconds: tease, stopped: 0 };
    if (luck < chance * teases) return { faces: [a, a, other(a)], t: 0, seconds: tease, stopped: 0 };
    return { faces: [a, other(a), Math.floor(this.fate() * n)], t: 0, seconds: spin, stopped: 0 };
  }

  private reel(): void {
    if (!this.turn) {
      if (this.gateOpen || this.waiting.length === 0) return;
      this.turn = this.waiting.shift()!;
      this.news.push({ kind: "turn" });
    }
    const { turn } = this;
    turn.t += STEP;
    const stops = stopsOf(turn);
    const stopped = turn.t >= stops[2] ? 3 : turn.t >= stops[1] ? 2 : turn.t >= stops[0] ? 1 : 0;
    const [a, b, c] = turn.faces;
    while (turn.stopped < stopped) {
      this.news.push({ kind: "stop", reel: turn.stopped, tease: turn.stopped === 1 && a === b });
      turn.stopped++;
    }
    if (stopped < 3) return;
    this.shown = turn.faces;
    this.turn = null;
    if (a !== b || b !== c) return;
    this.jackpots++;
    const crown = a === CROWN;
    this.gateOpen = true;
    this.rainAt = this.t;
    this.rainUntil = this.t + (crown ? PACHINKO.crowned : PACHINKO.fever);
    this.news.push({ kind: "jackpot", crown }, { kind: "gate", open: true });
  }
}

/** Play a round out at once with the handle held like this: the balls won. */
export function playOut(seed: number, power: number): Pachinko {
  const board = new Pachinko(seed);
  while (!board.over) {
    board.update(0.25, power);
    board.news.length = 0;
  }
  return board;
}
