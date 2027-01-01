import { STRINGS } from "../../../content/tales";
import type { Heading } from "../../EnemySwarm";
import { around, each, gap, mix, TAU, Tide, type Spot, type Story, type TaleContext } from "../story";

/** shows: the stones play it; plays: it is the hero's turn; rests: a breath between two tunes. */
export type StringPhase = "shows" | "plays" | "rests";

const REST = 1.5;
const AGAIN = 0.8;
/** So long after they have fallen asleep they are gone (s). */
const FADES = 2.6;

/** 五弦: five stones play a tune, longer every time; whoever walks it back puts the beasts to sleep. */
export class Strings implements Story {
  /** (Nobody hurts her: they only cannot sleep.) */
  readonly tame = true;
  /** All of them are to be seen at once (a little lower than the middle: above, there is the count). */
  readonly eye: Spot = { x: 0, z: -0.8 };
  readonly stones: Spot[] = [];
  phase: StringPhase = "rests";
  /** The tune, how far it has been shown, and how far it has been walked. */
  tune: number[] = [];
  shown = 0;
  walked = 0;
  /** Which stone sounds, and when it began to (shared clock). */
  sounds = -1;
  soundAt = -Infinity;
  score = 0;
  private wait = REST;
  private on = -1;
  private slipped = false;
  private readonly sleepers = new Map<number, number>();
  private readonly tide = new Tide(STRINGS.rate, STRINGS.most, [0.45, 0.8]);

  get length(): number {
    return Math.min(STRINGS.longest, STRINGS.first + Math.max(0, this.score - STRINGS.first + 1));
  }

  get tally(): string {
    if (this.phase === "plays") return `${this.walked}/${this.tune.length}　照著走`;
    return this.phase === "shows" ? "仔細聽…" : `最長 ${this.score} 個音`;
  }

  start(): void {
    for (let k = 0; k < STRINGS.stones; k++) {
      const a = -Math.PI / 2 + (k * TAU) / STRINGS.stones;
      this.stones.push({ x: Math.cos(a) * STRINGS.apart, z: Math.sin(a) * STRINGS.apart });
    }
  }

  step(c: TaleContext): void {
    if (c.t < 0) return;
    this.tide.flow(c, () => around(c.rng, 0, 0, STRINGS.from));
    this.fade(c);
    this.nuzzle(c);
    this.wait -= c.dt;
    const on = this.stones.findIndex((stone) => gap(c.hx, c.hz, stone) < STRINGS.near);
    if (this.phase === "rests" && this.wait <= 0) this.begin(c);
    else if (this.phase === "shows" && this.wait <= 0) this.show(c);
    else if (this.phase === "plays" && on >= 0 && on !== this.on) this.touch(c, on);
    this.on = on;
  }

  /** A new tune; the old one once more after a slip. */
  private begin(c: TaleContext): void {
    if (!this.slipped) {
      this.tune = [];
      // (Never the same stone twice in a row: one would have to step off it and on again.)
      while (this.tune.length < this.length) {
        const next = Math.floor(c.rng() * STRINGS.stones);
        if (next !== this.tune.at(-1)) this.tune.push(next);
      }
    }
    this.slipped = false;
    this.phase = "shows";
    this.shown = this.walked = 0;
    this.wait = 0;
  }

  private show(c: TaleContext): void {
    if (this.shown >= this.tune.length) {
      this.phase = "plays";
      return;
    }
    this.sound(c, this.tune[this.shown]);
    this.shown++;
    this.wait = mix(STRINGS.tone, (this.tune.length - STRINGS.first) / 7) + STRINGS.gap;
  }

  private sound(c: TaleContext, k: number): void {
    this.sounds = k;
    this.soundAt = c.now;
    c.cues?.emit("stoneTone", this.stones[k].x, this.stones[k].z, 0, k);
  }

  private touch(c: TaleContext, k: number): void {
    if (k !== this.tune[this.walked]) {
      // (Whoever still stands on the stone the last tune ended with has touched nothing.)
      if (this.walked === 0) return;
      this.slipped = true;
      this.phase = "rests";
      this.wait = AGAIN;
      c.cues?.emit("stoneWrong", this.stones[k].x, this.stones[k].z);
      return;
    }
    this.sound(c, k);
    this.walked++;
    if (this.walked < this.tune.length) return;
    this.score = this.tune.length;
    this.phase = "rests";
    this.wait = REST;
    c.cues?.emit("tuneDone", 0, 0, 0, this.score);
    each(c.swarm, (i) => {
      if (Math.hypot(c.swarm.x[i], c.swarm.z[i]) > STRINGS.reach) return;
      c.swarm.lull(i, c.now + STRINGS.sleep);
      this.sleepers.set(c.swarm.uid[i], c.now + FADES);
    });
    if (this.score >= STRINGS.longest) c.end(true);
  }

  /** One has come up to her: the tune is gone, and whoever is near jumps at the noise. */
  private nuzzle(c: TaleContext): void {
    const { swarm } = c;
    const awake = (i: number) => !this.sleepers.has(swarm.uid[i]);
    let touched = false;
    each(swarm, (i) => {
      if (awake(i) && Math.hypot(swarm.x[i] - c.hx, swarm.z[i] - c.hz) < STRINGS.touch) touched = true;
    });
    if (!touched) return;
    each(swarm, (i) => {
      if (awake(i) && Math.hypot(swarm.x[i] - c.hx, swarm.z[i] - c.hz) < STRINGS.scares) swarm.dismiss(i);
    });
    c.cues?.emit("stoneWrong", c.hx, c.hz, 0, 1);
    if (this.phase === "rests") return;
    this.slipped = true;
    this.phase = "rests";
    this.wait = AGAIN;
  }

  /** They sleep on somewhere else. */
  private fade(c: TaleContext): void {
    if (this.sleepers.size === 0) return;
    each(c.swarm, (i) => {
      const until = this.sleepers.get(c.swarm.uid[i]);
      if (until === undefined || c.now < until) return;
      this.sleepers.delete(c.swarm.uid[i]);
      c.swarm.dismiss(i);
    });
  }

  /** They come slowly: they are so tired. */
  heading(_i: number, way: Heading): void {
    way.x *= STRINGS.slow;
    way.z *= STRINGS.slow;
  }

  confine({ hero }: TaleContext): void {
    const { position } = hero;
    const r = Math.hypot(position.x, position.z);
    const field = STRINGS.apart + 3.5;
    if (r <= field) return;
    position.x *= field / r;
    position.z *= field / r;
  }

  lure(c: TaleContext): Spot | null {
    if (this.phase !== "plays") return { x: 0, z: 0 };
    const to = this.stones[this.tune[this.walked]];
    // (Round the middle, so as not to step on another on the way.)
    const d = gap(c.hx, c.hz, to);
    const inner = Math.hypot(c.hx, c.hz);
    return d > 5 && inner > STRINGS.apart - 2.2 ? { x: c.hx * 0.35, z: c.hz * 0.35 } : to;
  }
}
