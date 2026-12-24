import { GATES } from "../../content/rifts";
import type { Heading } from "../EnemySwarm";
import { each, TAU, type RiftContext, type Spot, type World } from "./world";

/** One of the eight. */
export interface Gate extends Spot {
  /** Which way from the middle it stands (radians), and how far out: 1 is on the oval. */
  a: number;
  far: number;
  /** The move it is making: from where to where, and on which side it passes the others. */
  from: number;
  to: number;
  side: number;
}

/** The signs are up; they lie face down and the gates change places; go!; it was the wrong one; through. */
type Phase = "show" | "move" | "open" | "told" | "broken";

const EIGHTH = TAU / GATES.count;
const smooth = (u: number) => u * u * (3 - 2 * u);

/**
 * 八陣圖: eight gates stand round the hero, and one of them is the way out. They show which, turn their
 * signs over and change places; then the ring of soldiers behind them closes in, and one had better know
 * where to run. Behind the gate of life the formation falls, and the next one rises round the hero.
 */
export class Gates implements World {
  readonly gates: Gate[] = Array.from({ length: GATES.count }, () => ({
    x: 0,
    z: 0,
    a: 0,
    far: 1,
    from: 0,
    to: 0,
    side: 0,
  }));
  /** Which of them is the gate of life, and which one the hero ran into (-1: none yet). */
  right = 0;
  chosen = -1;
  phase: Phase = "show";
  /** When that began. */
  since = 0;
  /** The middle of the formation. */
  x = 0;
  z = 0;
  /** How many of them the hero has broken. */
  broken = 0;
  /** The moves of this formation: all, and those to come; and how long one takes (s). */
  moves = 0;
  private left = 0;
  private lasts = 0;
  /** Where somebody thinks it is who has watched as well as most do. */
  private guess = 0;
  /** How far from the middle the hero was when it went wrong (m). */
  private thrown = 0;
  private spin = 1;
  private readonly ranks: number[] = [];

  start(c: RiftContext): void {
    this.raise(c, c.hx, c.hz);
  }

  update(c: RiftContext): void {
    const t = c.now - this.since;
    if (this.phase === "show" && t >= GATES.shows + GATES.turns) this.next(c);
    else if (this.phase === "move") {
      this.slide(Math.min(1, t / this.lasts));
      if (t >= this.lasts) this.next(c);
    } else if (this.phase === "open") this.run(c, t);
    else if (this.phase === "told" && t >= GATES.told) this.raise(c, this.x, this.z);
    else if (this.phase === "broken") {
      this.fall(c, Math.min(1, t / GATES.breaks));
      if (t >= GATES.breaks) this.raise(c, c.hx, c.hz);
    }
    if (this.phase !== "open" && this.phase !== "broken") this.hold(c, c.now - this.since);
  }

  /** A new formation with its middle at (x, z). */
  private raise(c: RiftContext, x: number, z: number): void {
    const { first, more, most } = GATES.moves;
    this.x = x;
    this.z = z;
    this.phase = "show";
    this.since = c.now;
    this.chosen = -1;
    this.right = Math.floor(c.rng() * GATES.count);
    this.spin = -this.spin;
    this.moves = this.left = Math.min(most, Math.floor(first + more * this.broken));
    this.lasts = Math.max(GATES.move.least, GATES.move.first - GATES.move.less * this.broken);
    this.gates.forEach((gate, k) => {
      gate.a = (k + 0.5) * EIGHTH;
      gate.far = 1;
      this.put(gate);
    });
    this.muster(c);
  }

  private put(gate: Gate): void {
    gate.x = this.x + Math.cos(gate.a) * GATES.across * gate.far;
    gate.z = this.z + Math.sin(gate.a) * GATES.along * gate.far;
  }

  /** Two ranks of soldiers leap into their places behind the gates (whoever stands there already, back). */
  private muster({ swarm, rng, crowd }: RiftContext): void {
    for (let n = 0; n < GATES.rows * GATES.row; n++) {
      const row = Math.floor(n / GATES.row);
      const a = ((n % GATES.row) + row / 2) * (TAU / GATES.row);
      const off = GATES.behind + row * GATES.apart;
      const x = Math.cos(a) * (GATES.across + off);
      const z = Math.sin(a) * (GATES.along + off);
      let i = this.ranks[n] ? swarm.indexOf(this.ranks[n]) : -1;
      if (i < 0 || !swarm.isAlive(i)) {
        const kind = crowd[Math.floor(rng() * crowd.length)];
        i = swarm.spawnAt(this.x + x * GATES.from, this.z + z * GATES.from, 1, kind, this.x, this.z);
        if (i < 0) return;
        this.ranks[n] = swarm.uid[i];
        swarm.shade[i] = 1;
        // All of them reach the middle at the same moment.
        swarm.hasten(i, Math.hypot(x, z) / GATES.closes / swarm.speedOf(i));
      }
      swarm.toss(i, this.x + x, this.z + z, GATES.leap, 0);
    }
  }

