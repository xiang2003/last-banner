import type { EnemySwarm } from "../../EnemySwarm";

const CANDIDATES = 8;
const CLUSTER_RADIUS = 2.5;
const near = new Int32Array(CANDIDATES);
let counted = 0;
const countOne = (): void => {
  counted++;
};

/**
 * Of the enemies nearest to (x, z) within `range`, the one with the most neighbours around it:
 * where an area attack does the most. Returns its index, or -1 if nobody is in range.
 */
export function densest(swarm: EnemySwarm, x: number, z: number, range: number): number {
  const found = swarm.nearestAlive(x, z, CANDIDATES, range, near);
  let best = -1;
  let most = -1;
  for (let k = 0; k < found; k++) {
    const i = near[k];
    counted = 0;
    swarm.forEachAliveInRadius(swarm.x[i], swarm.z[i], CLUSTER_RADIUS, countOne);
    if (counted > most) {
      most = counted;
      best = i;
    }
  }
  return best;
}

/**
 * The elite or boss (an enemy that cannot be raised) with the most health within `range` of
 * (x, z), or -1 if none is near.
 */
export function biggest(swarm: EnemySwarm, x: number, z: number, range: number): number {
  let best = -1;
  let bestHp = -1;
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i) || swarm.invulnerable[i] || swarm.kinds[swarm.kind[i]].raisable) continue;
    if (Math.hypot(swarm.x[i] - x, swarm.z[i] - z) > range) continue;
    if (swarm.hp[i] > bestHp) {
      bestHp = swarm.hp[i];
      best = i;
    }
  }
  return best;
}

/**
 * The enemy most worth a heavy single hit within `range` of (x, z): an elite or boss (one that
 * cannot be raised) if any is near, the one with the most health first; otherwise the healthiest
 * of the nearest few. Returns -1 if nobody is in range.
 */
export function toughest(swarm: EnemySwarm, x: number, z: number, range: number): number {
  let best = biggest(swarm, x, z, range);
  if (best >= 0) return best;
  let bestHp = -1;
  const found = swarm.nearestAlive(x, z, CANDIDATES, range, near);
  for (let k = 0; k < found; k++) {
    const i = near[k];
    if (swarm.hp[i] > bestHp) {
      bestHp = swarm.hp[i];
      best = i;
    }
  }
  return best;
}

/** Distance from point (px, pz) to the segment (ax, az)–(bx, bz). */
export function segmentDistance(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** Turn angle `from` toward `to` by at most `step` radians, the short way round. */
export function turnToward(from: number, to: number, step: number): number {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return from + Math.max(-step, Math.min(step, d));
}
