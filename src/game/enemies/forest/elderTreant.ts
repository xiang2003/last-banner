import { ENEMIES, ENEMY_INDEX } from "../../../content/enemies";
import { CROWN } from "../../../content/lands/forest/ways";
import type { ForestStep } from "./step";

/** 遠古樹人: when half its strength is gone, saplings fall out of its crown (once). Else EnemyAI moves it. */
export function elderTreant(c: ForestStep, i: number): void {
  const { swarm: s, shaken } = c;
  if (s.hp[i] > s.maxHp[i] * CROWN.at || shaken.includes(s.uid[i])) return;
  shaken.push(s.uid[i]);
  if (shaken.length > 16) shaken.shift();
  const x = s.x[i];
  const z = s.z[i];
  const across = Math.atan2(c.hz - z, c.hx - x) + Math.PI / 2;
  const hp = c.baseHp * ENEMIES.treeling.hpMul;
  for (let k = 0; k < CROWN.saplings && s.summonRoom > 0; k++) {
    const j = s.spawnAt(x, z, hp, ENEMY_INDEX.treeling, c.hx, c.hz);
    if (j < 0) break;
    const a = across + k * Math.PI;
    s.toss(j, x + Math.cos(a) * CROWN.off, z + Math.sin(a) * CROWN.off, CROWN.air, 0.3);
  }
  c.hazards.cues?.emit("crownShaken", x, z, s.scale[i]);
}
