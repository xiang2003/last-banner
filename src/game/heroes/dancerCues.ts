/** The moments of 步步生花 (./dancer.ts). */
export type DancerCue =
  /** A footprint blooms at (x, z). Value: how many there are now. */
  | "petal"
  /** A blow has taken the last footprints. Value: how many are left. */
  | "petalsLost"
  /** The chain has closed itself around (x, z). Size: how big the loop is (m). */
  | "danceClosed"
  /** The blade sets out along the chain. Size: how far beside it it cuts; value: how many footprints. */
  | "figure"
  /** One more figure in the beat. Value: how many petals she has for it. */
  | "danceBeat"
  /** The blade comes past a footprint. Size: how far beside it it cuts; value: where it is heading (radians). */
  | "blossom"
  /** The blade flies on from (x, z). Size: how far (m); value: where it is heading (radians). */
  | "danceCrescent"
  /** 圓舞: what lies inside the loop around (x, z) is cut. Size: how big it is; value: how many it cut. */
  | "roundDance";
