/** Moments of 換你當魔王, for the looks and sounds (CueName takes them in). */
export type ThroneCue =
  /** A card is played: the ground opens at its place (size = how wide, value = its place in CARD_IDS). */
  | "thronePool"
  /** A band leaps out of it (value as above). */
  | "throneLeap"
  /** A new watch begins, at the hero (value = which, from 0). */
  | "throneWatch"
  /** An improvement for the horde has been chosen, at the hero (value = its place in EDICT_IDS). */
  | "throneEdict"
  /** 陷坑 dug; the hero has stepped into one. */
  | "throneDig"
  | "throneSnare"
  /** 假寶箱 put down; it bites the hero. */
  | "throneBait"
  | "throneBite"
  /** 戰鼓, at the hero. */
  | "throneDrum"
  /** 封印 closes over the hero's weapons (value = seconds), and breaks. */
  | "throneSeal"
  | "throneUnseal"
  /** 絕活: at its place (size = how wide, value = its place in ART_IDS). */
  | "throneArt"
  /** What it leaves on the ground: a burning crack from here on (size = how long, value = its heading)… */
  | "throneFire"
  /** …a pool (size = how wide, value = seconds)… */
  | "throneMire"
  /** …thorns all round (size = how wide, value = which way the gap is)… */
  | "throneThorns"
  /** …or ice (size = how wide, value = seconds). */
  | "throneIce"
  /** One of the dead gets up again. */
  | "throneRise"
  /** Somebody bursts (size = how wide). */
  | "throneBurst"
  /** The master has come in person, and goes again. */
  | "throneMaster"
  | "throneLeaves"
  /** The hero has lost so much blood that the vessel fills by it, at the hero (value = the power it gives). */
  | "throneBlood"
  /** The hero has fallen; the sun has risen on him. */
  | "throneWon"
  | "throneDawn";
