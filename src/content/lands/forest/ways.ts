/** 千年古森: how its crowd moves (game/enemies/forest). What their attacks do is in crowd.ts. */

/** 林地斥候: hit and run. */
export const FORESTER = {
  /** So many cut at the same time; the others go round and look again after `wait` (s). */
  atOnce: 4,
  wait: 0.5,
  /** How far to the side of the hero it heads (radians), and from how far on it comes straight (m). */
  flank: 0.85,
  straight: 13,
  /** After a cut it springs back so far (m) in so long (s), and goes round between these (m). */
  spring: 3,
  air: 0.36,
  near: 2.5,
  far: 3.6,
  /** Not all of them wait equally long before the next cut (s, times 0–4). */
  uneven: 0.25,
  /** It is hard to make out farther off than this (m); this near the grass gives it away, every so often (s). */
  shows: 4.4,
  stirs: 9,
  stirsEvery: 0.9,
} as const;

/** 樹苗: harmless until it has lived so long. */
export const TREELING = {
  /** It takes root after so long (s), not all at the same moment (s, times 0–7), if the hero is this near (m). */
  after: 20,
  uneven: 0.6,
  near: 16,
  /** Growing takes so long (s); no more than so many stand there as trees. */
  takes: 1.4,
  most: 5,
  /** The tree: how large, how tough and how fast it is next to the sapling. */
  size: 2,
  tougher: 3,
  pace: 0.62,
  /** So many sweep at the same time. */
  atOnce: 3,
} as const;

/** What a sapling leaves behind where it is slain. */
export const THORNS = {
  seconds: 4.5,
  /** How wide (m): a sapling's, a tree's. */
  radius: 1.25,
  wide: 1.9,
  /** The hero's speed in it; the crowd is slowed as by frost, looked after this often (s). */
  slow: 0.7,
  every: 0.25,
  /** No more than so many, and none within this of another (m). */
  most: 5,
  apart: 1.2,
} as const;

/** 鹿角弓手: three arrows with room to stand between them, and every third time a crescent behind the hero. */
export const ANTLER = {
  /** So many aim at the same time. */
  atOnce: 4,
  /** Between volleys it goes round the hero no farther out than this share of its range. */
  keeps: 0.85,
  /** With the hero nearer than this (m) it bounds back so far (m) in so long (s), at most this often (s). */
  shy: 4.2,
  bound: 3.6,
  air: 0.5,
  rest: 4.5,
} as const;

/** 葉語者: its leaves take the blows for somebody else. */
export const SEER = {
  /** Leaves it gives, to whom within this (m); it stays so far behind them (m). */
  leaves: 3,
  reach: 7,
  behind: 2.2,
  /** How long it whispers (s), and how often it looks for somebody (s). */
  casts: 0.8,
  looks: 0.6,
  /** Alone it keeps this far from the hero (m). */
  distance: 6.2,
  /** So many throw at the same time. */
  atOnce: 3,
} as const;

/** 牡鹿騎兵: three abreast. */
export const STAG = {
  riders: 3,
  /** How far apart they ride, and come down (m). */
  apart: 1.55,
  /** Who has fallen behind the others rides so much faster. */
  catchUp: 1.35,
  /** Not nearer than this (m): from right beside the hero nobody leaps. */
  least: 3,
  /** Until the next leap they ride out again and go round between these (m). */
  near: 5,
  far: 7.5,
  /** So many leap at the same time. */
  atOnce: 6,
  /** They need so long to turn round (s). */
  turns: 1,
  /** Turf flies up under the herd this often (s), this near the hero (m). */
  treads: 0.3,
  seen: 14,
} as const;

/** 遠古樹人: at this share of its HP so many saplings fall out of its crown, so far off (m). */
export const CROWN = { at: 0.5, saplings: 2, off: 2.8, air: 0.7 } as const;
