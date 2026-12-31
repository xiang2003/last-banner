/** The moments of the schools' rules (./index.ts). */
export type SchoolCue =
  /** 親衛: the one at (x, z) steps in front of a blow. Size: how far from the hero; value: which way he is. */
  | "guardSteps"
  /** 守誓: a holy ground opens at (x, z). Size: its radius at first (m). */
  | "oathGround"
  /** 居合: one more notch. Value: how many there are. */
  | "swordReady"
  /** 居合: he sets out from (x, z). Size: how far (m); value: which way (radians). */
  | "swordDrawn"
  /** 居合: he stands behind them. Size: how many notches it was; value: how many he has cut. */
  | "swordSheathed"
  /** 酒宴: a barrel is put down at (x, z). */
  | "aleBarrel"
  /** 酒宴: it is drunk. Size: how far the cheer goes. */
  | "aleDrunk"
  /** 酒宴: he lashes out. Size: how far. */
  | "aleLash"
  /** 旗陣: a flag is planted at (x, z). Value: how many stand. */
  | "flagPlanted"
  /** 旗陣: the last cord closes the ring round (x, z). Size: how wide it is. */
  | "flagsClosed"
  /** 骨甲: one more plate. Value: how many there are. */
  | "boneJoins"
  /** 骨甲: a plate has taken a blow and bursts. Size: how far. */
  | "plateBurst"
  /** 骨甲: one flies out as a spear. Size: how far; value: which way. */
  | "boneSpear"
  /** 加注: one more card is turned over. Value: how many lie open now (0: it was the joker). */
  | "stakeTurned"
  /** 加注: a card flies at somebody. Size: how far; value: which way. */
  | "cardThrown"
  /** 安魂曲: the one at (x, z) is woken by a blow. */
  | "dreamBreaks"
  /** 飛花: one more petal. Size: how far out they circle; value: how many there are. */
  | "petalJoins"
  /** 飛花: full bloom. */
  | "petalsFull"
  /** 飛花: a blow scatters some. Size: how far they fly; value: how many. */
  | "petalsScatter"
  /** 佈雷: a mine is laid at (x, z). */
  | "mineLaid"
  /** 佈雷: it goes off. Size: its reach; value: which of a chain it is. */
  | "mineBlast";
