import { ENEMY_ARTS } from "../../../content/enemyArts";
import { FORESTER } from "../../../content/lands/forest/ways";
import { MODE } from "../../EnemySwarm";
import { LOST, OWN, STRIKE, beat, strike, type ForestStep } from "./step";

/** It goes round the hero until its next cut. */
const ROUND = OWN;

/**
 * 林地斥候: comes in from the flank, cuts once, springs back and goes round the hero before the next cut.
 * Until it is close it is hard to make out.
 */
export function forester(c: ForestStep, i: number): void {
  const { swarm: s } = c;
  const art = ENEMY_ARTS.forester!;
  const d = Math.hypot(c.hx - s.x[i], c.hz - s.z[i]);
  const side = (s.uid[i] & 1) === 0 ? 1 : -1;
  s.timer[i] -= c.dt;
  s.faint[i] = s.phase[i] !== STRIKE && d > FORESTER.shows ? 1 : 0;
  // Who looks closely sees the grass move.
  if (s.faint[i] === 1 && d < FORESTER.stirs && beat(c, i, FORESTER.stirsEvery))
    c.hazards.cues?.emit("grassStirs", s.x[i], s.z[i]);
  if (s.phase[i] === STRIKE) {
    if (s.timer[i] > 0) return;
    s.phase[i] = ROUND;
    s.mode[i] = MODE.chase;
    s.timer[i] = art.every + (s.uid[i] % 5) * FORESTER.uneven;
    s.walk(i);
    if (s.isRooted(i)) return;
    const { spring, air } = FORESTER;
    s.toss(i, s.x[i] - s.goalX[i] * spring, s.z[i] - s.goalZ[i] * spring, air, 0);
    return;
  }
  s.mode[i] = MODE.chase;
  if (d > LOST) return;
  if (s.phase[i] === ROUND) {
    const { near, far } = FORESTER;
    s.veer[i] = side * (d < near ? 2 : d > far ? 0.95 : 1.5);
    if (s.timer[i] <= 0) s.phase[i] = 0;
    return;
  }
  if (d > art.reach) {
    // The nearer it comes, the farther it bears off to the side.
    s.veer[i] = side * FORESTER.flank * Math.min(1, Math.max(0, (FORESTER.straight - d) / 4));
    return;
  }
  if (c.busy[s.kind[i]] >= FORESTER.atOnce) {
    s.phase[i] = ROUND;
    s.timer[i] = FORESTER.wait;
    return;
  }
  strike(c, i, art);
}
