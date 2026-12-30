import { BALANCE } from "../../../content/balance";
import { BOAR } from "../../../content/lands/frost/ways";
import { ANIM, MODE } from "../../EnemySwarm";
import { LOST, OWN, beat, claim, find, flying, type FrostStep } from "./step";

const AIM_COLOR = 0xff2a55;
/** It paws the ground, runs down its lane, and sticks in the snow if nobody stood in its way. */
const PAWS = OWN;
const RUNS = OWN + 1;
const STUCK = OWN + 2;
/** How often it scrapes, and throws up the snow beside it (s). */
const SCRAPES = 0.32;
const PLOUGHS = 0.09;
/** It gores this far before its middle (m): farther than its body reaches, so that the blow comes first. */
const TUSKS = 1.15;
/** It brushes past the hero this far from their middle (m). */
const PAST = 1.2;
/** Pushed farther off its lane than this (m) it does not set off. */
const ASIDE = 1.5;
/** For a run-up it goes back so much farther than it must (m), so fast (m/s). */
const BACKS = 1.2;
const TROT = 3.8;
/** Who finds enough others at it looks again after this long (s). */
const LOOKS = 0.4;

/** The lane somebody is about to run down, or runs down. */
export interface Lane {
  readonly uid: number;
  readonly x: number;
  readonly z: number;
  readonly dirX: number;
  readonly dirZ: number;
  /** Has it gored the hero on it? */
  struck: boolean;
  /** So far to the side of its middle it runs (m): past the hero, once it has. */
  side: number;
}

/** Is it about to run, or running? */
export const charging = (phase: number): boolean => phase === PAWS || phase === RUNS;
/** Does it stick in the snow? */
export const isStuck = (phase: number): boolean => phase === STUCK;

/**
 * 野豬騎兵: paws the ground, then runs down a marked lane far past the hero. If nobody stood in it, it ends
 * in the snow, dazed and easy to hurt.
 */
export function boarRider(c: FrostStep, i: number): void {
  const { swarm: s } = c;
  s.timer[i] -= c.dt;
  if (s.phase[i] === STUCK) {
    if (s.timer[i] <= 0) rest(c, i, BOAR.every);
    return;
  }
  const dx = c.hx - s.x[i];
  const dz = c.hz - s.z[i];
  const d = Math.hypot(dx, dz) || 1;
  if (charging(s.phase[i])) {
    const lane = laneOf(c, s.uid[i]);
    // (Out of sight while two fight a duel: nobody runs then.)
    if (!lane || d > LOST) giveUp(c, i);
    else if (s.phase[i] === PAWS) paws(c, i, lane);
    else runs(c, i, lane);
    return;
  }
  s.mode[i] = MODE.chase;
  if (s.timer[i] > 0 || d > BOAR.reach || s.isRooted(i) || flying(c, i)) return;
  if (c.busy[s.kind[i]] >= BOAR.atOnce) {
    s.timer[i] = LOOKS;
    return;
  }
  if (d < BOAR.least) {
    // Too near for a run-up: back it goes first.
    s.mode[i] = MODE.goal;
    s.goalX[i] = c.hx - (dx / d) * (BOAR.least + BACKS);
    s.goalZ[i] = c.hz - (dz / d) * (BOAR.least + BACKS);
    s.goalSpeed[i] = TROT;
    return;
  }
  c.busy[s.kind[i]]++;
  s.phase[i] = PAWS;
  s.timer[i] = BOAR.paws;
  // A run at no speed: it stands, and looks down its lane instead of after the hero.
  s.mode[i] = MODE.dash;
  s.goalX[i] = dx / d;
  s.goalZ[i] = dz / d;
  s.goalSpeed[i] = 0;
  s.act(i, ANIM.attack, BOAR.paws);
  mark(c, i, dx / d, dz / d);
}

/** Show the lane from where it stands. */
function mark(c: FrostStep, i: number, dirX: number, dirZ: number): void {
  const { swarm: s, lanes } = c;
  for (let k = lanes.length - 1; k >= 0; k--) {
    const j = find(c, lanes[k].uid);
    if (j < 0 || j === i || !s.isAlive(j) || !charging(s.phase[j])) lanes.splice(k, 1);
  }
  const lane: Lane = { uid: s.uid[i], x: s.x[i], z: s.z[i], dirX, dirZ, struck: false, side: 0 };
  lanes.push(lane);
  const lasts = BOAR.paws + BOAR.lane / BOAR.speed;
  const { x, z } = lane;
  claim(
    c,
    i,
    () =>
      c.hazards.warning(c.now, lasts, {
        shape: "line",
        x,
        z,
        dirX,
        dirZ,
        length: BOAR.lane,
        width: BOAR.half,
        color: AIM_COLOR,
      }),
    lasts + 0.5,
  );
}

