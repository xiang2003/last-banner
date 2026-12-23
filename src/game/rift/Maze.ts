import { MAZE } from "../../content/rifts";
import { shuffled } from "../../util/rng";
import type { RiftContext, Spot, World } from "./world";

const { wide: W, deep: D, cell: CELL } = MAZE;
const CELLS = W * D;
/** Cells the hero runs while a ghost goes one. */
const PACE = 5 / MAZE.haunts;
/** The four ways out of a cell: columns, rows. A way and its opposite are two apart. */
const WAYS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

export interface Ghost extends Spot {
  /** Its place among the four: its colour and its temper. */
  id: number;
  kind: number;
  /** The cell it has left and the one it is on the way to. */
  from: number;
  to: number;
  yaw: number;
  /** Seconds in there until which it is gone, having been eaten. */
  goneUntil: number;
}

export interface Dot extends Spot {
  /** The big ones turn the ghosts' heads. */
  big: boolean;
  eaten: boolean;
}

/**
 * 鬼影迷宮: lights to pick up in a maze, and four ghosts after whoever does. After a big light it is the
 * ghosts who run, and they can be eaten too.
 */
export class Maze implements World {
  x = 0;
  z = 0;
  /** For every cell, which of the four ways are open (bits). */
  readonly open = new Uint8Array(CELLS);
  readonly dots: Dot[] = [];
  readonly ghosts: Ghost[] = [];
  /** The hero, caught: on the way to another corner. */
  thrown: { from: Spot; to: Spot; at: number } | null = null;
  /** Seconds in there until which the ghosts are afraid. */
  fearUntil = -1;
  private cell = 0;
  private c!: RiftContext;
  /** Steps from the hero to every cell. */
  private readonly far = new Int16Array(CELLS);
  /** (For the bot:) steps from the nearest ghost that is after the hero. */
  private readonly theirs = new Int16Array(CELLS);
  private readonly queue = new Int16Array(CELLS);

  start(c: RiftContext): void {
    this.c = c;
    this.x = c.hx;
    this.z = c.hz;
    this.carve(c);
    this.cell = this.cellAt(c.hx, c.hz);
    this.lay();
    const corners = [0, W - 1, CELLS - W, CELLS - 1];
    corners.forEach((at, id) => {
      const kind = c.crowd[id % c.crowd.length];
      this.ghosts.push({ id, kind, from: at, to: at, yaw: 0, goneUntil: 0, ...this.middle(at) });
    });
  }

  update(c: RiftContext): void {
    const { hero, now, t } = c;
    if (this.thrown) this.fly(now);
    else this.wall(hero.position);
    c.hx = hero.position.x;
    c.hz = hero.position.z;
    this.cell = this.cellAt(c.hx, c.hz);
    if (t < 0) return;
    this.measure([this.cell], this.far);
    this.eat(c);
    for (const ghost of this.ghosts) this.haunt(c, ghost);
  }

  /** Whether the ghosts are afraid just now. */
  get feared(): boolean {
    return this.c !== undefined && this.c.t < this.fearUntil;
  }

  /** Seconds of their fear that are left. */
  get fear(): number {
    return Math.max(0, this.fearUntil - (this.c?.t ?? 0));
  }

  /** Whether `ghost` is about, and has not just been eaten. */
  there({ goneUntil }: Ghost): boolean {
    return this.c.t >= goneUntil || goneUntil === 0;
  }

  height(now: number): number {
    return this.thrown ? 2.2 * Math.sin(Math.PI * Math.min(1, (now - this.thrown.at) / MAZE.fling)) : 0;
  }

  cellAt(x: number, z: number): number {
    const col = Math.floor((x - this.x) / CELL + W / 2);
    const row = Math.floor((z - this.z) / CELL + D / 2);
    return Math.min(W - 1, Math.max(0, col)) + W * Math.min(D - 1, Math.max(0, row));
  }

  middle(cell: number): Spot {
    return {
      x: this.x + ((cell % W) + 0.5 - W / 2) * CELL,
      z: this.z + (Math.floor(cell / W) + 0.5 - D / 2) * CELL,
    };
  }

  /** The cell beyond way `k` of `cell` (-1: outside). */
  private next(cell: number, k: number): number {
    const col = (cell % W) + WAYS[k][0];
    const row = Math.floor(cell / W) + WAYS[k][1];
    return col < 0 || row < 0 || col >= W || row >= D ? -1 : col + W * row;
  }

