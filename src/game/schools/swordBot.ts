import { DRAW } from "../../content/schools";
import type { EnemySwarm } from "../EnemySwarm";
import type { DrawnSword } from "./DrawnSword";

const WAYS = Array.from({ length: 16 }, (_, k) => {
  const way = (k / 16) * Math.PI * 2;
  return [Math.cos(way), Math.sin(way)] as const;
});
/** So many in a row are worth all three notches; whoever stands where he would land counts against it. */
const WORTH = 5;
const LANDS = 2.2;
const STILL = [0, 0] as const;

/**
 * 居合 as the bot plays it: with all notches it turns to where most stand in a row with room behind them, and
 * then lets go of the stick. null: nothing worth it.
 */
export function drawWay(
  rule: DrawnSword,
  swarm: EnemySwarm,
  at: { readonly x: number; readonly z: number },
): readonly [number, number] | null {
  if (rule.notches < DRAW.most) return null;
  const far = DRAW.far[DRAW.most - 1];
  let best = -1;
  let most = WORTH - 1;
  WAYS.forEach(([wx, wz], k) => {
    let worth = 0;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const [dx, dz] = [swarm.x[i] - at.x, swarm.z[i] - at.z];
      const along = dx * wx + dz * wz;
      if (along > 0 && along < far && Math.abs(dx * wz - dz * wx) <= DRAW.half) worth++;
      if (Math.hypot(dx - wx * far, dz - wz * far) < LANDS) worth -= 2;
    }
    if (worth <= most) return;
    most = worth;
    best = k;
  });
  if (best < 0) return null;
  const [wx, wz] = WAYS[best];
  return wx * rule.way.x + wz * rule.way.z > 0.99 ? STILL : WAYS[best];
}
