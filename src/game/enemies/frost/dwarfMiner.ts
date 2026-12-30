import { LOOK_COLORS } from "../../../content/enemyArts";
import { DIG } from "../../../content/lands/frost/ways";
import { ANIM, MODE } from "../../EnemySwarm";
import { yawToward } from "../../angles";
import { LOST, OWN, beat, claim, flying, type FrostStep } from "./step";

/** He digs himself in, is under the snow, comes up through a marked ring, and is dazed. */
const DIGS = OWN;
const UNDER = OWN + 1;
const COMES_UP = OWN + 2;
const DAZED = OWN + 3;
/** Who finds enough others at it looks again after this long (s). */
const LOOKS = 0.4;
/** Under the snow he throws some of it up behind him every so often (s). */
const THROWS = 0.22;

/** Is he at it (he counts among those under the snow)? */
export const digging = (phase: number): boolean => phase >= DIGS && phase <= COMES_UP;

/** Is he under the ring he will come up through? */
export const comingUp = (phase: number): boolean => phase === COMES_UP;
/** Does he stand there with his head spinning? */
export const isDazed = (phase: number): boolean => phase === DAZED;

/** 矮人礦工: digs himself in, runs under the snow as a mound, and comes up beside the hero pick first. */
export function dwarfMiner(c: FrostStep, i: number): void {
  const { swarm: s } = c;
  if (s.away[i]) return;
  s.timer[i] -= c.dt;
  if (s.phase[i] === DIGS && s.timer[i] <= 0 && !s.isRooted(i)) {
    s.phase[i] = UNDER;
    s.timer[i] = DIG.longest;
    s.away[i] = 1;
    c.hazards.cues?.emit("minerDigs", s.x[i], s.z[i]);
    return;
  }
  if (s.phase[i] !== 0) {
    if (s.timer[i] > 0) return;
    s.phase[i] = 0;
    s.timer[i] = DIG.every;
    s.walk(i);
  }
  s.mode[i] = MODE.chase;
  const d = Math.hypot(c.hx - s.x[i], c.hz - s.z[i]);
  if (s.timer[i] > 0 || d < DIG.from || d > DIG.to || s.isRooted(i) || flying(c, i)) return;
  if (c.busy[s.kind[i]] >= DIG.atOnce) {
    s.timer[i] = LOOKS;
    return;
  }
  c.busy[s.kind[i]]++;
  s.phase[i] = DIGS;
  s.mode[i] = MODE.hold;
  s.timer[i] = DIG.takes;
  s.act(i, ANIM.attack, DIG.takes);
}

/**
 * Under the snow, whatever else goes on: to a place beside the hero, then up. Nobody stays there for good,
 * and while the hero is not to be seen he comes up without a blow.
 */
export function burrow(c: FrostStep, i: number): void {
  const { swarm: s, now } = c;
  if (!s.away[i] || s.phase[i] < UNDER || s.phase[i] > COMES_UP) return;
  s.timer[i] -= c.dt;
  const seen = Math.hypot(c.hx - s.x[i], c.hz - s.z[i]) < LOST;
  if (!seen || s.named[i] || s.phase[i] === COMES_UP) {
    if (s.timer[i] <= 0 || !seen || s.named[i]) surface(c, i);
    return;
  }
  // Each to a side of his own, so that they do not all come up in one place.
  const a = s.uid[i] * 2.4;
  const dx = c.hx + Math.cos(a) * DIG.beside - s.x[i];
  const dz = c.hz + Math.sin(a) * DIG.beside - s.z[i];
  const d = Math.hypot(dx, dz);
  const step = DIG.speed * c.dt;
  if (d > step && s.timer[i] > 0) {
    s.x[i] += (dx / d) * step;
    s.z[i] += (dz / d) * step;
    s.yaw[i] = yawToward(dx, dz);
    if (beat(c, i, THROWS)) c.hazards.cues?.emit("minerTunnels", s.x[i], s.z[i], 1, Math.atan2(dz, dx));
    return;
  }
  s.phase[i] = COMES_UP;
  s.timer[i] = DIG.warn;
  claim(c, i, () =>
    c.hazards.strike(now, DIG.warn, DIG.damage * s.mightOf(i), {
      shape: "circle",
      x: s.x[i],
      z: s.z[i],
      radius: DIG.radius,
      look: "frost",
      color: LOOK_COLORS.frost,
    }),
  );
}

function surface(c: FrostStep, i: number): void {
  const { swarm: s } = c;
  s.away[i] = 0;
  s.moveTo(i, s.x[i], s.z[i]);
  s.phase[i] = DAZED;
  s.mode[i] = MODE.hold;
  s.timer[i] = DIG.dazed;
  s.act(i, ANIM.attack, 0.5);
  c.hazards.cues?.emit("minerUp", s.x[i], s.z[i], DIG.radius);
}
