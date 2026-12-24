/**
 * 亡者大軍, the lich king's trait: of the common crowd that falls near him, every so many gets up again
 * and fights for him, until it bursts. Damage is in what a common enemy has in HP at that minute.
 */
export const RISEN = {
  /** One rises for every so many that fall within `reach` (m) of him. */
  every: 6,
  reach: 9,
  /** In 通天塔 nobody falls but bosses: there one climbs out of the floor every so many seconds. */
  bones: 1.4,
  /** So many at once, one more for every so many levels, and never more than there is room for. */
  most: 8,
  levels: 4,
  room: 20,
  /** Seconds to climb out of the ground, and that it lasts, the climb included. */
  climb: 0.6,
  seconds: 10,
  /** It looks for prey this far (m), strikes from this near, and runs this fast (m/s). */
  sight: 8,
  near: 0.55,
  speed: 4.4,
  /** They keep this far apart (m); without prey they come along, this far from him. */
  apart: 0.95,
  beside: 2.2,
  /** Left behind farther than this (m), it bursts where it is: its place is needed beside him. */
  leash: 11,
  /** Seconds between its blows, what one takes off, and how much more elites and bosses feel it. */
  pace: 0.7,
  damage: 0.4,
  big: 1.5,
  /** Enemies this near turn on it instead of on him (m). */
  lure: 1.9,
  /** Whoever stands within `grip` (m) of it wears it down: so much of its time per second, each. */
  grip: 1,
  wear: 0.12,
  /** Its time is up: it bursts, and tears at whoever stands about. */
  burst: { radius: 1.7, damage: 0.5, shove: 3 },
} as const;

/** How many of them stand at once at level `level`. */
export function risenMost(level: number): number {
  return Math.min(RISEN.room, RISEN.most + Math.floor(level / RISEN.levels));
}
