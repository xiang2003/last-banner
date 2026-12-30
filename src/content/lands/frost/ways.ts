/** 霜嶺雪原: how its crowd moves and strikes (game/enemies/frost). Numbers of one blow alone are in crowd.ts. */

/** 霜原獸兵: five behind one of them. While he lives they are quicker, and a shove hardly moves them. */
export const WEDGE = {
  size: 5,
  /** Out of sight (farther off than this, m, also on a wide screen) the first waits so long (s) for the others. */
  far: 12,
  waits: 4,
  /** Whoever is called up in sight falls in with a leader this near (m), if he has room. */
  near: 6,
  haste: 1.2,
  /** Each row walks so far behind the one before it and so much farther out (m). */
  back: 0.95,
  aside: 0.85,
  /** How fast the wedge turns (radians a second), and how much faster whoever fell behind walks. */
  turns: 1.6,
  catchUp: 1.7,
  /** So near the hero (m) everybody goes for them himself. */
  breaks: 4,
  /** The leader: how large, how tough. */
  size1: 1.18,
  tougher: 2,
  /** Without him they falter for so long (s). */
  falter: 0.8,
  /** So many strike at the same time. */
  atOnce: 3,
} as const;

/** 矮人礦工: under the snow to the hero, up beside them pick first, and dazed. */
export const DIG = {
  /** Between these distances (m) he digs himself in, which takes so long (s). */
  from: 4,
  to: 14,
  takes: 0.7,
  /** The mound runs so fast (m/s), slower than the hero, and no longer than so long (s). */
  speed: 4,
  longest: 5.5,
  /** He comes up this far beside them (m). */
  beside: 1.1,
  warn: 0.95,
  radius: 1.5,
  damage: 8,
  dazed: 1.1,
  every: 8,
  atOnce: 3,
} as const;

/**
 * 霜斧手: while he waits he glides aside over the ice every so often (s), so far in so long (m, s). He stands
 * off at this share of his reach, and so many throw at the same time.
 */
export const SKATE = { every: 2, far: 2.2, takes: 0.6, keeps: 0.72, atOnce: 3 } as const;

/**
 * 霜語薩滿: walks round the hero between these distances (m), and does one after the other. Whom he cannot get
 * near for so long (s) he walls off again; so many are at it at the same time.
 */
export const SHAMAN = { near: 3.2, far: 4.6, waits: 3.5, atOnce: 2 } as const;

/** A wall of ice behind the hero: standing where it rises hurts, and so does walking into a block of it. */
export const WALL = {
  reach: 9,
  least: 2.2,
  takes: 1,
  behind: 2.5,
  blocks: 5,
  apart: 0.95,
  /** How wide a block is (m, from its middle). */
  radius: 0.5,
  damage: 8,
  shards: 5,
  stands: 5.5,
  /** Whoever breaks one is slowed to this share of their speed for so long (s). */
  chill: 0.5,
  chilled: 1,
  every: 2.6,
} as const;

/** A breath of cold that turns after the hero, but slowly. */
export const BREATH = {
  reach: 5,
  takes: 0.9,
  /** It bites so often (s), so many times. */
  tick: 0.5,
  ticks: 6,
  half: 0.38,
  radius: 5.4,
  /** How fast it turns (radians a second), and the hero's speed in it. */
  turns: 0.55,
  slow: 0.55,
  damage: 3,
  every: 4,
} as const;

/** 野豬騎兵: far past the hero in a straight line; whoever meets nobody ends in the snow. */
export const BOAR = {
  reach: 9.5,
  least: 3,
  paws: 1,
  lane: 13,
  /** How wide the boar strikes (m, to either side). */
  half: 0.85,
  speed: 12,
  damage: 10,
  /** In the snow he is dazed for so long (s), and takes more damage. */
  stuck: 2.4,
  every: 4.5,
  atOnce: 2,
} as const;

/** 山羊騎兵: from mark to mark, the last one on the hero's place. */
export const RAM = {
  least: 2,
  /** Farther off than this (m) it takes three leaps, else two. */
  three: 5,
  /** Those before the last bear off so far to one side, then to the other (m). */
  aside: 1.1,
  /** Between two leaps it stands so long (s), and it leaps no farther than this (m). */
  rest: 0.35,
  longest: 5,
  atOnce: 2,
} as const;

/** 雪山蠻王's snowball: it grows, takes his own people along, and bursts into splinters. */
export const BALL = {
  reach: 9,
  least: 2.5,
  takes: 1.3,
  ahead: 1.5,
  /** It rolls so far past where the hero stood, but no less and no more than this in all (m), so fast (m/s). */
  past: 3.5,
  shortest: 6,
  lane: 11,
  speed: 5.4,
  /** How large it sets out and arrives (m); each of the crowd it swallows, up to so many, adds to that. */
  from: 0.55,
  to: 1.3,
  swallows: 6,
  each: 0.04,
  damage: 14,
  burst: 2.4,
  burstDamage: 16,
  /** The splinters: shown so long before (s). */
  splinters: 8,
  shown: 1,
  splinterDamage: 7,
  splinterSpeed: 7.5,
  splinterRange: 5,
  /** Whoever was inside flies so far (m) and lies so long (s), and takes more damage for so long. */
  throws: 2.6,
  air: 0.55,
  dazed: 1.3,
  exposed: 3,
  every: 5,
} as const;

/** 雪山蠻王 as a mount: every so many steps the ground quakes. */
export const TENTH = { every: 10, radius: 4.2, damage: 1, root: 0.5, shove: 5 } as const;
