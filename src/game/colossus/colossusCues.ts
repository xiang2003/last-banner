/** Moments of 萬軍化身, for the looks and sounds (CueName takes them in). */
export type ColossusCue =
  /** The army is called together (at the hero); value = whose giant it will be (its place in COLOSSUS_IDS). */
  | "colossusCall"
  /** A soldier turns into light and flies to the giant, or out of it again; size = how far, value = its heading. */
  | "colossusStreak"
  /** It has risen; size = how far the crowd is thrown back, value = whose it is. */
  | "colossusRise"
  /** It bursts into light, and the soldiers step out; size and value as above. */
  | "colossusFall"
  /**
   * Its sweep lands: at its feet, size = how far it reaches, value = its heading (−π to π, and a full
   * turn more when it goes from right to left).
   */
  | "colossusSweep"
  /** 聖王像: the sword of light; at its feet, size = the lane's length, value = its heading. */
  | "colossusSword"
  /** 戰神像: it begins to spin; size = how far it reaches, value = for how long (s). */
  | "colossusSpin"
  /** 熔爐巨像: the hammer lands (size = its radius); a ring runs out (size = how far, value = in how long). */
  | "colossusHammer"
  | "colossusRing"
  /** 古樹之王: roots take hold; size = how far, value = for how long. */
  | "colossusRoots"
  /** 深淵魔像: it breathes fire (size = how far, value = its heading); a patch burns on (size, value = seconds). */
  | "colossusBreath"
  | "colossusEmber"
  /** 太陽巨蜥: it leaps (size = how far, value = its heading), and lands (size = its radius). */
  | "colossusLeap"
  | "colossusLanding"
  /** 光翼聖像: a pillar of light falls; size = its radius. */
  | "colossusPillar";
