import { ANIM, MODE } from "../../EnemySwarm";
import type { BossContext } from "../bosses";

/** Small parts that the brains of the later lands' bosses share. */

/** Boss `i` walks to the place `distance` from the hero on his own side of them (a caster's way to move). */
export function keepOff({ swarm: s, hx, hz }: BossContext, i: number, distance: number): void {
  const dx = s.x[i] - hx;
  const dz = s.z[i] - hz;
  const d = Math.hypot(dx, dz) || 1;
  s.mode[i] = MODE.goal;
  s.goalSpeed[i] = 0;
  s.goalX[i] = hx + (dx / d) * distance;
  s.goalZ[i] = hz + (dz / d) * distance;
  if (s.anim[i] !== ANIM.walk) s.walk(i);
}

/** Boss `i` walks at the hero again after whatever held him. */
export function pursue({ swarm: s }: BossContext, i: number): void {
  if (s.mode[i] === MODE.chase) return;
  s.mode[i] = MODE.chase;
  s.walk(i);
}

/** Fills `out` with `n` places (x, z pairs) `distance` from the hero, evenly round them from anywhere on. */
export function refuges({ rng, hx, hz }: BossContext, n: number, distance: number, out: number[]): number[] {
  const from = rng() * Math.PI * 2;
  out.length = 0;
  for (let k = 0; k < n; k++) {
    const a = from + (k / n) * Math.PI * 2;
    out.push(hx + Math.cos(a) * distance, hz + Math.sin(a) * distance);
  }
  return out;
}

/** `n` lines from boss `i` at the hero, `fan` radians from the first to the last. */
export function fanOfLines(
  { swarm: s, hazards, now, hx, hz }: BossContext,
  i: number,
  n: number,
  fan: number,
  { warn, damage, length, width, color }: Record<"warn" | "damage" | "length" | "width" | "color", number>,
): void {
  const base = Math.atan2(hz - s.z[i], hx - s.x[i]);
  for (let k = 0; k < n; k++) {
    const a = base + (n > 1 ? (k / (n - 1) - 0.5) * fan : 0);
    hazards.strike(now, warn, damage, {
      shape: "line",
      x: s.x[i],
      z: s.z[i],
      dirX: Math.cos(a),
      dirZ: Math.sin(a),
      length,
      width,
      color,
    });
  }
}
