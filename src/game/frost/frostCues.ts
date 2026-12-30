/** Moments of 霜嶺雪原, for the looks and sounds (CueName takes them in). */
export type FrostLandCue =
  /** A brazier catches (size = its warm circle's radius); it has burnt down. */
  | "fireLit"
  | "fireOut"
  /** The wind rises (value = the way it will blow, radians on the ground); the blizzard is here; it is over. */
  | "blizzardComing"
  | "blizzardBegin"
  | "blizzardEnd"
  /** A gust goes over the field (value = the way it blows); it bites the hero (value = the HP it took). */
  | "gust"
  | "heroCold"
  /** One of the crowd slips on the ice. */
  | "iceSlip"
  /** 不滅火種: whoever is near the hero burns (size = how far). */
  | "emberBurn";
