import { KEG } from "../../content/sapper";
import type { EnemySwarm } from "../EnemySwarm";
import type { Session } from "../Session";
import { KEG_STATE } from "./sapper";

/** So far (m) a kick sends a keg that meets nobody big. */
const ROLLS = (KEG.kick.speed ** 2 - KEG.kick.stops ** 2) / (2 * KEG.kick.drag);
/** The bot goes to a keg this far off (m), while it has more than this share of its HP. */
const SEEK = 7.5;
const SEEK_HP = 0.4;
/** So many have to go off together, and so many enemies to be about where they do (within so many metres). */
const TOGETHER = 3;
const CROWD = 5;
const ABOUT = 3.6;

/**
 * 連環引信: which way the bot runs to kick a keg, as a player would: one that rolls into two more with a
 * crowd about them, or at somebody big. Null: none is worth it. `off`: how far away it lies (m).
 */
export function towardKeg(
  { kegs, hero }: Session,
  swarm: EnemySwarm,
): { way: [number, number]; off: number } | null {
  if (!kegs.on || kegs.count === 0 || hero.hp < hero.maxHp * SEEK_HP) return null;
  const { x: hx, z: hz } = hero.position;
  let best: { way: [number, number]; off: number } | null = null;
  for (let k = 0; k < kegs.count; k++) {
    if (kegs.state[k] !== KEG_STATE.lies || kegs.t - kegs.since[k] < KEG.hop) continue;
    const dx = kegs.x[k] - hx;
    const dz = kegs.z[k] - hz;
    const off = Math.hypot(dx, dz);
    if (off > SEEK || off < 1e-3 || (best && off >= best.off)) continue;
    const way: [number, number] = [dx / off, dz / off];
    if (bigAhead(swarm, kegs.x[k], kegs.z[k], way) || chains(kegs, swarm, k, way)) best = { way, off };
  }
  return best;
}

/** Somebody big stands where a kick from (x, z) along `way` goes. */
function bigAhead(swarm: EnemySwarm, x: number, z: number, [wx, wz]: [number, number]): boolean {
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i) || swarm.common(i)) continue;
    const dx = swarm.x[i] - x;
    const dz = swarm.z[i] - z;
    const d = Math.hypot(dx, dz);
    if (d <= KEG.kick.sees && dx * wx + dz * wz >= d * Math.cos(KEG.kick.bends)) return true;
  }
  return false;
}

/** Keg `k`, kicked along `way`, sets off enough others among enough enemies. */
function chains(kegs: Session["kegs"], swarm: EnemySwarm, k: number, [wx, wz]: [number, number]): boolean {
  const x = kegs.x[k] + wx * ROLLS;
  const z = kegs.z[k] + wz * ROLLS;
  let together = 1;
  for (let j = 0; j < kegs.count; j++)
    if (j !== k && Math.hypot(kegs.x[j] - x, kegs.z[j] - z) <= KEG.spark.reach) together++;
  if (together < TOGETHER) return false;
  let crowd = 0;
  for (let i = 0; i < swarm.count; i++)
    if (swarm.isAlive(i) && Math.hypot(swarm.x[i] - x, swarm.z[i] - z) <= ABOUT) crowd++;
  return crowd >= CROWD;
}
