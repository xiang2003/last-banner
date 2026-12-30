/** The moments of the aide, the mini-boss and the master of 霜嶺雪原 and of what they set up (see cues.ts). */
export type FrostBossCue =
  // 爆破大師.
  /** A barrel comes down in the snow. */
  | "frostBarrel"
  /** The fuse catches, at its beginning; a foot has put it out; a barrel reached by it hisses. */
  | "frostFuse"
  | "frostStamp"
  | "frostHiss"
  /** A barrel or a mine goes up; size = how far it reaches. */
  | "frostBlast"
  /** A barrel left over is kicked (value = the way it rolls), and hits its maker. */
  | "frostKick"
  | "frostBackfire"
  /** He jumps onto a barrel of his. */
  | "frostRide"
  // 雷霆守望者.
  /** He comes, and the storm opens over him; size = how far it is seen. */
  | "frostStorm"
  /** A rod comes down; the lines between them (size = how many) begin to glow (value = seconds until they strike). */
  | "frostRod"
  | "frostHum"
  /** Lightning from one rod to the next: from (x, z), size = how far, value = its heading. */
  | "frostArc"
  /** The hero has toppled a rod. */
  | "frostTopple"
  /** Lightning out of a cloud; size = how far it reaches. */
  | "frostCloud"
  /** His hammer is hurled (value = its heading), turns in the air, and is back in his hand. */
  | "frostHammer"
  | "frostTurn"
  | "frostCatch"
  /** He has fallen, and it is still: the storm is over (size = how far the light reaches). */
  | "frostDawn"
  // 獸人先知.
  /** He calls the mountain; snow trickles onto the lane (size = how near it is, 0 to 1; value = its heading). */
  | "frostCall"
  | "frostTrickle"
  /** The front on its way (size = the lane's half width, value = its heading). */
  | "frostAvalanche"
  /** He has lost the thread. */
  | "frostBreak"
  /** A totem of his grows out of the ground (size = how far it slows), and breaks. */
  | "frostTotem"
  | "frostTotemBreak"
  // 爆破大師 as a general.
  /** A barrel of his lands (value = seconds until it goes off), and goes off (size = how far it reaches). */
  | "frostChain"
  | "frostChainBlast"
  /** His flare goes up over the strongest of them; value = for how long. */
  | "frostFlare";
