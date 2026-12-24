import { OMEN, OMEN_IDS, type OmenId } from "../../content/omens";
import { Schedule } from "../Schedule";

/** Whether an omen that begins at `at` runs into (or right after) a boss that arrives at `boss`. */
export function clashes(at: number, boss: number): boolean {
  return at + OMEN.seconds > boss - OMEN.clear && at - OMEN.lead < boss + OMEN.clear;
}

/** Which omens a run sees and when. */
export class OmenSchedule extends Schedule<OmenId> {
  constructor(
    seed: number,
    /** Endless mode: they go on after the ten minutes. */
    endless = false,
    ids: readonly OmenId[] = OMEN_IDS,
    /** When those of the ten minutes begin. */
    at: readonly number[] = OMEN.at,
  ) {
    super(seed, ids, { ...OMEN, at }, endless);
  }

  /** Put it off until after a boss that would come in the middle of it. */
  avoid(boss: number): void {
    if (clashes(this.at, boss)) this.at = boss + OMEN.clear + OMEN.lead;
  }
}
