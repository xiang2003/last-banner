/** What 連環引信 (game/heroes/sapper.ts) and 震天雷 (weapons/fused/ThunderShell.ts) tell the rest. */
export type SapperCue =
  /** A powder keg comes to lie on the field (size = how wide it is), is kicked (value = its heading), hits another. */
  | "kegDrop"
  | "kegKick"
  | "kegKnock"
  /** Its fuse is lit (value = seconds until it goes off); the spark runs to the next (size = how far, value = its heading). */
  | "kegLit"
  | "kegSpark"
  /** It goes off (size = how far, value = the how manieth of its chain), and so does what it has scattered. */
  | "kegBlast"
  | "kegBomblet"
  /** The oldest has gone out; a dwarf throws one (value = its heading). */
  | "kegFizzle"
  | "kegThrow"
  /** A chain is over (value = how many went off: three or more). */
  | "kegChain"
  /** 震天雷 bursts (size = how far, value = the how manieth time), and at the last flies to pieces (size = how far). */
  | "shellBlast"
  | "shellBreak";
