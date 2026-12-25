import { ENEMIES } from "../../../content/enemies";
import { ENEMY_ARTS } from "../../../content/enemyArts";
import { ANTLER } from "../../../content/lands/forest/ways";
import { ANIM, MODE } from "../../EnemySwarm";
import { LOST, OWN, STRIKE, claim, flying, strike, type ForestStep } from "./step";

/** It draws three arrows. */
const AIM = OWN;
const AIM_COLOR = 0xff2a55;
const DEF = ENEMIES.antlerArcher;
const LINE = 1.4;

/** `fn` for every arrow of a volley along (dirX, dirZ). */
function fan(dirX: number, dirZ: number, fn: (x: number, z: number) => void): void {
  const { count, spread } = DEF.fan;
  for (let k = 0; k < count; k++) {
    const a = -spread / 2 + (spread * k) / (count - 1);
    fn(dirX * Math.cos(a) - dirZ * Math.sin(a), dirX * Math.sin(a) + dirZ * Math.cos(a));
  }
}

/**
 * 鹿角弓手: goes round the hero at a distance and bounds away from them like a deer. Three arrows in a
 * fan; every third volley goes up and comes down behind the hero.
 */
export function antlerArcher(c: ForestStep, i: number): void {
  const { swarm: s, hazards, now } = c;
  s.timer[i] -= c.dt;
  if (s.phase[i] === AIM || s.phase[i] === STRIKE) {
    if (s.timer[i] > 0) return;
    if (s.phase[i] === AIM) {
      const { shotSpeed, shotDamage, range } = DEF;
      fan(s.goalX[i], s.goalZ[i], (x, z) =>
        hazards.shoot(
          s.x[i] + x * 0.5,
          s.z[i] + z * 0.5,
          x,
          z,
          shotSpeed,
          shotDamage * s.mightOf(i),
          range * LINE,
          undefined,
          0,
          undefined,
          { look: "arrow" },
        ),
      );
    }
    s.phase[i] = 0;
    s.turns[i]++;
    s.timer[i] = DEF.cooldown - DEF.windup;
    s.mode[i] = MODE.chase;
    s.walk(i);
    return;
  }
  s.mode[i] = MODE.chase;
  const x = s.x[i];
  const z = s.z[i];
  const d = Math.hypot(c.hx - x, c.hz - z) || 1;
  const dirX = (c.hx - x) / d;
  const dirZ = (c.hz - z) / d;
  if (d > LOST || flying(c, i)) return;
  const { atOnce, keeps, shy, bound, air, rest } = ANTLER;
  if (d < shy && now >= s.goalSpeed[i] && !s.isRooted(i)) {
    // (Nobody walks at `goalSpeed` here: it holds when the next bound may come.)
    s.goalSpeed[i] = now + rest;
    s.toss(i, x - dirX * bound, z - dirZ * bound, air, 0);
    hazards.cues?.emit("deerBound", x, z, 0, Math.atan2(-dirZ, -dirX));
    return;
  }
  if (s.timer[i] <= 0 && d <= DEF.range && c.busy[s.kind[i]] < atOnce) {
    if ((s.turns[i] + s.uid[i]) % 3 === 2) {
      strike(c, i, ENEMY_ARTS.antlerArcher!);
      return;
    }
    c.busy[s.kind[i]]++;
    s.phase[i] = AIM;
    s.mode[i] = MODE.hold;
    s.timer[i] = DEF.windup;
    s.goalX[i] = dirX;
    s.goalZ[i] = dirZ;
    s.act(i, ANIM.attack, DEF.windup + 0.2);
    claim(c, i, () =>
      fan(dirX, dirZ, (ax, az) =>
        hazards.warning(now, DEF.windup, {
          shape: "line",
          x,
          z,
          dirX: ax,
          dirZ: az,
          length: DEF.range * LINE,
          width: 0.12,
          color: AIM_COLOR,
        }),
      ),
    );
    return;
  }
  const near = d < DEF.range * keeps;
  if (near) s.veer[i] = ((s.uid[i] & 1) === 0 ? 1 : -1) * (d < shy ? 2.1 : 1.55);
}

/** Is it drawing (it counts among those at it)? */
export const drawing = (phase: number): boolean => phase === AIM;
