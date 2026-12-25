/** Moments of 千年古森's crowd, for the looks and sounds (CueName takes them in). */
export type ForestCrowdCue =
  /** A sapling takes root and begins to grow; size = how wide the ground glows, value = for how long. */
  | "treelingRoots"
  /** It stands up as a tree; size = how large. */
  | "treelingGrown"
  /** Thorns where one has fallen; size = how wide, value = for how long. */
  | "thorns"
  /** An archer bounds away from the hero; value = its heading. */
  | "deerBound"
  /** A seer's leaves circle round one of the crowd; size = how wide that one is, value = its uid. */
  | "leavesGiven"
  /** One of them has taken a blow (or lost its seer); size = how many are left, value = whose they were. */
  | "leafStruck"
  /** A rider leaps; size = for how long it is in the air. */
  | "stagLeap"
  /** The herd rides by; size = how many abreast, value = its heading. */
  | "herdTreads"
  /** The grass moves where a scout steals along. */
  | "grassStirs"
  /** Saplings fall out of the giant's crown; size = how large it is. */
  | "crownShaken";
