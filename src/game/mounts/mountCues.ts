/** Moments of 坐騎, for the looks and sounds (CueName takes them in). `value` is its place in MOUNT_IDS. */
export type MountCue =
  /** A beaten giant goes down on its knees. */
  | "mountKneel"
  /** Nobody came: it sinks into the ground. */
  | "mountGone"
  /** 馴獸師: the hero's own hears them and sets out; size = how far its roar holds the crowd. */
  | "steedCall"
  /** The hero is on its back; size = how far the crowd is thrown back. */
  | "mountUp"
  /** A foot comes down at a run; size = how far it tramples, value = its heading. */
  | "mountStep"
  /** It runs into an elite or a boss. */
  | "mountRam"
  /** 拾骨: bones of the trampled fly to it (from there; size = how far, value = the way to it). */
  | "mountBones"
  /** 震地: a stamp; size = how far it shakes the ground. */
  | "mountQuake"
  /** 衝鋒: it is at full speed; a stride near it (size = how near, 0–1); value = its heading. */
  | "mountCharge"
  | "mountRush"
  /** Its strength is spent, it bursts; size = how far. */
  | "mountFall";
