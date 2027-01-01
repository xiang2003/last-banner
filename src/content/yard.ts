/** 練武場: a yard to try things out in. Nothing counts there, and nobody gets hurt. */
export const YARD_NAME = "練武場";

export const YARD = {
  /** The enemies are as tough as so many minutes into a run. */
  minute: 5,
  /** Wounds are felt, and close again so fast (share of the hero's life a second). */
  mends: 0.3,
  /** So many of the common ones at a time; of the great ones one, or a few elites. */
  crowds: [1, 12, 40],
  elites: 4,
  /** Men of straw stand in rows before the hero: how far off the first, and how far apart (m). */
  straw: { off: 3.1, gap: 1.25, across: 6 },
  /** Live ones come from so far away (m), and the next a moment after one has fallen (s). */
  live: { off: 9, every: 0.25 },
} as const;
