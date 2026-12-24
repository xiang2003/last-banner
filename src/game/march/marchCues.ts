/** Moments of 遠征, for the looks and sounds (CueName takes them in). */
export type MarchCue =
  /** A stop is over: the horn, and the field empties round the hero. */
  | "marchHorn"
  /** The hero has come to another field (value = how many stops lie behind). */
  | "marchArrive"
  /** A fire is lit for the night. */
  | "marchCamp";