function laneOf({ lanes }: FrostStep, uid: number): Lane | null {
  for (const lane of lanes) if (lane.uid === uid) return lane;
  return null;
}

/** How far (x, z) is to the side of the lane (m). */
const across = (lane: Lane, x: number, z: number): number =>
  (x - lane.x) * lane.dirZ - (z - lane.z) * lane.dirX;
/** How far down the lane (x, z) is (m). */
const along = (lane: Lane, x: number, z: number): number =>
  (x - lane.x) * lane.dirX + (z - lane.z) * lane.dirZ;

function paws(c: FrostStep, i: number, lane: Lane): void {
  const { swarm: s } = c;
  const { cues } = c.hazards;
  const way = Math.atan2(lane.dirZ, lane.dirX);
  if (s.timer[i] > 0) {
    if (beat(c, i, SCRAPES)) cues?.emit("boarPaws", s.x[i], s.z[i], 1, way);
    return;
  }
  if (s.isRooted(i) || flying(c, i) || Math.abs(across(lane, s.x[i], s.z[i])) > ASIDE) {
    giveUp(c, i);
    return;
  }
  s.phase[i] = RUNS;
  s.timer[i] = BOAR.lane / BOAR.speed + 0.1;
  s.goalSpeed[i] = BOAR.speed;
  s.walk(i);
  cues?.emit("boarRuns", s.x[i], s.z[i], BOAR.lane, way);
}

function runs(c: FrostStep, i: number, lane: Lane): void {
  const { swarm: s, hazards } = c;
  const { dirX, dirZ } = lane;
  const far = along(lane, s.x[i], s.z[i]);
  // Whoever pushes it, it keeps to its lane.
  const back = Math.max(-1, Math.min(1, (across(lane, s.x[i], s.z[i]) - lane.side) * 2));
  s.goalX[i] = dirX - dirZ * back;
  s.goalZ[i] = dirZ + dirX * back;
  if (beat(c, i, PLOUGHS)) hazards.cues?.emit("boarPloughs", s.x[i], s.z[i], 1, Math.atan2(dirZ, dirX));
  const ahead = along(lane, c.hx, c.hz) - far;
  const aside = across(lane, c.hx, c.hz);
  const { radius } = BALANCE.hero;
  if (!lane.struck && ahead > -radius && ahead < TUSKS + radius && Math.abs(aside) < BOAR.half + radius) {
    lane.struck = true;
    // On it goes, past them on the side where there is more room.
    lane.side = aside + (aside > 0 ? -PAST : PAST);
    hazards.strike(c.now, 0, BOAR.damage * s.mightOf(i), {
      shape: "line",
      x: lane.x + dirX * far,
      z: lane.z + dirZ * far,
      dirX,
      dirZ,
      length: TUSKS,
      width: BOAR.half,
      color: AIM_COLOR,
    });
  }
  if (far < BOAR.lane - 0.4 && s.timer[i] > 0 && !s.isRooted(i)) return;
  hazards.withdraw(s.uid[i]);
  if (lane.struck) {
    rest(c, i, BOAR.every);
    return;
  }
  s.phase[i] = STUCK;
  s.timer[i] = BOAR.stuck;
  s.goalSpeed[i] = 0;
  s.act(i, ANIM.attack, BOAR.stuck);
  s.expose(i, c.now + BOAR.stuck);
  hazards.cues?.emit("boarStuck", s.x[i], s.z[i], BOAR.stuck, Math.atan2(dirZ, dirX));
}

/** Held fast, or with nobody to run at: the lane is taken back. */
function giveUp(c: FrostStep, i: number): void {
  c.hazards.withdraw(c.swarm.uid[i]);
  rest(c, i, BOAR.every / 2);
}

function rest({ swarm: s }: FrostStep, i: number, seconds: number): void {
  s.phase[i] = 0;
  s.goalSpeed[i] = 0;
  s.mode[i] = MODE.chase;
  s.timer[i] = seconds;
  s.turns[i]++;
  s.walk(i);
}
