/** Moments of 降將, for the looks and sounds (CueName takes them in). `value` is mostly his place in GENERAL_IDS. */
export type GeneralCue =
  /** A beaten mini-boss goes down on one knee. */
  | "generalKneel"
  /** The treasure is taken, or nobody came: he goes his way. */
  | "generalGone"
  /** He gives his word; size = how far the light runs. */
  | "generalJoin"
  /** His sweep: size = reach, value = heading, a full turn more when it goes the other way. */
  | "generalSweep"
  /** 幽冥衝鋒: from there; size = how far, value = heading. The rift behind him bursts (the same). */
  | "generalRide"
  | "generalRift"
  /** 斷頭斬: he leaps (size = how far, value = heading); the axe comes down (size = how wide). */
  | "generalLeap"
  | "generalAxe"
  /** 羽刃迴旋: the blades fly out (size = how far, value = seconds), and back. */
  | "generalFeathers"
  | "generalReturn"
  /** 天罰之劍: one sword; size = how wide. */
  | "generalSword"
  /** 三連踏: one stamp; size = how wide, value = which (0–2). */
  | "generalStamp"
  /** 處刑: somebody is put to death. */
  | "generalExecute"
  /** 以牙還牙: the answer to a blow at the hero; size = how wide. */
  | "generalAvenge"
  /** 叫陣: his drums are heard; the ring is made (size = how wide). */
  | "duelCall"
  | "duelBegin"
  /** The hero has beaten him, and takes heart. */
  | "duelWon"
  /** He goes his way unbeaten; the ring is gone (value 1: he was beaten in it). */
  | "duelLeave"
  | "duelEnd"
  /** He is beaten down, and up again. */
  | "generalDown"
  | "generalUp";
