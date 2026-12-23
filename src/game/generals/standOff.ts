import type { EnemySwarm } from "../EnemySwarm";

/**
 * A circle the crowd does not enter: whoever is in it is driven out over at most `step` metres, and slides
 * along its edge from then on (rooted they would make a wall round it). `each` is told of everybody in it or
 * within 1.5 m of it, with how far they are from its middle and where the line is for them; false: that one
 * may stay.
 */
export function standOff(
  swarm: EnemySwarm,
  x: number,
  z: number,
  radius: number,
  step: number,
  each: (i: number, d: number, line: number) => boolean,
): void {
  swarm.forEachAliveInRadius(x, z, radius + 1.5, (i) => {
    const dx = swarm.x[i] - x;
    const dz = swarm.z[i] - z;
    const d = Math.hypot(dx, dz) || 1e-4;
    const line = radius + swarm.kinds[swarm.kind[i]].radius;
    if (!each(i, d, line) || d >= line) return;
    const to = Math.min(line, d + step) / d;
    swarm.x[i] = x + dx * to;
    swarm.z[i] = z + dz * to;
  });
}
