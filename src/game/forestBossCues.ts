/** Moments of 千年古森's aide, mini-boss and master, for the looks and sounds (CueName takes them in). */
export type ForestBossCue =
  /** 風琴師 lays her strings (size = how long they are; value 1: from both sides inwards). */
  | "harpBegins"
  /** One string sounds: where it begins, size = its length, value = its heading (0–2π), a full turn more a pitch. */
  | "harpString"
  /** A string has snapped: she is silent. */
  | "harpSnaps"
  /** 古森之主: a season begins (with spring he arrives). */
  | "seasonSpring"
  | "seasonSummer"
  | "seasonAutumn"
  | "seasonWinter"
  /** It is about to be noon: where the shadow comes (size = how wide, value = seconds until the light falls). */
  | "groveNoon"
  /** Leaves will blow (size = how far, value = the wind's heading); a root of ice sets out. */
  | "groveGust"
  | "groveRoot"
  /** A sapling comes up, or is trodden down. */
  | "saplingSprouts"
  | "saplingTrodden"
  /** 劍舞者 on our side: one line of her star (size = how long, value = heading); she spins (size = how wide)… */
  | "starStep"
  | "pirouette"
  /** …and a shot goes back (from there; size = how far, value = heading). */
  | "shotBack";
