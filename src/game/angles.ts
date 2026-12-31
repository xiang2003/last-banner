/** Yaw that turns a model facing −Z toward the direction (dx, dz). */
export function yawToward(dx: number, dz: number): number {
  return Math.atan2(dx, dz) + Math.PI;
}

/** How far it is from angle `from` to `to` along the shorter way, with its sign. */
export function angleFrom(from: number, to: number): number {
  const diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) return diff - Math.PI * 2;
  return diff < -Math.PI ? diff + Math.PI * 2 : diff;
}

/** Move angle `from` toward `to` along the shorter way, by `most` at most. */
export function turnBy(from: number, to: number, most: number): number {
  return from + Math.max(-most, Math.min(most, angleFrom(from, to)));
}

/** Move angle `from` toward `to` along the shorter way by fraction `t` (0..1). */
export function turnToward(from: number, to: number, t: number): number {
  return from + angleFrom(from, to) * t;
}
