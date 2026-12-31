/** Moments of 三十六計, for the looks and sounds (CueName takes them in). */
export type PloyCue =
  /** The strategist's scroll comes down (value = the stratagem's place in PLOY_IDS). */
  | "ployComing"
  /** Seen through, and fallen for (value as above). */
  | "ploySeen"
  | "ployFell"
  /** A trap shuts on the hero. */
  | "ployTrap"
  /** 聲東擊西: drums (size = half the front), birds rise, riders come (size = how far). */
  | "ployDrums"
  | "ployBirds"
  | "ployRide"
  /** 笑裡藏刀: the chest was none. */
  | "ployBite"
  /** 金蟬脫殼: one becomes six (or is gone); a shell bursts in the hand (size = how wide). */
  | "ploySplit"
  | "ployBurst"
  /** 關門捉賊: the ring closes (size); long spears from all sides (size). */
  | "ployShields"
  | "ploySpears"
  /** 空城計: somebody plays the lute. */
  | "ployLute"
  /** 連環計: the chain pulls tight, and the fire runs along it (size = half its length). */
  | "ployChain"
  | "ployBlaze"
  /** 打草驚蛇: the grass moves (value = which way). */
  | "ployGrass"
  /** 暗度陳倉: a crack runs on through the ground (value = which way); where it will open (size). */
  | "ployCrack"
  | "ployHole"
  /** 隔岸觀火: two of them cross swords. */
  | "ployClash"
  /** 錦囊: one more is carried; one opens (value = its place in BAG_IDS); from where 走為上計 leapt. */
  | "bagWon"
  | "bagOpen"
  | "bagLeap";
