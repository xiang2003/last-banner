/** What can be seen and heard of the people of 霜嶺雪原 (FrostCrowd.ts tells of it). */
export type FrostCrowdCue =
  /** The leader of a wedge has fallen (size: how large he was); value: how many men he leaves. */
  | "wedgeBreaks"
  /** A miner goes under the snow, throws some of it up on his way (value: the way), and comes up again. */
  | "minerDigs"
  | "minerTunnels"
  | "minerUp"
  /** An axe sets out over the ice, and comes off it; value: the way it goes from there (radians). */
  | "axeSlides"
  | "axeBounce"
  /** Whoever throws it glides aside over the ice (size: how far, value: the way). */
  | "axerGlides"
  /** A shaman breathes (size: how far, value: the way in radians), again and again while it lasts. */
  | "frostBreath"
  /**
   * A wall of ice has risen (size: half its length, value: the way it stands). Then a block of it breaks (size:
   * how far its splinters lie, value: how long, s), or melts.
   */
  | "iceWall"
  | "iceBreak"
  | "iceMelt"
  /** A boar rider paws the ground, sets off, throws up the snow on its way, and ends in it (value: the way). */
  | "boarPaws"
  | "boarRuns"
  | "boarPloughs"
  | "boarStuck"
  /** A ram leaps (size: how long it is in the air, s; value: the way), and lands (size: how far that strikes). */
  | "ramHop"
  | "ramLands"
  /** The giant begins to roll a snowball (value: how long it takes him, s), and pushes it off (value: the way). */
  | "ballForms"
  | "ballRolls"
  /** It ploughs on (value: the way), swallows somebody, and bursts (size: its radius; value: how many come out). */
  | "ballPloughs"
  | "ballSwallows"
  | "ballBursts"
  /** The giant beats the ground: a ring sets out. */
  | "bruteBeats";