  private join(cell: number, k: number): void {
    this.open[cell] |= 1 << k;
    this.open[this.next(cell, k)] |= 1 << ((k + 2) % 4);
  }

  /** One way to everywhere, then a second way out of every dead end, and a few more. */
  private carve({ rng }: RiftContext): void {
    const seen = new Set([Math.floor(CELLS / 2)]);
    const path = [...seen];
    while (path.length > 0) {
      const cell = path.at(-1)!;
      const ways = [0, 1, 2, 3].filter((k) => {
        const to = this.next(cell, k);
        return to >= 0 && !seen.has(to);
      });
      if (ways.length === 0) {
        path.pop();
        continue;
      }
      const k = ways[Math.floor(rng() * ways.length)];
      this.join(cell, k);
      const to = this.next(cell, k);
      seen.add(to);
      path.push(to);
    }
    for (let cell = 0; cell < CELLS; cell++) {
      const shut = shuffled([0, 1, 2, 3], rng).filter(
        (k) => this.next(cell, k) >= 0 && !(this.open[cell] & (1 << k)),
      );
      const ends = [0, 1, 2, 3].filter((k) => this.open[cell] & (1 << k)).length;
      if (shut.length > 0 && (ends < 2 || rng() < MAZE.gaps)) this.join(cell, shut[0]);
    }
  }

  /** A light in every cell and every gap, and four big ones. */
  private lay(): void {
    const big = new Set([W + 1, 2 * W - 2, CELLS - 2 * W + 1, CELLS - W - 2]);
    for (let cell = 0; cell < CELLS; cell++) {
      const { x, z } = this.middle(cell);
      if (cell !== this.cell) this.dots.push({ x, z, big: big.has(cell), eaten: false });
      if (this.open[cell] & 1) this.dots.push({ x: x + CELL / 2, z, big: false, eaten: false });
      if (this.open[cell] & 2) this.dots.push({ x, z: z + CELL / 2, big: false, eaten: false });
    }
  }

  /** Keep `p` off the walls: in the middle of its cell, or in one of the gaps out of it. */
  private wall(p: Spot): void {
    const cell = this.cellAt(p.x, p.z);
    const { x, z } = this.middle(cell);
    const a = CELL / 2 - MAZE.near;
    let dx = p.x - x;
    let dz = p.z - z;
    const open = this.open[cell];
    if (Math.abs(dx) > a && !(open & (dx > 0 ? 1 : 4))) dx = Math.sign(dx) * a;
    if (Math.abs(dz) > a && !(open & (dz > 0 ? 2 : 8))) dz = Math.sign(dz) * a;
    // At a corner: out of the gap it is less far into.
    if (Math.abs(dx) > a && Math.abs(dz) > a) {
      if (Math.abs(dx) > Math.abs(dz)) dz = Math.sign(dz) * a;
      else dx = Math.sign(dx) * a;
    }
    p.x = x + dx;
    p.z = z + dz;
  }

  /** How many cells it is from the nearest of `starts` to everywhere (-1: there are none). */
  private measure(starts: readonly number[], far: Int16Array): void {
    const { queue, open } = this;
    far.fill(-1);
    let tail = 0;
    for (const start of starts) {
      if (far[start] === 0) continue;
      far[start] = 0;
      queue[tail++] = start;
    }
    for (let head = 0; head < tail; head++) {
      const cell = queue[head];
      for (let k = 0; k < 4; k++) {
        if (!(open[cell] & (1 << k))) continue;
        const to = this.next(cell, k);
        if (far[to] >= 0) continue;
        far[to] = far[cell] + 1;
        queue[tail++] = to;
      }
    }
  }

  private eat({ hx, hz, t, cues, score }: RiftContext): void {
    if (this.thrown) return;
    for (const dot of this.dots) {
      if (dot.eaten || Math.hypot(dot.x - hx, dot.z - hz) > MAZE.reach) continue;
      dot.eaten = true;
      score(1);
      cues?.emit(dot.big ? "riftBeacon" : "riftDot", dot.x, dot.z);
      if (dot.big) this.fearUntil = t + MAZE.fear;
    }
  }