  /** The next move, or there is none left: they stand open. */
  private next(c: RiftContext): void {
    this.since = c.now;
    if (this.left > 0) {
      this.phase = "move";
      this.plan(c);
      this.left--;
      c.cues?.emit("riftSlide", this.x, this.z);
      return;
    }
    this.phase = "open";
    this.guess = this.right;
    if (c.rng() >= GATES.sees ** this.moves)
      this.guess = (this.right + 1 + Math.floor(c.rng() * (GATES.count - 1))) % GATES.count;
    c.cues?.emit("riftGong", this.x, this.z, GATES.along);
  }

  /** Who goes where. The first move is always one of the gate of life. */
  private plan({ rng }: RiftContext): void {
    for (const gate of this.gates) {
      gate.from = gate.to = gate.a;
      gate.side = 0;
    }
    const first = this.left === this.moves;
    if (!first && this.broken >= GATES.wheels && rng() < 0.4) {
      const turns = (2 + Math.floor(rng() * 2)) * (rng() < 0.5 ? -1 : 1);
      for (const gate of this.gates) gate.to = gate.from + turns * EIGHTH;
      return;
    }
    const one = first || rng() < 0.6 ? this.right : Math.floor(rng() * GATES.count);
    this.swap(one, rng);
    if (this.broken < GATES.pairs) return;
    const idle = this.gates.map((_, k) => k).filter((k) => this.gates[k].side === 0);
    this.swap(idle[Math.floor(rng() * idle.length)], rng);
  }

  /** Gate `k` changes places with one of those near it that stand still. */
  private swap(k: number, rng: () => number): void {
    const one = this.gates[k];
    /** How many places from it to `other`, the short way round. */
    const steps = (other: Gate) => {
      const n = Math.round((other.from - one.from) / EIGHTH);
      return ((((n + 4) % 8) + 8) % 8) - 4;
    };
    const near = this.gates.filter(
      (gate) => gate !== one && gate.side === 0 && Math.abs(steps(gate)) <= GATES.reach,
    );
    if (near.length === 0) return;
    const other = near[Math.floor(rng() * near.length)];
    const n = steps(other);
    one.to = one.from + n * EIGHTH;
    other.to = other.from - n * EIGHTH;
    one.side = rng() < 0.5 ? -1 : 1;
    other.side = -one.side;
  }

  private slide(u: number): void {
    const k = smooth(u);
    for (const gate of this.gates) {
      gate.a = gate.from + (gate.to - gate.from) * k;
      gate.far = 1 + gate.side * GATES.swings * Math.sin(Math.PI * k);
      this.put(gate);
    }
  }

  /** Until they open nobody leaves the middle; whoever was wrong is thrown back there. */
  private hold(c: RiftContext, t: number): void {
    const back = this.phase === "told" ? this.thrown * (1 - (2 * t) / GATES.told) : 0;
    this.keep(c, 1, 1, Math.max(GATES.held, back));
  }

  /** The hero stays within `most` of the middle, on an oval of these proportions. */
  private keep(c: RiftContext, across: number, along: number, most: number): void {
    const { position } = c.hero;
    const dx = position.x - this.x;
    const dz = position.z - this.z;
    const d = Math.hypot(dx / across, dz / along);
    if (d > most) {
      position.x = this.x + (dx * most) / d;
      position.z = this.z + (dz * most) / d;
    }
    c.hx = position.x;
    c.hz = position.z;
  }

  private run(c: RiftContext, t: number): void {
    const { hx, hz, now, cues, score } = c;
    const k = this.gates.findIndex((gate) => Math.hypot(gate.x - hx, gate.z - hz) < GATES.mouth);
    if (k === this.right) {
      this.phase = "broken";
      this.since = now;
      this.chosen = k;
      this.broken++;
      cues?.emit("riftBreak", this.gates[k].x, this.gates[k].z, 1, this.broken);
      score(1);
      return;
    }
    if (k >= 0 || t >= GATES.closes) {
      this.phase = "told";
      this.since = now;
      this.chosen = k;
      this.thrown = Math.hypot(hx - this.x, hz - this.z);
      cues?.emit("riftShut", hx, hz);
      return;
    }
    // There is no way out between them.
    this.keep(c, GATES.across, GATES.along, GATES.wall);
  }

  /** From the gate of life on, one after another, they fall. */
  private fall({ swarm }: RiftContext, u: number): void {
    const { x, z } = this.gates[this.chosen];
    const reach = u >= 1 ? Infinity : GATES.wave * u * u;
    each(swarm, (i) => {
      if (Math.hypot(swarm.x[i] - x, swarm.z[i] - z) <= reach) swarm.damage(i, 1e9, x, z);
    });
  }

  heading(_: number, way: Heading): void {
    if (this.phase === "open") return;
    // Round and round behind the gates, until they stand open.
    const { x, z } = way;
    way.x = -z * GATES.drift * this.spin;
    way.z = x * GATES.drift * this.spin;
  }

  lure({ now }: RiftContext): Spot {
    const { phase, gates, guess, chosen } = this;
    if (phase === "open" && now - this.since >= GATES.blink) return gates[guess];
    if (phase !== "broken") return { x: this.x, z: this.z };
    // On through it.
    const { x, z } = gates[chosen];
    return { x: 2 * x - this.x, z: 2 * z - this.z };
  }
}
