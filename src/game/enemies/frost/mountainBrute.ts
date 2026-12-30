import { ENEMY_ARTS, type ArtOf } from "../../../content/enemyArts";
import { BALL } from "../../../content/lands/frost/ways";
import { ANIM, MODE } from "../../EnemySwarm";
import { release } from "../arts";
import { LOST, OWN, STRIKE, aimed, flying, strike, type FrostStep } from "./step";

/** He rolls a snowball before him; and he beats the ground, once for every ring. */
const STOOPS = OWN;
const BEATS = OWN + 1;
/** Who finds another one at it looks again after this long (s). */
const LOOKS = 0.4;

/** Is he at it? */
export const heaving = (phase: number): boolean => phase === STOOPS || phase === BEATS;

/**
 * 雪山蠻王: a snowball down a lane, that grows, takes his own people along and bursts behind the hero; then
 * three rings along the ground, each open on another side.
 */
export function mountainBrute(c: FrostStep, i: number): void {
  const { swarm: s } = c;
  const art = ENEMY_ARTS.mountainBrute!;
  if (art.kind !== "wave") return;
  s.timer[i] -= c.dt;
  const dx = c.hx - s.x[i];
  const dz = c.hz - s.z[i];
  const d = Math.hypot(dx, dz) || 1;
  const phase = s.phase[i];
  if (phase === STRIKE || heaving(phase)) {
    if (d > LOST) {
      c.hazards.withdraw(s.uid[i]);
      rest(c, i, BALL.every);
    } else if (s.timer[i] <= 0) goOn(c, i, art);
    return;
  }
  s.mode[i] = MODE.chase;
  if (s.timer[i] > 0 || d > LOST || flying(c, i)) return;
  // One after the other; whoever stands too near for the ball gets the rings.
  const ball = s.turns[i] % 2 === 0 && d > BALL.least;
  if (d > (ball ? BALL.reach : art.reach)) return;
  if (c.busy[s.kind[i]] > 0) {
    s.timer[i] = LOOKS;
    return;
  }
  if (!ball) {
    strike(c, i, art, ANIM.cast);
    return;
  }
  c.busy[s.kind[i]]++;
  s.phase[i] = STOOPS;
  s.timer[i] = BALL.takes;
  // A run at no speed: he stands, and looks where it will roll instead of after the hero.
  s.mode[i] = MODE.dash;
  s.goalX[i] = dx / d;
  s.goalZ[i] = dz / d;
  s.goalSpeed[i] = 0;
  s.act(i, ANIM.attack, BALL.takes);
  const lane = Math.max(BALL.shortest, Math.min(BALL.lane, d - BALL.ahead + BALL.past));
  c.balls.form(c, i, dx / d, dz / d, lane);
}

/** What he has begun is ready. */
function goOn(c: FrostStep, i: number, art: ArtOf<"wave">): void {
  const { swarm: s } = c;
  const { cues } = c.hazards;
  if (s.phase[i] === STOOPS) {
    c.balls.push(c, s.uid[i]);
    rest(c, i, BALL.every);
    return;
  }
  if (s.phase[i] === STRIKE) {
    // (Every ring sets out by itself; he beats on until the last one has.)
    c.hazards.actor = s.uid[i];
    release(art, c.hazards, c.now, aimed(c, i));
    c.hazards.actor = 0;
    s.phase[i] = BEATS;
    s.goalSpeed[i] = art.rings;
  }
  cues?.emit("bruteBeats", s.x[i], s.z[i], 2.2);
  s.goalSpeed[i]--;
  if (s.goalSpeed[i] < 1) {
    rest(c, i, art.every);
    return;
  }
  s.timer[i] = art.gap;
  s.act(i, ANIM.cast, art.gap);
}

function rest({ swarm: s }: FrostStep, i: number, seconds: number): void {
  s.phase[i] = 0;
  s.goalSpeed[i] = 0;
  s.mode[i] = MODE.chase;
  s.timer[i] = seconds;
  s.turns[i]++;
  s.walk(i);
}
