import { OMEN, OMEN_IDS, type OmenId } from "../../content/omens";
import { seededRng, shuffled, type Rng } from "../../util/rng";

/** Whether an omen that begins at `at` runs into (or right after) a boss that arrives at `boss`. */
export function clashes(at: number, boss: number): boolean {
  return at + OMEN.seconds > boss - OMEN.clear && at - OMEN.lead < boss + OMEN.clear;
}

/**
 * Which omens a run sees and when, from its seed alone: the daily challenge is the same for everyone.
 * None comes twice before all have come.
 */
export class OmenSchedule {
  /** The next omen, and the run's second it begins (Infinity: none is left). */
  id: OmenId;
  at = 0;
  private readonly rng: Rng;
  private bag: OmenId[];
  private turn = 0;

  constructor(
    seed: number,
    /** Endless mode: they go on after the ten minutes. */
    private readonly endless = false,
    private readonly ids: readonly OmenId[] = OMEN_IDS,
    /** When those of the ten minutes begin. */
    private readonly times: readonly number[] = OMEN.at,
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

  /** Put it off until after a boss that would come in the middle of it. */
  avoid(boss: number): void {
    if (clashes(this.at, boss)) this.at = boss + OMEN.clear + OMEN.lead;
  }

  private when(): number {
    const { turn } = this;
    const shift = (most: number) => (this.rng() * 2 - 1) * most;
    const { times } = this;
    if (turn < times.length) return times[turn] + shift(OMEN.jitter);
    if (!this.endless) return Infinity;
    return times.at(-1)! + (turn - times.length + 1) * OMEN.every + shift(OMEN.everyJitter);
  }
}
