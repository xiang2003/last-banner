/** Yaw that turns a model facing −Z toward the direction (dx, dz). */
export function yawToward(dx: number, dz: number): number {
  return Math.atan2(dx, dz) + Math.PI;
}

/** Move angle `from` toward `to` along the shorter way by fraction `t` (0..1). */
export function turnToward(from: number, to: number, t: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  else if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * t;
}
