import type { PixelArt } from "./icons";

/**
 * 連環引信, the sapper's trait: of the common crowd that falls near him, every so many leaves a powder keg
 * instead of a corpse. A blow of his that bursts sets it off, and so does he himself, who kicks it by
 * running into it. Damage is in what a common enemy has in HP at that minute.
 */
export const KEG = {
  /** One for every so many that fall within `reach` (m) of him: fewer from a level on. */
  every: [
    { from: 1, falls: 8 },
    { from: 12, falls: 6 },
  ],
  reach: 10,
  /** So many lie on the field at once: for one more the oldest fizzles out. Farther off than `leash` (m) they do too. */
  most: 10,
  leash: 28,
  /** How wide it is (m), and how long after it has come to lie nothing sets it off (s). */
  radius: 0.36,
  settle: 0.7,
  /** So long it is in the air when it is thrown somewhere (s). */
  hop: 0.45,
  /** What it does to whoever stands within `blast` (m), and how much of that every level adds. */
  damage: 0.5,
  perLevel: 0.035,
  blast: 2.3,
  shove: 7,
  /** How much harder elites and bosses feel it. */
  big: 3,
  /** A kick: how fast it sets off (m/s), and how fast it is slowed down (m/s²). It bursts where it stops. */
  kick: { speed: 11.5, drag: 11, stops: 0.8, toe: 0.1, aim: 0.25, bends: 0.38, sees: 7, shove: 4 },
  /** Kicked into another one it gives it so much of its speed, and keeps the rest. */
  knock: { gives: 0.8, keeps: 0.45 },
  /** A burst lights every other one within `reach` (m): the spark runs there this fast (m/s), after a moment (s). */
  spark: { reach: 4.6, speed: 16, wait: 0.1 },
  /**
   * Each of a chain is so much harder than the one before and reaches so much farther than the first, so many
   * times at most. It is over after `rest` (s); from `told` on it is worth a word.
   */
  link: { mul: 1.2, wider: 0.05, most: 5, rest: 0.7, told: 3 },
  /** A chain of so many is worth telling of. */
  feat: 8,
  /** What an elite leaves, and a boss at every quarter of its life: wider and harder. */
  large: { blast: 1.35, damage: 2.2, radius: 1.35 },
  quarters: 4,
  /** Where a boss's comes to lie: so far from it (m) and up to so much farther, to this side or that of the hero. */
  drops: { near: 2, over: 1.2, half: 1.1 },
  /** From this level on a burst scatters small ones, which go off where they land. */
  bomblets: { from: 20, count: 3, reach: 2.7, seconds: 0.45, blast: 1.3, damage: 0.4 },
  /** In 通天塔 only bosses fall: there one rolls out of the dark every so many seconds. */
  tower: 5,
  /** The dwarves among his soldiers throw one now and then: the wait (s) for one of them, less for more. */
  brothers: { every: 13, less: 1.5, least: 6, ahead: 3.2, spare: 3 },
} as const;

/** Told as the first one of a run comes to lie. */
export const KEG_HINT = "撞上火藥桶，把它踢進敵群";
/** What comes with a level, told when he gets there. */
export const KEG_NEWS = [
  { from: KEG.every[1].from, text: `火藥更足：每倒下 ${KEG.every[1].falls} 名敵人就留下一桶` },
  { from: KEG.bomblets.from, text: "開花彈：火藥桶炸開，再撒出三顆小炸彈" },
] as const;

/** A powder keg, its fuse burning. */
export const KEG_ICON: PixelArt = {
  rows: [
    "..........y.y",
    "........yoy..",
    "........rkyy.",
    "..kkkkkrkkk..",
    ".khhhhprhhhk.",
    ".kkhhhppphkk.",
    ".kljkkkkkkik.",
    ".kjjiiiiiiik.",
    "klwwdwwwdwwdk",
    "klwwdwwwdwwdk",
    "klwwdwwwdwwdk",
    ".kjjiiiiiiik.",
    ".klwdwwwdwdk.",
    "..kkkkkkkkk..",
  ],
  palette: {
    k: 0x140d08,
    w: 0xc8874a,
    l: 0xe6ac68,
    d: 0x8a5228,
    i: 0x6c7486,
    j: 0xa6b0c4,
    h: 0xd8a868,
    p: 0x2a2430,
    r: 0xf0dcaa,
    o: 0xff8a2c,
    y: 0xffe070,
  },
};

/** How many have to fall for a keg at level `level`. */
export function kegEvery(level: number): number {
  let falls: number = KEG.every[0].falls;
  for (const step of KEG.every) if (level >= step.from) falls = step.falls;
  return falls;
}

/** What one does at level `level`, before the chain (in a common enemy's HP). */
export function kegDamage(level: number): number {
  return KEG.damage * (1 + KEG.perLevel * (level - 1));
}

/** How often the `n`th burst of a chain has grown (n from 1). */
const grown = (n: number): number => Math.min(KEG.link.most, Math.max(0, n - 1));

/** How much harder the `n`th burst of a chain is than its first, and how much farther it reaches. */
export const linkMul = (n: number): number => KEG.link.mul ** grown(n);
export const linkReach = (n: number): number => 1 + KEG.link.wider * grown(n);
