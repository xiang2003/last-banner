import type { Cost } from "./gear";
import type { MountId } from "./mounts";

/**
 * 馴獸師: the camp's second resident. He tames giants that have been ridden once, and one of them goes
 * along: when the hero is nearly down it comes running, over whoever is in its way, and carries them out.
 * How well it does that is his level, the same for all five. The rules are in game/mounts/Mounts.
 */
export const STABLE = {
  /** What taming one costs. (塔心 comes from 通天塔 and hard bounties: being
   * saved once wins about every second run that would have been lost.) */
  tame: { merit: 500, iron: 40, core: 1 } as Cost,
  /** What he asks for each level after the first. */
  levels: [
    { merit: 800, iron: 50, core: 1 },
    { merit: 1500, iron: 100, core: 2 },
    { merit: 3000, iron: 180, core: 4 },
    { merit: 5000, iron: 280, core: 7 },
  ] as readonly Cost[],
  /** By his level: how long it carries the hero (s), … */
  seconds: [4, 5, 6, 8, 10],
  /** … under which share of their HP it comes, … */
  below: [0.2, 0.2, 0.25, 0.25, 0.3],
  /** … and how often in a run, at the earliest so long after the last time (s). */
  times: [1, 1, 1, 1, 2],
  rest: 180,
  /** It sets out so far from the hero (m) and runs so fast (m/s). */
  from: 15,
  pace: 15,
  /** Until it is there, its roar holds whoever is this near the hero (m). */
  roar: 4.5,
} as const;

export const STABLE_TOP = STABLE.levels.length + 1;

/** The giant that goes along, and how well it has been trained. */
export interface Steed {
  id: MountId;
  level: number;
}

/** What a tamed giant does when he is at `level`: when it comes, how long it carries the hero, how often. */
export function steedLines(level: number): { below: string; seconds: string; times: string } {
  const k = level - 1;
  return {
    below: `${Math.round(STABLE.below[k] * 100)}%`,
    seconds: `${STABLE.seconds[k]} 秒`,
    times: `${STABLE.times[k]} 次`,
  };
}
