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
  | "mineBlast"
  /** 先鋒: the wedge charges. Size: how far before him its tip is; value: which way. */
  | "wedgeCharges"
  /** 先鋒: the one at (x, z) is run down. Value: which way the wedge goes. */
  | "wedgeRams"
  /** 苦行: his pain comes back as light. Size: how far; value: whom it hit (a great one counts as several). */
  | "painShines"
  /** 血戰: he is a step deeper in. Value: how deep (1–3). */
  | "bloodBoils"
  /** 血戰: the blood blade cuts. Size: how far; value: which way. */
  | "bloodCuts"
  /** 鍛爐: an ingot falls at (x, z); one is taken (value: how many he carries now). */
  | "ingotFalls"
  | "ingotTaken"
  /** 鍛爐: an anvil stands at (x, z); a stroke on it. Size: how far it throws them; value: strokes to come. */
  | "anvilStands"
  | "anvilRings"
  /** 眾志: the sword comes down. Size: how wide; value: how many have lent their strength. */
  | "swordFalls"
  /** 縫屍: it rises at (x, z), grows (size: how large; value: its parts), strikes (size: how far; value: which way). */
  | "stitchedRises"
  | "stitchedGrows"
  | "stitchedStrikes"
  /** 縫屍: it bursts. Size: how far; value: of how many parts it was. */
  | "stitchedBursts"
  /** 輪盤: another field comes under the needle. Size: how far the wheel has slowed (0–1); value: which. */
  | "wheelTicks"
  /** 輪盤: it stands. Value: which field it is. */
  | "wheelStops"
  /** 輪盤: what the fields do. Size: how far. */
  | "wheelBlades"
  | "wheelFrost"
  | "wheelHeart"
  | "wheelCoin"
  | "wheelJoker"
  /** 影舞: the shadow cuts round itself; the two meet and turn together. Size: how far. */
  | "shadeCuts"
  | "shadeMeets"
  /** 滾雷: a new bomb on the rope; its fuse is lit (size: how far it will reach). */
  | "bombTied"
  | "bombLit"
  /** 滾雷: it rolls over the one at (x, z). Size: how large it is; value: which way it rolls. */
  | "bombCrushes"
  | "bombBlast"
  /** 行軍曲: the soldier at (x, z) hears the chord. */
  | "anthemCalls";
