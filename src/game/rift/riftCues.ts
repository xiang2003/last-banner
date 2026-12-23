/** Moments of 異界裂縫, for the looks and sounds (CueName takes them in). */
export type RiftCue =
  /** It tears open beside the hero (value = where it leads, its place in RIFT_IDS), and closes. */
  | "riftOpen"
  | "riftClose"
  /** The hero steps in (value = the same), and is back on the field (value = the stars won). */
  | "riftEnter"
  | "riftLeave"
  /** Another star (value = how many now). */
  | "riftStar"
  /** 小人國: a foot comes down; size = how wide, value = how many it has flattened. */
  | "riftTread"
  /** 倒轉獵場: one of them is caught (value = how many it counts for); one of gold comes. */
  | "riftCatch"
  | "riftGold"
  /** 王的夢境: a flame is stolen; he is about to step out of the dark (size = how wide); his blow lands. */
  | "riftFlame"
  | "riftLeap"
  | "riftBlow";
