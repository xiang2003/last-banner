import { MELODY } from "../../../content/soldierWays";
import type { Soldier } from "../Soldier";
import type { Field, Way } from "./Way";

const nearest = new Int32Array(1);
/** Where shots were caught (x, z pairs). */
const caught: number[] = [];
const note = (x: number, z: number): void => {
  caught.push(x, z);
};

/** 風琴師: a melody is a long gust that hurts whoever is in it, and parts them to the left and the right. */
export class WindPlayer implements Way {
  private played = 0;

  strikes(s: Soldier, t: number, damage: number, f: Field): void {
    const { swarm, now, cues } = f;
    const { far, half, shove, chorus, turn } = MELODY;
    const { x, z } = s.position;
    const d = Math.hypot(swarm.x[t] - x, swarm.z[t] - z) || 1;
    const [dirX, dirZ] = [(swarm.x[t] - x) / d, (swarm.z[t] - z) / d];
    const level = s.fx.way ?? 0;
    this.played++;
    cues?.emit("windMelody", x, z, far, Math.atan2(dirZ, dirX));
    swarm.forEachAliveInRadius(x + (dirX * far) / 2, z + (dirZ * far) / 2, far / 2 + half, (i) => {
      const [dx, dz] = [swarm.x[i] - x, swarm.z[i] - z];
      const along = dx * dirX + dz * dirZ;
      const across = dz * dirX - dx * dirZ;
      if (along < 0 || along > far || Math.abs(across) > half) return;
      const side = Math.abs(across) > 0.05 ? Math.sign(across) : swarm.uid[i] % 2 ? 1 : -1;
      f.hit(s, i, damage, swarm.x[i] + dirZ * side, swarm.z[i] - dirX * side, shove);
    });
    if (level >= 1) {
      cues?.emit("windChorus", x, z, chorus.radius);
      for (const o of f.army)
        if (o.alive && Math.hypot(o.position.x - x, o.position.z - z) <= chorus.radius) {
          o.tuneUntil = now + chorus.seconds;
          o.tune = chorus.haste;
        }
    }
    if (level >= 2 && this.played % turn.every === 0) this.turns(s, damage, f);
  }

  /** The enemy's shots about him fly back at whoever is nearest to where the wind caught them. */
  private turns(s: Soldier, damage: number, f: Field): void {
    const { radius, back, blow, most } = MELODY.turn;
    const { swarm, cues } = f;
    const { x, z } = s.position;
    caught.length = 0;
    if (!f.hazards?.takeShots(x, z, radius, note)) return;
    cues?.emit("windTurns", x, z, radius);
    for (let k = 0; k < Math.min(most * 2, caught.length); k += 2) {
      const [sx, sz] = [caught[k], caught[k + 1]];
      if (swarm.nearestAlive(sx, sz, 1, back, nearest) === 0) continue;
      const [j] = nearest;
      const [dx, dz] = [swarm.x[j] - sx, swarm.z[j] - sz];
      cues?.emit("shotBack", sx, sz, Math.hypot(dx, dz), Math.atan2(dz, dx));
      f.hit(s, j, damage * blow, sx, sz);
    }
  }
}
