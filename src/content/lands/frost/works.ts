/**
 * What the aide, the mini-boss and the master of 霜嶺雪原 set up on the field: an avalanche and totems, powder
 * barrels on a fuse, lightning rods. Metres and seconds; the hero runs 5 m/s. The rules are in
 * game/enemies/bosses/frost*.ts.
 */

/** A figure of barrels, in the order in which the fuse runs through them. */
export interface FigureDef {
  /** x, z pairs round its middle. */
  readonly places: readonly number[];
  /** Where its middle lies, seen from the hero: whoever only stands there is on no stretch of the fuse. */
  readonly off: readonly [x: number, z: number];
  /** Turned with its first barrel toward its maker; a letter is not, but may be written from its end. */
  readonly turns: boolean;
}

export const FIGURES = {
  triangle: { places: [2.5, 0, -1.25, 2.17, -1.25, -2.17], off: [0, 0], turns: true },
  cross: { places: [3.2, 0, 0, 0, -3.2, 0, 0, -3.2, 0, 3.2], off: [1.5, 1.5], turns: true },
  circle: {
    places: [3.4, 0, 1.7, 2.94, -1.7, 2.94, -3.4, 0, -1.7, -2.94, 1.7, -2.94],
    off: [0, 0],
    turns: true,
  },
  zed: { places: [-2.7, -2.4, 2.7, -2.4, 0, 0, -2.7, 2.4, 2.7, 2.4], off: [-1.6, 0.6], turns: false },
} as const satisfies Record<string, FigureDef>;
export type Figure = keyof typeof FIGURES;
/** The order he sets them in: the first is the easiest to read. */
export const FIGURE_ORDER = ["triangle", "cross", "zed", "circle"] as const satisfies readonly Figure[];

export const BARREL = {
  radius: 0.45,
  /** Seconds a barrel is in the air, and between two of them. */
  falls: 0.55,
  apart: 0.12,
  /** The spark reaches it: so long it shakes before it goes up. */
  warn: 0.9,
  blast: 2.1,
  damage: 22,
  /** The crowd beside it goes up as well: so many times the HP of a common enemy, and thrown back (m/s). */
  crowd: 2.5,
  shove: 6,
  /** One that did not go up tips over, lies about this long, and can be kicked by walking into it. */
  tips: 0.3,
  lies: 12,
  kick: 0.55,
  rolls: 13,
  /** Seconds it rolls at the most, and what it does to the crowd in its way, so often. */
  runs: 3,
  tramples: 0.8,
  every: 0.12,
  /** What a kicked one takes off its maker (a share of his max HP), and how long he is dazed and exposed. */
  share: 0.04,
  daze: 1.8,
  expose: 3.5,
} as const;

export const FUSE = {
  /** The spark runs so fast (faster once he is angry): slower than the hero. */
  speed: 3.4,
  angry: 3.9,
  /** A foot on the stretch this far before it puts it out, `foot` metres to its side. */
  before: 2.4,
  foot: 0.6,
} as const;

/** Dropped from the rolling barrel; armed after a moment, it hisses once the hero is near. */
export const MINE = {
  arms: 0.8,
  near: 1.15,
  warn: 0.75,
  blast: 1.7,
  damage: 18,
  lies: 9,
  most: 10,
} as const;

/** The barrel he rides past half his HP: he finds his balance on it first, then it runs in curves. */
export const RIDE = {
  mounts: 0.9,
  seconds: 6.5,
  speed: 6.4,
  /** How fast he can turn it (radians a second): slower than the hero can step aside. */
  turns: 1.25,
  /** Within `edge` metres of an arena's rim it turns back this much faster. */
  edge: 2.2,
  edgeTurns: 4,
  /** Whoever is before it is run over, the hero no more than once in `again` seconds. */
  reach: 1.5,
  damage: 16,
  again: 0.9,
  /** …and pushed off its way, so fast (m/s). */
  aside: 5,
  crowd: 0.6,
  /** A mine every so many seconds, dropped so far behind; at the end he jumps off and stands open this long. */
  mines: 1.2,
  behind: 1.4,
  lands: 1.1,
} as const;

/** 雷霆守望者's rods stand on a lattice of triangles; lightning runs between neighbours. */
export const ROD = {
  apart: 5.8,
  /** It comes down with a small stroke of its own. */
  warn: 0.9,
  blast: 1.1,
  damage: 14,
  /** The hero beside it (m) for so long (s) topples it; its maker is exposed for `expose`. */
  reach: 1.35,
  holds: 1,
  expose: 2.5,
  falls: 0.6,
  /** Never planted nearer to the hero than this, and farther than `far` it sinks back into the ground. */
  near: 1.7,
  far: 14,
  /** The lines: thin, and growing bright for this long. */
  lineWarn: 1.4,
  lineWidth: 0.32,
  lineDamage: 18,
} as const;

/** His storm clouds: their shadow wanders after the hero, darkens, and lightning falls into it. */
export const CLOUD = {
  radius: 1.8,
  speed: 1.9,
  /** Seconds between two strokes of one, and the shadow's darkening before each. */
  every: 3.4,
  warn: 1.05,
  damage: 20,
  crowd: 2.5,
} as const;

/** His hammer: out along a line, a moment in the air, and back through where the hero then stands. */
export const HAMMER = {
  warn: 0.95,
  speed: 15,
  reach: 11,
  hangs: 0.65,
  radius: 0.75,
  damage: 24,
  width: 0.7,
  shove: 9,
} as const;

/** 獸人先知's avalanche: a lane across the whole field, and the front that sweeps through it. */
export const AVALANCHE = {
  warn: 2.6,
  half: 3.2,
  reach: 22,
  speed: 16,
  damage: 20,
  /** The crowd in it: so many times the HP of a common enemy, and carried so far (m) in so many seconds. */
  crowd: 3,
  carries: 5,
  air: 0.55,
  daze: 0.9,
  /** Whoever is within this of the front goes with it, so fast. */
  behind: 2.4,
  drags: 8.5,
  /** Struck for this share of his max HP while he calls, he loses the thread, and is dazed and exposed. */
  breaks: 0.12,
  stunned: 2.4,
} as const;

/** His totems slow whoever is near until somebody stands beside them for a moment. */
export const TOTEM = {
  count: 3,
  apart: 3.8,
  rises: 0.6,
  radius: 2.5,
  slow: 0.6,
  lies: 14,
  reach: 1,
  holds: 0.35,
} as const;
