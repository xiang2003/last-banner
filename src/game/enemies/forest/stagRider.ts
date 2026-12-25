import { ENEMY_ARTS } from "../../../content/enemyArts";
import { STAG } from "../../../content/lands/forest/ways";
import { MODE } from "../../EnemySwarm";
import { LOST, OWN, STRIKE, aimed, beat, find, strike, type ForestStep } from "./step";

/** In the air, then turning round; and one that has found the others rides with them. */
const LEAP = OWN;
const RIDE = OWN + 1;

/** Riders who came together: the uid of each, and where they are now (those still alive, in their order). */
export interface Herd {
  uids: number[];
  at: number[];
}

/** Who of the herds still rides, and where (before anybody moves). */
export function muster(c: ForestStep): void {
  const { swarm: s, herds } = c;
  for (let k = herds.length - 1; k >= 0; k--) {
    const herd = herds[k];
    herd.at.length = 0;
    for (const uid of herd.uids) {
      const i = find(c, uid);
      if (i >= 0 && s.isAlive(i)) herd.at.push(i);
    }
    if (herd.at.length === 0) herds.splice(k, 1);
  }
}

/** The herd rider `uid` belongs to, if any. */
function herdOf(herds: readonly Herd[], uid: number): Herd | undefined {
  for (const herd of herds) if (herd.uids.includes(uid)) return herd;
  return undefined;
}

/** Rider `i`, by itself so far. */
function alone({ swarm: s, herds }: ForestStep, i: number): Herd {
  const herd: Herd = { uids: [s.uid[i]], at: [i] };
  herds.push(herd);
  s.phase[i] = RIDE;
  return herd;
}

/** A rider who comes with the crowd brings the others of its three, as far as there is room for them. */
export function gather(c: ForestStep, i: number): void {
  const { swarm: s } = c;
  const herd = alone(c, i);
  const { dirX, dirZ, hx, hz } = aimed(c, i);
  for (let k = 1; k < STAG.riders && s.summonRoom > 0; k++) {
    const off = (k === 1 ? 1 : -1) * STAG.apart;
    const j = s.spawnAt(s.x[i] - dirZ * off, s.z[i] + dirX * off, s.maxHp[i], s.kind[i], hx, hz);
    if (j < 0) return;
    s.phase[j] = RIDE;
    // They ride in a row: the one who came first between them.
    if (k === 1) herd.uids.push(s.uid[j]);
    else herd.uids.unshift(s.uid[j]);
  }
}

/**
 * 牡鹿騎兵: rides in threes abreast. Together they rear, leap over the front line onto three marked places
 * side by side, need a moment to turn round, and ride out for the next run-up.
 */
export function stagRider(c: ForestStep, i: number): void {
  const { swarm: s } = c;
  s.timer[i] -= c.dt;
  const art = ENEMY_ARTS.stagRider!;
  if (art.kind !== "leap") return;
  if (s.phase[i] === STRIKE) {
    if (s.timer[i] > 0) return;
    if (s.isRooted(i)) {
      // Held fast it cannot leap: nothing comes down where it had meant to.
      c.hazards.withdraw(s.uid[i]);
      s.phase[i] = RIDE;
      s.mode[i] = MODE.chase;
      s.timer[i] = STAG.turns;
      s.walk(i);
      return;
    }
    s.phase[i] = LEAP;
    s.timer[i] = art.air + STAG.turns;
    // (The mark it goes for lies at goalX, goalZ.)
    s.toss(i, s.goalX[i], s.goalZ[i], art.air, STAG.turns);
    c.hazards.cues?.emit("stagLeap", s.x[i], s.z[i], art.air);
    return;
  }
  if (s.phase[i] === LEAP) {
    if (s.timer[i] > 0) return;
    s.phase[i] = RIDE;
    s.mode[i] = MODE.chase;
    s.timer[i] = art.every;
    s.walk(i);
    return;
  }
  const herd = herdOf(c.herds, s.uid[i]) ?? alone(c, i);
  s.phase[i] = RIDE;
  const place = herd.at.indexOf(i);
  const lead = herd.at[(herd.at.length - 1) >> 1];
  s.mode[i] = MODE.chase;
  const d = Math.hypot(c.hx - s.x[i], c.hz - s.z[i]);
  if (d > LOST || place < 0) return;
  if (i !== lead) {
    abreast(c, i, lead, place - ((herd.at.length - 1) >> 1));
    return;
  }
  if (d < STAG.seen && beat(c, i, STAG.treads)) {
    const { x, z, dirX, dirZ } = aimed(c, i);
    c.hazards.cues?.emit("herdTreads", x, z, herd.at.length, Math.atan2(dirZ, dirX));
  }
  if (s.timer[i] > 0 || d < STAG.least) {
    // Out again, away from the hero, and round them until they can take another run-up.
    const side = (s.uid[i] & 1) === 0 ? 1 : -1;
    s.veer[i] = side * (d < STAG.near ? 2.7 : d > STAG.far ? 0.6 : 1.6);
    return;
  }
  if (d > art.reach) return;
  if (c.busy[s.kind[i]] + herd.at.length > STAG.atOnce) return;
  // All three at once, side by side as they ride.
  const { hx, hz } = c;
  const { dirX, dirZ } = aimed(c, i);
  for (let k = 0; k < herd.at.length; k++) {
    const j = herd.at[k];
    if (s.phase[j] !== RIDE) continue;
    const off = (k - (herd.at.length - 1) / 2) * STAG.apart;
    c.hx = hx - dirZ * off;
    c.hz = hz + dirX * off;
    strike(c, j, art);
    s.goalX[j] = c.hx;
    s.goalZ[j] = c.hz;
  }
  c.hx = hx;
  c.hz = hz;
}

/** Beside the one in the middle, `side` places to its right (negative: to its left). */
function abreast(c: ForestStep, i: number, lead: number, side: number): void {
  const { swarm: s } = c;
  const d = Math.hypot(c.hx - s.x[lead], c.hz - s.z[lead]) || 1;
  const dirX = (c.hx - s.x[lead]) / d;
  const dirZ = (c.hz - s.z[lead]) / d;
  const x = s.x[lead] - dirZ * side * STAG.apart + dirX * 0.4;
  const z = s.z[lead] + dirX * side * STAG.apart + dirZ * 0.4;
  if (Math.hypot(x - s.x[i], z - s.z[i]) < 0.4) return;
  s.mode[i] = MODE.goal;
  s.goalX[i] = x;
  s.goalZ[i] = z;
  s.goalSpeed[i] = s.speedOf(lead) * STAG.catchUp;
}
