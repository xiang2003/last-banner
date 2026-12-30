/** What the soldiers with a way of their own do; see game/cues.ts. */
export type WayCue =
  /** 牡鹿騎兵 at a gallop; value = the way he rides (radians). */
  | "stagGallops"
  /** He leaps; size = how far, value = the way. */
  | "stagBounds"
  /** He comes down in the crowd; size = the radius it hits. */
  | "stagLands"
  /** …and his white shade after him; size = the radius. */
  | "stagShade"
  /** 野豬騎兵's boar paws the ground; value = the way it is about to run. */
  | "tuskPaws"
  /** Off it runs; size = how far at least, value = the way. */
  | "tuskRuns"
  /** A piece of its furrow; value = the way. */
  | "tuskFurrow"
  /** It slides and turns; value = the way it was running. */
  | "tuskSkids"
  /** 山羊騎兵 hops; size = seconds in the air, value = the way. */
  | "hornHop"
  /** He butts somebody; size = how big they are, value = the way he came. */
  | "hornButt"
  /** 矮人礦工 digs himself in. */
  | "shaftDown"
  /** The ground heaves over him on his way; value = the way. */
  | "shaftGoes"
  /** Up he comes; size = the radius it hits. */
  | "shaftUp"
  /** ★3: …with a vein; size = the radius. */
  | "shaftVein"
  /** 獸人蠻兵 brings both fists down; size = the radius. */
  | "furySlam"
  /** Somebody he threw comes down; size = the radius. */
  | "furyThrown"
  /** 鹿角弓手's arrow pins two together; size = how far one was carried, value = the way. */
  | "antlerPins"
  /** It branches at the end of its way; size = how far the tines go, value = the way it flew. */
  | "antlerBranches"
  /** 風琴師's wind; size = how far, value = the way. */
  | "windMelody"
  /** ★2: a companion is carried along by it. */
  | "windChorus"
  /** ★3: it turns the enemy's shots round; size = how far about her. */
  | "windTurns"
  /** 葉語者 hangs leaves round somebody; value = how many. */
  | "leavesHung"
  /** One of them has taken all it can, and flies at an enemy; size = how far, value = the way. */
  | "leafDarts"
  /** ★3: whoever fell near her will be back sooner. */
  | "leafSprout";
