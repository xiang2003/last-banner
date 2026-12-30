/** The moments of 五音 (./harpist.ts). */
export type HarpistCue =
  /** String `value` (0: the first weapon she learned) sounds for the first time since the last chord. Size: how many do. */
  | "harpNote"
  /** A chord of `value` strings begins; size: how far its rings go (m). */
  | "harpChord"
  /** Ring `value` of it sets out; size as above. */
  | "harpRing"
  /** 大和: the rings turn round at the rim. Size as above. */
  | "harpBack"
  /** An enemy shot is blown away. */
  | "harpHush";
