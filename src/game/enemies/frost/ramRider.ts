import { ENEMY_ARTS } from "../../../content/enemyArts";
import { RAM } from "../../../content/lands/frost/ways";
import { ANIM, MODE } from "../../EnemySwarm";
import { begin } from "../arts";
import { LOST, OWN, aimed, claim, flying, type FrostStep } from "./step";

/** It crouches before its first leap; then it is in the air, or stands between two. */
const CROUCHES = OWN;
const LEAPS = OWN + 1;

/** Is it on its way from mark to mark? */
export const leaping = (phase: number): boolean => phase === CROUCHES || phase === LEAPS;

/**
 * 山羊騎兵: two or three leaps from mark to mark, each shown before the one before it is made. The last goes
 * to where the hero stood when it was marked.
 */
export function ramRider(c: FrostStep, i: number): void {
  const { swarm: s } = c;
  const art = ENEMY_ARTS.ramRider!;
  if (art.kind !== "leap") return;
  s.timer[i] -= c.dt;
  if (leaping(s.phase[i])) {
    if (s.timer[i] > 0) return;
    if (s.phase[i] === LEAPS) c.hazards.cues?.emit("ramLands", s.x[i], s.z[i], art.radius);
    // (`goalSpeed` counts the leaps that are left: nobody walks by it here.)
    if (s.goalSpeed[i] < 1 || s.isRooted(i)) {
      // Held fast it cannot leap: nothing comes down where it had meant to.
      if (s.goalSpeed[i] >= 1) c.hazards.withdraw(s.uid[i]);
      rest(c, i, art.every);
      return;
    }
    s.goalSpeed[i]--;
    s.phase[i] = LEAPS;
    s.timer[i] = art.air + RAM.rest;
    const [x, z] = [s.goalX[i], s.goalZ[i]];
    s.toss(i, x, z, art.air, 0);
    s.act(i, ANIM.attack, art.air + 0.2);
    c.hazards.cues?.emit("ramHop", s.x[i], s.z[i], art.air, Math.atan2(z - s.z[i], x - s.x[i]));
    if (s.goalSpeed[i] >= 1) mark(c, i, x, z, art.air + RAM.rest);
    return;
  }
  s.mode[i] = MODE.chase;
  const d = Math.hypot(c.hx - s.x[i], c.hz - s.z[i]);
  if (d > LOST || s.timer[i] > 0 || d > art.reach || d < RAM.least) return;
  if (c.busy[s.kind[i]] >= RAM.atOnce || s.isRooted(i) || flying(c, i)) return;
  c.busy[s.kind[i]]++;
  s.phase[i] = CROUCHES;
  s.mode[i] = MODE.hold;
  s.timer[i] = art.stand;
  s.goalSpeed[i] = d > RAM.three ? 3 : 2;
  s.act(i, ANIM.attack, art.stand);
  mark(c, i, s.x[i], s.z[i], art.stand);
}

/** Show where it comes down next, from (x, z), when it leaps `wait` seconds from now. */
function mark(c: FrostStep, i: number, x: number, z: number, wait: number): void {
  const { swarm: s } = c;
  const art = ENEMY_ARTS.ramRider!;
  const left = s.goalSpeed[i];
  const dx = c.hx - x;
  const dz = c.hz - z;
  const d = Math.hypot(dx, dz) || 1;
  // Now to one side of the way, now to the other; the last one straight at the hero.
  const side = left > 1 ? RAM.aside * ((s.uid[i] + left) % 2 === 0 ? 1 : -1) : 0;
  const far = Math.min(d / left, RAM.longest);
  s.goalX[i] = x + (dx / d) * far - (dz / d) * side;
  s.goalZ[i] = z + (dz / d) * far + (dx / d) * side;
  claim(c, i, () => begin({ ...art, stand: wait }, c.hazards, c.now, aimed(c, i, s.goalX[i], s.goalZ[i])));
}

function rest({ swarm: s }: FrostStep, i: number, seconds: number): void {
  s.phase[i] = 0;
  s.goalSpeed[i] = 0;
  s.mode[i] = MODE.chase;
  s.timer[i] = seconds;
  s.turns[i]++;
  s.walk(i);
}
