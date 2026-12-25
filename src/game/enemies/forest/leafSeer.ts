import { ENEMIES } from "../../../content/enemies";
import { ENEMY_ARTS } from "../../../content/enemyArts";
import { SEER } from "../../../content/lands/forest/ways";
import { ANIM, MODE, type EnemySwarm } from "../../EnemySwarm";
import { release } from "../arts";
import { LOST, OWN, STRIKE, aimed, find, strike, type ForestStep } from "./step";

/** It whispers to its leaves. */
const WHISPER = OWN;

/** Whom a seer looks after, by uid, and how many of its leaves were left there. */
export interface Bond {
  seer: number;
  ally: number;
  left: number;
}

/** The toughest of the crowd near a seer whom no leaves circle yet. (One search at a time.) */
const search = { swarm: null as EnemySwarm | null, seer: 0, best: -1 };
const weigh = (j: number): void => {
  const s = search.swarm!;
  if (s.kind[j] === search.seer || !s.common(j) || s.leaves[j] > 0) return;
  if (search.best < 0 || s.maxHp[j] > s.maxHp[search.best]) search.best = j;
};
function toughest(s: EnemySwarm, i: number): number {
  search.swarm = s;
  search.seer = s.kind[i];
  search.best = -1;
  s.forEachAliveInRadius(s.x[i], s.z[i], SEER.reach, weigh);
  return search.best;
}

/**
 * 葉語者: keeps behind one of the crowd and gives it leaves that circle round it, each of which takes one
 * blow. With its leaves gone, or nobody there, it throws two that fly out in a curve and come back.
 */
export function leafSeer(c: ForestStep, i: number): void {
  const { swarm: s, bonds } = c;
  const uid = s.uid[i];
  s.timer[i] -= c.dt;
  if (s.phase[i] === STRIKE) {
    if (s.timer[i] > 0) return;
    const art = ENEMY_ARTS.leafSeer!;
    // (At the place it has marked, wherever the hero is by now.)
    release(art, c.hazards, c.now, aimed(c, i, s.goalX[i], s.goalZ[i]));
    rest(c, i, art.every);
    return;
  }
  let k = bonds.length - 1;
  while (k >= 0 && bonds[k].seer !== uid) k--;
  const j = k < 0 ? -1 : find(c, bonds[k].ally);
  if (s.phase[i] === WHISPER) {
    if (s.timer[i] > 0) return;
    if (j >= 0 && s.isAlive(j)) {
      s.leaves[j] = bonds[k].left = SEER.leaves;
      c.hazards.cues?.emit("leavesGiven", s.x[j], s.z[j], s.kinds[s.kind[j]].radius, s.uid[j]);
    }
    rest(c, i, ENEMIES.leafSeer.castEvery);
    return;
  }
  const { hx, hz } = c;
  let dx = s.x[i] - hx;
  let dz = s.z[i] - hz;
  const d = Math.hypot(dx, dz) || 1;
  if (d > LOST) {
    s.mode[i] = MODE.chase;
    return;
  }
  s.mode[i] = MODE.goal;
  s.goalSpeed[i] = 0;
  if (j >= 0) {
    // On the far side of whom it protects.
    dx = s.x[j] - hx;
    dz = s.z[j] - hz;
    const far = Math.hypot(dx, dz) || 1;
    s.goalX[i] = s.x[j] + (dx / far) * SEER.behind;
    s.goalZ[i] = s.z[j] + (dz / far) * SEER.behind;
  } else {
    s.goalX[i] = hx + (dx / d) * SEER.distance;
    s.goalZ[i] = hz + (dz / d) * SEER.distance;
  }
  if (s.timer[i] > 0 || (j >= 0 && s.leaves[j] > 0)) return;
  // Its hands are free. First its leaves for somebody else, then those it throws, in turn.
  const art = ENEMY_ARTS.leafSeer!;
  const may = d <= art.reach && c.busy[s.kind[i]] < SEER.atOnce;
  const ally = j >= 0 ? j : toughest(s, i);
  if (may && (ally < 0 || s.turns[i] % 2 === 1)) {
    strike(c, i, art, ANIM.cast);
    // There the two will meet.
    s.goalX[i] = hx;
    s.goalZ[i] = hz;
    return;
  }
  if (ally < 0) {
    s.timer[i] = SEER.looks;
    return;
  }
  if (k < 0) bonds.push({ seer: uid, ally: s.uid[ally], left: 0 });
  s.phase[i] = WHISPER;
  s.mode[i] = MODE.hold;
  s.timer[i] = SEER.casts;
  s.act(i, ANIM.cast, SEER.casts);
}

function rest({ swarm: s }: ForestStep, i: number, seconds: number): void {
  s.phase[i] = 0;
  s.turns[i]++;
  s.timer[i] = seconds;
  s.walk(i);
}

/** Leaves that have been struck off are told of; without their seer the others fall as well. */
export function tend(c: ForestStep): void {
  const { swarm: s, hazards, bonds } = c;
  for (let k = bonds.length - 1; k >= 0; k--) {
    const b = bonds[k];
    const j = find(c, b.ally);
    const i = find(c, b.seer);
    const ally = j >= 0 && s.isAlive(j);
    const seer = i >= 0 && s.isAlive(i);
    if (j >= 0 && s.leaves[j] < b.left) {
      b.left = s.leaves[j];
      hazards.cues?.emit("leafStruck", s.x[j], s.z[j], b.left, b.ally);
    }
    if (ally && seer) continue;
    if (ally && s.leaves[j] > 0) {
      s.leaves[j] = 0;
      hazards.cues?.emit("leafStruck", s.x[j], s.z[j], 0, b.ally);
    }
    bonds.splice(k, 1);
  }
}
