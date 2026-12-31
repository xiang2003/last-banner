/** Moments of 遠征, for the looks and sounds (CueName takes them in). */
export type MarchCue =
  /** A stop is over: the horn, and the field empties round the hero. */
  | "marchHorn"
  /** The hero has come to another field (value = how many stops lie behind). */
  | "marchArrive"
  /** A fire is lit for the night. */
  | "marchCamp"
  /** 奇遇: somebody stands by the road (value: SCENE_IDS). */
  | "fateMeet"
  /** The hero has done something about it (value: FATE_WAYS). */
  | "fateDone"
  /** What was done some stops ago has caught up with them. */
  | "fateDue";