  private haunt(c: RiftContext, ghost: Ghost): void {
    const { hx, hz, dt, t, cues, score, now } = c;
    if (t < ghost.goneUntil) return;
    const { feared } = this;
    let left = dt * (feared ? MAZE.flees : MAZE.haunts);
    while (left > 0) {
      const goal = this.middle(ghost.to);
      const dx = goal.x - ghost.x;
      const dz = goal.z - ghost.z;
      const d = Math.hypot(dx, dz);
      if (d > left) {
        ghost.x += (dx / d) * left;
        ghost.z += (dz / d) * left;
        ghost.yaw = Math.atan2(dx, dz);
        break;
      }
      ghost.x = goal.x;
      ghost.z = goal.z;
      left -= d + 1e-6;
      const way = this.turn(ghost, feared);
      ghost.from = ghost.to;
      ghost.to = way;
    }
    if (this.thrown || Math.hypot(ghost.x - hx, ghost.z - hz) > MAZE.touch) return;
    if (feared) {
      cues?.emit("riftBite", ghost.x, ghost.z);
      score(MAZE.worth);
      ghost.goneUntil = t + MAZE.gone;
      ghost.from = ghost.to = this.remote();
      Object.assign(ghost, this.middle(ghost.to));
      return;
    }
    cues?.emit("riftCaught", hx, hz);
    this.thrown = { from: { x: hx, z: hz }, to: this.middle(this.remote()), at: now };
  }

  /** Where it goes from the cell it has come to: the first after the hero, the others less and less so. */
  private turn({ id, from, to }: Ghost, feared: boolean): number {
    const { rng } = this.c;
    let best = to;
    let least = Infinity;
    for (let k = 0; k < 4; k++) {
      if (!(this.open[to] & (1 << k))) continue;
      const next = this.next(to, k);
      // Never straight back, unless it is afraid.
      if (next === from && !feared && from !== to) continue;
      const cost = (feared ? -1 : 1) * this.far[next] + rng() * MAZE.whims[id];
      if (cost >= least) continue;
      least = cost;
      best = next;
    }
    return best;
  }

  /** The cell from which it is farthest to the hero and the ghosts. */
  private remote(): number {
    let best = 0;
    let most = -1;
    for (let cell = 0; cell < CELLS; cell++) {
      const { x, z } = this.middle(cell);
      let d = this.far[cell] * CELL;
      for (const g of this.ghosts) d = Math.min(d, 1.5 * Math.hypot(g.x - x, g.z - z));
      if (d <= most) continue;
      most = d;
      best = cell;
    }
    return best;
  }

  private fly(now: number): void {
    const { from, to, at } = this.thrown!;
    const k = Math.min(1, (now - at) / MAZE.fling);
    const { position } = this.c.hero;
    position.x = from.x + (to.x - from.x) * k;
    position.z = from.z + (to.z - from.z) * k;
    if (k >= 1) this.thrown = null;
  }

  /** On to the nearest light, through cells no ghost can be at first; if there is none, away from them. */
  lure({ hx, hz, t }: RiftContext): Spot | null {
    const { cell, open, theirs } = this;
    const hunted = this.feared && this.fear > 0.6;
    const prey = new Set<number>();
    const hunters: number[] = [];
    for (const ghost of this.ghosts) {
      if (t < ghost.goneUntil) continue;
      if (hunted) prey.add(ghost.to);
      else hunters.push(ghost.to, this.cellAt(ghost.x, ghost.z));
    }
    this.measure(hunters, theirs);
    const lit = new Set<number>();
    for (const dot of this.dots) if (!dot.eaten) lit.add(this.cellAt(dot.x, dot.z));
    // Breadth first from here, with the first step on the way to every cell.
    const first = new Int16Array(CELLS).fill(-1);
    const steps = new Int16Array(CELLS);
    const queue = [cell];
    first[cell] = cell;
    let goal = -1;
    for (const at of queue) {
      if (at !== cell && (lit.has(at) || prey.has(at))) {
        goal = at;
        break;
      }
      for (let k = 0; k < 4; k++) {
        const to = open[at] & (1 << k) ? this.next(at, k) : -1;
        if (to < 0 || first[to] >= 0) continue;
        steps[to] = steps[at] + 1;
        if (theirs[to] >= 0 && theirs[to] * PACE <= steps[to] + 0.3) continue;
        first[to] = at === cell ? to : first[at];
        queue.push(to);
      }
    }
    if (goal < 0) goal = queue.reduce((best, at) => (theirs[at] > theirs[best] ? at : best), cell);
    const here = this.middle(cell);
    if (goal === cell) return here;
    const next = this.middle(first[goal]);
    // Through the middle of the gap.
    const across = Math.abs(next.x - here.x) > 0.1 ? Math.abs(hz - here.z) : Math.abs(hx - here.x);
    return across > CELL / 2 - MAZE.near - 0.1 ? here : next;
  }
}
