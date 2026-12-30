import { ENEMY_ARTS } from "../../../content/enemyArts";
import { WEDGE } from "../../../content/lands/frost/ways";
import { MODE } from "../../EnemySwarm";
import { LOST, STRIKE, beat, flying, strike, type FrostStep } from "./step";
import { FALTERS, seat, type Wedge } from "./Wedges";

/** Who finds enough others at it looks again after this long (s). */
const LOOKS = 0.3;
/** Whoever the hero comes this near to (m) turns on them, whatever the others do. */
const TURNS_ON = 2.8;
/** On his own he looks for a leader every so often (s). */
const SEEKS = 1;

/**
 * 霜原獸兵: come in wedges of five, quicker and harder to shove as long as their leader lives. Near the hero
 * everybody strikes for himself, straight down.
 */
export function frostGrunt(c: FrostStep, i: number): void {
  const { swarm: s } = c;
  const art = ENEMY_ARTS.frostGrunt!;
  s.timer[i] -= c.dt;
  const phase = s.phase[i];
  if (phase === STRIKE || phase === FALTERS) {
    s.mode[i] = MODE.hold;
    if (s.timer[i] > 0) return;
    if (phase === STRIKE) {
      s.timer[i] = art.every;
      s.turns[i]++;
    }
    s.phase[i] = 0;
    s.walk(i);
  }
  s.mode[i] = MODE.chase;
  const d = Math.hypot(c.hx - s.x[i], c.hz - s.z[i]);
  if (d > LOST) return;
  const wedge = c.wedges.of(s.uid[i]);
  if (!wedge) {
    if (beat(c, i, SEEKS)) c.wedges.fallIn(c, i);
  } else {
    s.brace(i);
    if (i === wedge.lead) {
      if (wedge.waits) s.mode[i] = MODE.hold;
    } else if (!wedge.loose && d > TURNS_ON) follow(c, i, wedge);
  }
  if (s.timer[i] > 0 || d > art.reach || flying(c, i)) return;
  if (c.busy[s.kind[i]] >= WEDGE.atOnce) {
    s.timer[i] = LOOKS;
    return;
  }
  strike(c, i, art);
}

/** To his place behind the leader, faster if he has fallen behind. */
function follow(c: FrostStep, i: number, wedge: Wedge): void {
  const { swarm: s } = c;
  const { lead, way, uids } = wedge;
  const [x, z] = seat(s.x[lead], s.z[lead], way, uids.indexOf(s.uid[i]));
  const late = Math.hypot(x - s.x[i], z - s.z[i]);
  // Toward a point ahead of his place, or he would stop and go: he is never quite there.
  const on = wedge.waits ? 0 : 0.9;
  s.mode[i] = MODE.goal;
  s.goalX[i] = x + Math.cos(way) * on;
  s.goalZ[i] = z + Math.sin(way) * on;
  s.goalSpeed[i] = s.speedOf(lead) * Math.min(WEDGE.catchUp, 0.9 + late * 0.5);
}
