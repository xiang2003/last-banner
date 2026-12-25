/** 古森之主: a year goes by while he fights, a season for every quarter of his HP. */
export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];

/** What stands by his health bar, the line across the screen, and the season's colour on the ground. */
export const SEASON_DEFS: Readonly<Record<Season, { name: string; line: string; color: number }>> = {
  spring: { name: "春生", line: "春：幼樹為他療傷，把它們踏倒", color: 0x8ad860 },
  summer: { name: "夏炎", line: "夏：烈日當空，躲進樹冠的影子", color: 0xffd060 },
  autumn: { name: "秋落", line: "秋：落葉成陣，從空隙穿過去", color: 0xf09040 },
  winter: { name: "冬藏", line: "冬：冰根循著腳步而來，別停下", color: 0xa8dcff },
};

export const GROVE = {
  keepDistance: 5.5,
  /** Turning the year takes so long (s); meanwhile nothing can hurt him, and no season is skipped. */
  turn: 1.3,
  castTime: 0.9,
  /** Before his ultimate he begins nothing new for so long (s). */
  hush: 1.2,
  /**
   * Saplings sprout in a ring round him (m) and stand after `grows` seconds; the hero's foot (m) ends them. In
   * spring each gives him back this share of his HP a second, `gives` at the most. A few more come with every
   * other season: they are all that his ultimate spares.
   */
  saplings: {
    ring: 6,
    few: 3,
    most: 9,
    radius: 3.8,
    grows: 0.9,
    foot: 0.85,
    every: 9,
    heals: 0.004,
    gives: 0.02,
  },
  /** Thorns (spring, summer): so many lines, `fan` radians from the first to the last. */
  thorns: { every: 3.4, count: 3, fan: 0.9, warn: 1, length: 14, width: 0.9, damage: 20 },
  /** Summer: beams of light circle the hero at `near` to `far` metres, at `pace` m/s. */
  beams: { count: 3, radius: 1.5, near: 0.8, far: 3.8, pace: 2.6 },
  /** …and every so often it is noon: a crown's shadow goes over the field, then all else burns. */
  noon: { every: 8, shade: 1.8, lasts: 4, radius: 16, shadow: 2.7, pace: 1.8, from: 3.2 },
  /** The light's fire, in burn stacks (a boss's: it can kill). */
  burn: { beam: 1, noon: 2 },
  /** Autumn: rows of leaves from changing sides, `apart` metres from leaf to leaf, with gaps in them. */
  gusts: {
    every: 3.6,
    warn: 1.2,
    leaves: 19,
    apart: 0.95,
    gaps: 2,
    gap: 3,
    rows: 2,
    after: 0.4,
    from: 12.5,
    speed: 7.5,
    damage: 11,
    calls: 14,
    foresters: 6,
  },
  /** Winter: a root runs after the hero for `hunts` seconds, stops, and bursts out of the ground. */
  roots: { every: 2.1, hunts: 1.5, pace: 6.5, stops: 0.8, radius: 1.8, damage: 22 },
  /** …through ground so cold that everybody walks slower; every so many roots, a fan of ice. */
  frost: { slow: 0.86, radius: 18, fanEvery: 3, count: 5, fan: 1.5 },
  /** 萬木歸根: everything within `radius` but these circles; with no sapling near enough, a last one sprouts. */
  ultimate: { radius: 15, circle: 2.2, within: 7.5, last: 6.2 },
  treelings: 4,
} as const;
