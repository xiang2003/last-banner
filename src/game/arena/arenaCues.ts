/** Moments of 鏡中擂台, for the looks and sounds (CueName takes them in). */
export type ArenaCue =
  /** Whoever may be fought next rises out of the mirror (at each place; value = the round). */
  | "arenaRise"
  /** The hero has picked one, or nobody was picked and one came by himself (at his place). */
  | "arenaCall"
  /** A round is won, at the hero (size = the floor's radius, value = the round). */
  | "arenaWin"
  /** They cheer: a gift is on its way to (x, z); value = its place in GIFT_IDS. */
  | "arenaCheer"
  /** It has come down, and is picked up (value as above). */
  | "arenaGift"
  | "arenaTake"
  /** They boo, and let beasts in at (x, z). */
  | "arenaBoo"
  /** A blow has missed the hero by a hair. */
  | "arenaHair"
  /** 漁網 comes down on an opponent (size = his radius). */
  | "arenaNet"
  /** 鏡步: the last one is gone from here, and comes out of the mirror there (size = the blow's radius). */
  | "arenaStep"
  /** 分身: his images step out of him; one of them is broken. */
  | "arenaSplit"
  | "arenaBreak";
