import { CREEDS, GENERAL, MOVES } from "../../content/generals";
import { starRound } from "../enemies/bosses/figures";
import type { Hazards } from "../Hazards";
import { densest, segmentDistance } from "../weapons/evolved/targeting";
import type { Captain } from "./generalMoves";

/** 五芒星舞: the star she danced against the hero, now round the thickest crowd; each line cuts as she runs it. */
export function starDance(g: Captain): void {
  const { damage, size, leg, half, shove } = MOVES.bladeDancer;
  const { swarm, hero } = g;
  const { x: hx, z: hz } = hero.position;
  const i = densest(swarm, hx, hz, GENERAL.sight - 1.5);
  const [x, z] = i < 0 ? [g.x, g.z] : [swarm.x[i], swarm.z[i]];
  const way = Math.hypot(x - g.x, z - g.z) > 0.1 ? Math.atan2(z - g.z, x - g.x) : g.aim;
  const corners = starRound(x, z, way, 1, size, []);
  const run = (k: number): void => {
    const [fromX, fromZ] = [g.x, g.z];
    const next = k + 2 < corners.length ? () => run(k + 2) : undefined;
    const end = g.rush(corners[k], corners[k + 1], leg, 0, next);
    const [dx, dz] = [end.x - fromX, end.z - fromZ];
    const long = Math.hypot(dx, dz);
    const met: number[] = [];
    swarm.forEachAliveInRadius(fromX + dx / 2, fromZ + dz / 2, long / 2 + half + 1, (j) => {
      const wide = half + swarm.kinds[swarm.kind[j]].radius * 0.5;
      if (segmentDistance(swarm.x[j], swarm.z[j], fromX, fromZ, end.x, end.z) <= wide) met.push(j);
    });
    for (const j of met) g.hit(j, damage, shove);
    g.cues?.emit("starStep", fromX, fromZ, long, Math.atan2(dz, dx));
  };
  run(0);
}

/** The shots she has caught (x, z), and who is nearest to one of them. */
const caught: number[] = [];
const note = (x: number, z: number) => void caught.push(x, z);
const nearest = new Int32Array(1);

/**
 * 旋身撥箭: if shots are close to the hero she spins, and they fly back at whoever is nearest to where they
 * were caught. True when there were any.
 */
export function pirouette(g: Captain, hazards: Pick<Hazards, "takeShots" | "shotCount">): boolean {
  if (hazards.shotCount === 0) return false;
  const { radius, damage, back, most } = CREEDS.bladeDancer;
  const { swarm, hero } = g;
  const { x, z } = hero.position;
  caught.length = 0;
  if (hazards.takeShots(x, z, radius, note) === 0) return false;
  g.cues?.emit("pirouette", x, z, radius);
  for (let k = 0; k < Math.min(most * 2, caught.length); k += 2) {
    const [sx, sz] = [caught[k], caught[k + 1]];
    if (swarm.nearestAlive(sx, sz, 1, back, nearest) === 0) continue;
    const [j] = nearest;
    g.cues?.emit(
      "shotBack",
      sx,
      sz,
      Math.hypot(swarm.x[j] - sx, swarm.z[j] - sz),
      Math.atan2(swarm.z[j] - sz, swarm.x[j] - sx),
    );
    g.hit(j, damage, 0, sx, sz);
  }
  return true;
}
