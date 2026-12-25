/** 風琴師's playing: five strings laid over the field, and her song between two figures. */
export const STRINGS = {
  /** Seconds of song before her first figure, and between two. */
  first: 2.4,
  every: 4.4,
  /** She plays when the hero is this near, and keeps this far from them (m). */
  reach: 12,
  keepDistance: 7,
  /**
   * The strings lie side by side, `apart` metres, the middle one through the hero: too close together to stand
   * between two of them, so the way out is over one that has just sounded.
   */
  count: 5,
  apart: 1.9,
  length: 22,
  width: 0.5,
  damage: 14,
  /** The first sounds after `warn` seconds, and each next one a `beat` later. */
  warn: 1.3,
  beat: 0.4,
  /** From this HP share on she also plays from both sides inwards, two strings at a time. */
  chordsAt: 0.5,
  /** Her song: the crowd this near her (m) runs so many times as fast, as long as it hears her. */
  song: { radius: 8, haste: 1.25, tick: 0.5, lasts: 0.9 },
  /** Losing this share of her HP while she plays, a string snaps: she is silent for so long (s). */
  snaps: 0.12,
  silent: 4.5,
} as const;
