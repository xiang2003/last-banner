import { seededRng, shuffled, type Rng } from "../util/rng";

export interface ScheduleTimes {
  /** The run's seconds of the first ones, give or take `jitter`. */
  readonly at: readonly number[];
  readonly jitter: number;
  /** Endless mode: after those, one this often, give or take `everyJitter`. */
  readonly every: number;
  readonly everyJitter: number;
}

/**
 * What comes over a run and when, from its seed alone: the daily challenge is the same for everyone.
 * None comes twice before all have come.
 */
export class Schedule<T> {
  /** The next one, and the run's second it begins (Infinity: none is left). */
  id: T;
  at = 0;
  private readonly rng: Rng;
  private bag: T[];
  private turn = 0;

  constructor(
    seed: number,
    private readonly ids: readonly T[],
    private readonly times: ScheduleTimes,
    private readonly endless = false,
  ) {
    this.rng = seededRng(seed);
    this.bag = shuffled(ids, this.rng);
    this.id = this.bag.pop()!;
    this.at = this.when();
  }

  /** On to the one after. */
  advance(): void {
    this.turn++;
    if (this.bag.length === 0) {
      this.bag = shuffled(this.ids, this.rng);
      // The last of one round is not the first of the next.
      if (this.bag.length > 1 && this.bag.at(-1) === this.id) this.bag.unshift(this.bag.pop()!);
    }
    this.id = this.bag.pop()!;
    this.at = this.when();
  }

  private when(): number {
    const { turn, times } = this;
    const shift = (most: number) => (this.rng() * 2 - 1) * most;
    if (turn < times.at.length) return times.at[turn] + shift(times.jitter);
    if (!this.endless) return Infinity;
    return times.at.at(-1)! + (turn - times.at.length + 1) * times.every + shift(times.everyJitter);
  }
}
