/** Moments of 夜襲營地, for the looks and sounds (CueName takes them in). */
export type RaidCue =
  /** Another watch is called out, at the fire (value = which, from 1). */
  | "raidWatch"
  /** They are about to come in there, over the wall or through the gate (value = how many), and now they do. */
  | "raidSign"
  | "raidBand"
  /** Whoever keeps a place does what they can, there (value = its place in POST_IDS) … */
  | "raidHelp"
  /** … and this is what comes of it, where it strikes (size = how wide, value as above). */
  | "raidStrike"
  /** A place is lost; the craftsman has put it up again (value as above). */
  | "raidFalls"
  | "raidRises"
  /** One of the heroes from the fire does what they are known for (size = how wide, value = their place in HERO_IDS). */
  | "raidArt"
  /** …is down, and up again (value as above). */
  | "raidDown"
  | "raidUp"
  /** Their master has fallen, there: the others are at a loss. */
  | "raidBroken"
  /** The hero would have fallen: the fire takes them in. */
  | "raidCarried"
  /** The fire is out; or it has burned till daybreak, and nothing of the night can stay. */
  | "raidOut"
  | "raidDawn";
