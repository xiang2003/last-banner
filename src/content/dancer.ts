import type { PixelArt } from "./icons";

/**
 * 步步生花: what the dancer among blades makes of her way (game/heroes/dancer.ts). Metres and seconds;
 * damage is in shares of a common enemy's HP now.
 */
export const DANCE = {
  /** She leaves a footprint this often (m), and holds so many of them at first and at the most… */
  stride: 0.9,
  petals: 12,
  most: 20,
  /** …one more every so many levels. */
  perLevels: 2,
  /** A figure takes so many footprints; a shorter chain goes on round the corner. */
  least: 4,
  /** She stands once she has not moved for so long (s); a chain too short for a figure withers after this. */
  stop: 0.1,
  wither: 1,
  /** A sharper turn than this ends the dance as well (radians). */
  turn: (100 * Math.PI) / 180,
  /** The blade runs along the chain in this time (s), and new footprints bloom so long after it set out. */
  run: 0.25,
  breath: 1.2,
  /** How far beside the line it cuts (m), and what each footprint adds. */
  reach: 0.9,
  reachPerPetal: 0.04,
  /** What it does, and what each footprint adds. */
  damage: 0.6,
  damagePerPetal: 0.06,
  /** Every level of her weapons beyond the first adds this share. */
  perWeaponLevel: 0.06,
  /** Elites and bosses take so many times as much (whoever keeps dancing round one earns it). */
  big: 1.2,
  /** From its end the blade flies on the way she was going: so far (m), and farther with each footprint… */
  flight: 2,
  flightPerPetal: 0.4,
  /** …this fast (m/s), and does this share of what the line does. */
  flightSpeed: 15,
  flightDamage: 0.8,
  /** Three of them from a chain of so many footprints on, five from so many, this far apart (radians). */
  volley: [12, 18],
  spread: 0.4,
  /** 圓舞: whoever is inside a closed loop is cut once more, so many times as hard as by the line. */
  round: 1.5,
  /** The chain is closed where it crosses itself, or comes this near (m) to a footprint so many steps back. */
  near: 1.1,
  apart: 5,
  /**
   * The beat: a figure as long after the last one as that was after the one before (give or take this share)
   * earns a petal, any other costs one, and so long a rest (s) all of them. Each adds this share to a figure.
   */
  uneven: 0.2,
  rest: 7,
  beats: 3,
  perBeat: 0.1,
  /** A hit takes so many footprints, the last ones first. */
  lost: 3,
  /**
   * At the sand table she does not walk: a flower blooms where somebody falls, this far (m) from the last one or
   * farther, and the blade sets out from her feet once there are so many, or after so long without another (s).
   */
  rooted: { most: 5, apart: 0.5, patience: 3 },
} as const;

/** How many footprints the chain holds at `level`. */
export function petalsAt(level: number): number {
  return Math.min(DANCE.most, DANCE.petals + Math.floor((level - 1) / DANCE.perLevels));
}

/** How far beside the line a figure of `n` footprints cuts (m). */
export function reachOf(n: number): number {
  return DANCE.reach + DANCE.reachPerPetal * n;
}

/** How far the blade flies on after it (m). */
export function flightOf(n: number): number {
  return DANCE.flight + DANCE.flightPerPetal * n;
}

/** How many blades fly on after it. */
export function bladesOf(n: number): number {
  return n >= DANCE.volley[1] ? 5 : n >= DANCE.volley[0] ? 3 : 1;
}

/** Said once a run, when the first petal is earned. */
export const BEAT_HINT = "合拍了！收舞的間隔越平穩，劍光越利";

/** A flower for every figure in the beat, beside the HP. */
export const BLOOM: PixelArt = {
  rows: [
    "....kkk....",
    "...kgwgk...",
    ".kkkgwgkkk.",
    "kgwgkgkgwgk",
    "kggwgcgwggk",
    ".kkgcccgkk.",
    "..kggcggk..",
    ".kggk.kggk.",
    ".kgdk.kdgk.",
    "..kk...kk..",
  ],
  palette: { k: 0x0c2a20, w: 0xf0fff8, g: 0x7ce8c0, d: 0x2c9470, c: 0xfff0b0 },
};
