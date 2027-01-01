import { PETALS, TALES } from "../../../content/tales";
import { around, between, gap, mix, Tide, type Spot, type Story, type TaleContext } from "../story";

export interface PetalStep extends Spot {
  /** When the foot has to be there (the dance's clock), and whether it was (null: not yet). */
  at: number;
  hit: boolean | null;
}

/** The first beat comes so long after the clock has begun (s). */
const BREATH = 2;

/** 花步: one flower after another opens in time with her song; whoever keeps step is untouchable. */
export class Petals implements Story {
  readonly steps: PetalStep[] = [];
  /** The dance's clock, the step that is due, and how many in a row were right. */
  clock = 0;
  due = 0;
  row = 0;
  score = 0;
  /** When the last ring of blades went out (shared clock). */
  ringAt = -Infinity;
  private readonly tide = new Tide(PETALS.rate, PETALS.most, []);

  get bar(): number {
    return 1 - this.due / PETALS.steps;
  }

  get tally(): string {
    return this.row >= 3 ? `${this.score} 步　連 ${this.row}` : `${this.score} 步`;
  }

  start(c: TaleContext): void {
    let [x, z, a] = [0, 0, c.rng() * 6];
    let at = BREATH;
    for (let k = 0; k < PETALS.steps; k++) {
      const u = k / (PETALS.steps - 1);
      const long = mix(PETALS.apart, u);
      // On in a winding way, and back toward the middle before the edge.
      a += between(c.rng, -1.15, 1.15);
      if (Math.hypot(x + Math.cos(a) * long, z + Math.sin(a) * long) > PETALS.field) a = Math.atan2(-z, -x);
      x += Math.cos(a) * long;
      z += Math.sin(a) * long;
      this.steps.push({ x, z, at, hit: null });
      // Every eighth she holds her breath for a beat.
      at += mix(PETALS.beat, u) * (k % 8 === 7 ? 2 : 1);
    }
  }

  step(c: TaleContext): void {
    if (c.t < 0) return;
    this.clock = c.t;
    this.tide.flow(c, () => around(c.rng, c.hx, c.hz, PETALS.from));
    const step = this.steps[this.due];
    if (!step || this.clock < step.at) return;
    step.hit = gap(c.hx, c.hz, step) < PETALS.near;
    this.due++;
    if (step.hit) this.right(c, step);
    else {
      this.row = 0;
      c.cues?.emit("petalMissed", step.x, step.z);
    }
    if (this.due >= PETALS.steps) c.end(this.score >= TALES.dancer.marks[0]);
  }

  private right(c: TaleContext, { x, z }: Spot): void {
    this.score++;
    this.row++;
    c.cues?.emit("petalStep", x, z, 0, this.row);
    // A step in time is never where the blow falls.
    c.blast(x, z, 1.7, 0.8);
    c.hero.heal(c.hero.maxHp * 0.006);
    if (this.row % PETALS.ring > 0) return;
    this.ringAt = c.now;
    c.blast(c.hx, c.hz, PETALS.reach, PETALS.might);
    c.cues?.emit("petalRing", c.hx, c.hz, 0, this.row);
  }

  late(c: TaleContext): void {
    c.end(this.score >= TALES.dancer.marks[0]);
  }

  lure(): Spot | null {
    return this.steps[this.due] ?? null;
  }
}
