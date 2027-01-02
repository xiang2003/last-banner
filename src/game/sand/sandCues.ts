/** Moments of 沙盤推演, for the looks and sounds (CueName takes them in). */
export type SandCue =
  /** Somebody has been bought and is set down here (size 1), or waits beside the table (0, at the hero). */
  | "sandBuy"
  /** Three have become one of the next star (size as above, value = its star). */
  | "sandMerge"
  /** Somebody is set down on another square; they go for gold. */
  | "sandMove"
  | "sandSell"
  /** Other faces at the market. */
  | "sandDeal"
  /** The tent has grown, at the hero (value = its level). */
  | "sandGrow"
  /** A stratagem has been chosen, at the hero (value = its place in TACTIC_IDS). */
  | "sandTactic"
  /** The drum: they come to life (value = which formation, from 1). */
  | "sandDrum"
  /** All of theirs have set out: now ours go to meet whoever is left, from the hero on. */
  | "sandCharge"
  /** The formation is broken, at the hero (value as above). */
  | "sandBroken"
  /** The hero would have fallen: it is all to be set up once more. */
  | "sandLost";
