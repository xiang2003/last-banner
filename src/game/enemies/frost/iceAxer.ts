import { FROST_ARTS } from "../../../content/lands/frost/crowd";
import { SKATE } from "../../../content/lands/frost/ways";
import { MODE } from "../../EnemySwarm";
import { release } from "../arts";
import { LOST, OWN, STRIKE, aimed, beat, flying, strike, type FrostStep } from "./step";

const art = FROST_ARTS.iceAxer;
/** How long his axe is on its way at the most (s). */
const FLIES = (art.reach + art.past + art.back) / art.speed;
/** Who finds enough others at it looks again after this long (s). */
const LOOKS = 0.4;
/** His axe is on its way: its marks still lie there, so he counts among those who are at it. */
const THROWN = OWN;
export const throwing = (phase: number): boolean => phase === THROWN;

/**
 * 霜斧手: sends his axe over the ice, along two ways that are both shown. While he waits for the next throw
 * he glides round the hero, now to this side, now to that.
 */
export function iceAxer(c: FrostStep, i: number): void {
  const { swarm: s } = c;
  s.timer[i] -= c.dt;
  if (s.phase[i] === STRIKE) {
    if (s.timer[i] > 0) return;
    const way = Math.atan2(s.goalZ[i] - s.z[i], s.goalX[i] - s.x[i]);
    c.hazards.actor = s.uid[i];
    release(art, c.hazards, c.now, aimed(c, i, s.goalX[i], s.goalZ[i]));
    c.hazards.actor = 0;
    c.hazards.cues?.emit("axeSlides", s.x[i], s.z[i], 0, way);
    s.phase[i] = THROWN;
    s.turns[i]++;
    s.timer[i] = art.every;
    s.walk(i);
  } else if (throwing(s.phase[i]) && s.timer[i] < art.every - FLIES) {
    s.phase[i] = 0;
  }
  const dx = c.hx - s.x[i];
  const dz = c.hz - s.z[i];
  const d = Math.hypot(dx, dz) || 1;
  if (d > art.reach * SKATE.keeps || d > LOST) {
    s.mode[i] = MODE.chase;
    if (d > art.reach) return;
  } else if (glides(c, i, dx / d, dz / d)) return;
  else s.mode[i] = MODE.hold;
  if (s.timer[i] > 0 || flying(c, i)) return;
  if (c.busy[s.kind[i]] >= SKATE.atOnce) {
    s.timer[i] = LOOKS;
    return;
  }
  strike(c, i, art);
  // (It flies along the ways that are shown now, wherever the hero is by then.)
  s.goalX[i] = c.hx;
  s.goalZ[i] = c.hz;
}

/** Every so often he pushes himself off and glides across, (dirX, dirZ) being the way to the hero. */
function glides(c: FrostStep, i: number, dirX: number, dirZ: number): boolean {
  const { swarm: s } = c;
  // His own clock, the one `beat` goes by.
  const t = (c.now + s.uid[i] * 0.37) / SKATE.every;
  const on = (t % 1) * SKATE.every;
  if (on >= SKATE.takes || s.isRooted(i) || flying(c, i)) return false;
  const side = Math.floor(t) % 2 === 0 ? 1 : -1;
  s.mode[i] = MODE.dash;
  s.goalX[i] = -dirZ * side;
  s.goalZ[i] = dirX * side;
  // Fast at first, and out of it as he runs down.
  s.goalSpeed[i] = ((SKATE.far * 2) / SKATE.takes) * (1 - on / SKATE.takes);
  if (beat(c, i, SKATE.every))
    c.hazards.cues?.emit("axerGlides", s.x[i], s.z[i], SKATE.far, Math.atan2(dirX * side, -dirZ * side));
  return true;
}
