import { MOVES } from "../../content/generals";
import type { EnemySwarm } from "../EnemySwarm";
import { densest, segmentDistance, toughest } from "../weapons/evolved/targeting";
import type { Captain } from "./generalMoves";

/** So many ways through the thick of them are tried for the row. */
const WAYS = 8;

/** The heading in which a row of half the length `half` through (x, z) meets the most enemies, `wide` to each side. */
function bestRow(swarm: EnemySwarm, x: number, z: number, half: number, wide: number): number {
  let best = 0;
  let most = -1;
  for (let k = 0; k < WAYS; k++) {
    const way = (k / WAYS) * Math.PI;
    const [dx, dz] = [Math.cos(way) * half, Math.sin(way) * half];
    let met = 0;
    swarm.forEachAliveInRadius(x, z, half + wide, (i) => {
      // (The nearer to the middle of it the better.)
      met += Math.max(
        0,
        1.4 - segmentDistance(swarm.x[i], swarm.z[i], x - dx, z - dz, x + dx, z + dz) / wide,
      );
    });
    if (met <= most) continue;
    most = met;
    best = way;
  }
  return best;
}

/**
 * 連環火桶: a flare goes up over the strongest in sight, whom everybody strikes harder for a while; and a row
 * of barrels comes down through the thick of the crowd, and goes off one after another.
 */
export function chain(g: Captain): void {
  const { damage, barrels, apart, lands, falls, burns, every, sight, radius, shove, flare } =
    MOVES.demolitionMaster;
  const { swarm, hero, cues } = g;
  const { kegs } = g.field.frost;
  const { x: hx, z: hz } = hero.position;
  const strongest = toughest(swarm, hx, hz, sight);
  if (strongest >= 0) {
    swarm.expose(strongest, g.now + flare);
    kegs.mark(swarm, strongest, flare);
    cues?.emit("frostFlare", swarm.x[strongest], swarm.z[strongest], 0, flare);
  }
  const thick = densest(swarm, hx, hz, sight);
  if (thick < 0) return;
  const [x, z] = [swarm.x[thick], swarm.z[thick]];
  const half = ((barrels - 1) / 2) * apart;
  let way = bestRow(swarm, x, z, half, radius * 0.8);
  // From his own end to the other.
  if ((x - g.x) * Math.cos(way) + (z - g.z) * Math.sin(way) < 0) way += Math.PI;
  for (let k = 0; k < barrels; k++) {
    const along = k * apart - half;
    const [bx, bz] = [x + Math.cos(way) * along, z + Math.sin(way) * along];
    const at = burns + k * every;
    const keg = kegs.set(bx, bz, falls + k * lands, at);
    g.later(falls + k * lands, () => cues?.emit("frostChain", bx, bz, 0, at - falls - k * lands));
    g.later(at, () => {
      kegs.goOff(keg);
      swarm.forEachAliveInRadius(bx, bz, radius, (i) => g.hit(i, damage, shove, bx, bz));
      cues?.emit("frostChainBlast", bx, bz, radius);
    });
  }
}
