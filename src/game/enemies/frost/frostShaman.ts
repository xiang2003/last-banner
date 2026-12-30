import { LOOK_COLORS } from "../../../content/enemyArts";
import { BREATH, SHAMAN, WALL } from "../../../content/lands/frost/ways";
import { angleFrom } from "../../angles";
import { ANIM, MODE } from "../../EnemySwarm";
import { LOST, OWN, beat, claim, flying, type FrostStep } from "./step";

/** He draws breath, breathes, or calls the ice up. */
const INHALES = OWN;
const BREATHES = OWN + 1;
const CALLS = OWN + 2;
/** So far ahead on his circle round the hero he walks (radians). */
const CIRCLES = 0.4;
/** Every so often his breath is to be seen (s). */
const PUFFS = 0.1;

/** Is he at it? */
export const chanting = (phase: number): boolean => phase >= INHALES && phase <= CALLS;

/**
 * 霜語薩滿: walks round the hero. Now he raises a wall of ice behind them, now he breathes a cone of cold
 * that turns after them, but slowly.
 */
export function frostShaman(c: FrostStep, i: number): void {
  const { swarm: s } = c;
  s.timer[i] -= c.dt;
  const dx = c.hx - s.x[i];
  const dz = c.hz - s.z[i];
  const d = Math.hypot(dx, dz) || 1;
  if (d > LOST) {
    // Nobody to be seen (two fight a duel): what he has begun is taken back.
    if (chanting(s.phase[i])) {
      c.hazards.withdraw(s.uid[i]);
      rest(c, i, WALL.every);
    }
    s.mode[i] = MODE.chase;
    return;
  }
  switch (s.phase[i]) {
    case INHALES:
      if (s.timer[i] <= 0) {
        s.phase[i] = BREATHES;
        s.timer[i] = (BREATH.ticks - 1) * BREATH.tick;
        s.act(i, ANIM.cast, s.timer[i]);
        blow(c, i, true);
      }
      return;
    case BREATHES:
      breathes(c, i);
      return;
    case CALLS:
      if (s.timer[i] > 0) return;
      c.ice.rise(c, i, s.goalX[i], s.goalZ[i], s.goalSpeed[i]);
      rest(c, i, WALL.every);
      return;
  }
  walkRound(c, i, dx, dz, d);
  if (s.timer[i] > 0 || flying(c, i) || c.busy[s.kind[i]] >= SHAMAN.atOnce) return;
  // One after the other; whom he cannot get near he cuts off instead.
  const wall = s.turns[i] % 2 === 0 || s.timer[i] < -SHAMAN.waits;
  if (wall ? d < WALL.least || d > WALL.reach : d > BREATH.reach) return;
  c.busy[s.kind[i]]++;
  if (wall) callUp(c, i, dx / d, dz / d);
  else drawBreath(c, i, dx / d, dz / d);
}

/** Round the hero he goes, near enough to be got at. */
function walkRound({ swarm: s, hx, hz }: FrostStep, i: number, dx: number, dz: number, d: number): void {
  const a = Math.atan2(-dz, -dx) + (s.uid[i] % 2 === 0 ? CIRCLES : -CIRCLES);
  const r = Math.max(SHAMAN.near, Math.min(SHAMAN.far, d));
  s.mode[i] = MODE.goal;
  s.goalX[i] = hx + Math.cos(a) * r;
  s.goalZ[i] = hz + Math.sin(a) * r;
  s.goalSpeed[i] = 0;
}

/** A line behind the hero, seen from him: there the ice comes up. */
function callUp(c: FrostStep, i: number, dirX: number, dirZ: number): void {
  const { swarm: s } = c;
  const x = c.hx + dirX * WALL.behind;
  const z = c.hz + dirZ * WALL.behind;
  s.phase[i] = CALLS;
  s.mode[i] = MODE.hold;
  s.timer[i] = WALL.takes;
  // (He stands still: these three keep where it comes up, and the way it stands.)
  s.goalX[i] = x;
  s.goalZ[i] = z;
  s.goalSpeed[i] = Math.atan2(dirX, -dirZ);
  s.act(i, ANIM.cast, WALL.takes);
  const half = ((WALL.blocks - 1) / 2) * WALL.apart;
  claim(c, i, () =>
    c.hazards.strike(c.now, WALL.takes, WALL.damage * s.mightOf(i), {
      shape: "line",
      x: x + dirZ * half,
      z: z - dirX * half,
      dirX: -dirZ,
      dirZ: dirX,
      length: half * 2,
      width: WALL.radius,
      look: "frost",
      color: LOOK_COLORS.frost,
    }),
  );
}

function drawBreath(c: FrostStep, i: number, dirX: number, dirZ: number): void {
  const { swarm: s } = c;
  s.phase[i] = INHALES;
  s.timer[i] = BREATH.takes;
  // A run at no speed: he stands, and looks where he breathes instead of after the hero.
  s.mode[i] = MODE.dash;
  s.goalX[i] = dirX;
  s.goalZ[i] = dirZ;
  s.goalSpeed[i] = 0;
  s.act(i, ANIM.cast, BREATH.takes);
  bite(c, i, BREATH.takes);
}

function breathes(c: FrostStep, i: number): void {
  const { swarm: s } = c;
  if (beat(c, i, PUFFS))
    c.hazards.cues?.emit("frostBreath", s.x[i], s.z[i], BREATH.radius, Math.atan2(s.goalZ[i], s.goalX[i]));
  const left = Math.ceil(s.timer[i] / BREATH.tick - 1e-3);
  if (left === Math.ceil((s.timer[i] + c.dt) / BREATH.tick - 1e-3)) return;
  blow(c, i, left > 0);
  if (left <= 0) rest(c, i, BREATH.every);
}

/** Where it has just bitten the cold lies for a moment; the next bite is shown, turned after the hero. */
function blow(c: FrostStep, i: number, more: boolean): void {
  const { swarm: s } = c;
  c.hazards.zone(c.now, BREATH.tick + 0.05, BREATH.slow, { ...cone(c, i), unseen: true });
  if (!more) return;
  const from = Math.atan2(s.goalZ[i], s.goalX[i]);
  const most = BREATH.turns * BREATH.tick;
  const off = angleFrom(from, Math.atan2(c.hz - s.z[i], c.hx - s.x[i]));
  const a = from + Math.max(-most, Math.min(most, off));
  s.goalX[i] = Math.cos(a);
  s.goalZ[i] = Math.sin(a);
  bite(c, i, BREATH.tick);
}

function bite(c: FrostStep, i: number, warn: number): void {
  claim(c, i, () => c.hazards.strike(c.now, warn, BREATH.damage * c.swarm.mightOf(i), cone(c, i)));
}

const cone = ({ swarm: s }: FrostStep, i: number) =>
  ({
    shape: "arc",
    x: s.x[i],
    z: s.z[i],
    dirX: s.goalX[i],
    dirZ: s.goalZ[i],
    halfAngle: BREATH.half,
    radius: BREATH.radius,
    look: "frost",
    color: LOOK_COLORS.frost,
  }) as const;

function rest({ swarm: s }: FrostStep, i: number, seconds: number): void {
  s.phase[i] = 0;
  s.goalSpeed[i] = 0;
  s.mode[i] = MODE.chase;
  s.timer[i] = seconds;
  s.turns[i]++;
  s.walk(i);
}
