import { ENEMY_ARTS, LOOK_COLORS } from "../../../content/enemyArts";
import { THORNS, TREELING } from "../../../content/lands/forest/ways";
import { MODE } from "../../EnemySwarm";
import { LOST, OWN, STRIKE, claim, flying, strike, type ForestStep } from "./step";

/** It has taken root and is growing; it is a tree. */
const ROOTING = OWN;
const TREE = OWN + 1;

/**
 * 樹苗: slow and harmless to look at. One that is left alone takes root for a moment and stands up as a
 * tree twice its size, slower and far tougher, with a branch that sweeps the ground before it.
 */
export function treeling(c: ForestStep, i: number): void {
  const { swarm: s } = c;
  const d = Math.hypot(c.hx - s.x[i], c.hz - s.z[i]);
  switch (s.phase[i]) {
    case ROOTING:
      rooting(c, i);
      return;
    case STRIKE:
      s.timer[i] -= c.dt;
      if (s.timer[i] > 0) return;
      s.phase[i] = TREE;
      s.mode[i] = MODE.chase;
      s.timer[i] = ENEMY_ARTS.treeling!.every;
      s.walk(i);
      return;
    case TREE: {
      s.timer[i] -= c.dt;
      const art = ENEMY_ARTS.treeling!;
      if (s.timer[i] > 0 || d > art.reach || c.busy[s.kind[i]] >= TREELING.atOnce) return;
      strike(c, i, art);
      return;
    }
  }
  // The clock of a sapling runs forward: how long it has lived.
  s.timer[i] += c.dt;
  const { after, uneven, most, near, takes } = TREELING;
  if (s.timer[i] < after + (s.uid[i] % 8) * uneven || d > Math.min(near, LOST) || c.grown >= most) return;
  // (One that an omen has swollen already does not grow on top of it.)
  if (s.isRooted(i) || flying(c, i) || isTree(c, i)) return;
  c.grown++;
  s.phase[i] = ROOTING;
  s.mode[i] = MODE.hold;
  s.timer[i] = takes;
  s.goalX[i] = s.scale[i];
  claim(c, i, () =>
    c.hazards.warning(c.now, takes, {
      shape: "circle",
      x: s.x[i],
      z: s.z[i],
      radius: THORNS.radius,
      look: "venom",
      color: LOOK_COLORS.venom,
    }),
  );
  c.hazards.cues?.emit("treelingRoots", s.x[i], s.z[i], THORNS.radius, takes);
}

function rooting(c: ForestStep, i: number): void {
  const { swarm: s } = c;
  const { takes, size, tougher, pace } = TREELING;
  s.timer[i] -= c.dt;
  const share = Math.min(1, 1 - s.timer[i] / takes);
  s.scale[i] = s.goalX[i] * (1 + (size - 1) * share * share);
  if (s.timer[i] > 0) return;
  s.hp[i] *= tougher;
  s.maxHp[i] *= tougher;
  s.hasten(i, pace);
  s.phase[i] = TREE;
  s.mode[i] = MODE.chase;
  s.timer[i] = 0.6;
  s.walk(i);
  c.hazards.cues?.emit("treelingGrown", s.x[i], s.z[i], s.scale[i]);
}

/** How many of them stand there as trees, or are about to? */
export function treelingSeen(c: ForestStep, i: number): void {
  const phase = c.swarm.phase[i];
  if (phase === STRIKE || phase >= ROOTING) c.grown++;
}

/** Slain at (x, z), it leaves thorns: a tree more than a sapling. */
export function treelingFell(c: ForestStep, i: number): void {
  const { swarm: s } = c;
  c.thorns.grow(c.now, s.x[i], s.z[i], isTree(c, i) ? THORNS.wide : THORNS.radius);
}

/** Raised from the dead it is a sapling again. */
export function treelingRises(c: ForestStep, i: number): void {
  if (!isTree(c, i)) return;
  const { swarm: s } = c;
  s.scale[i] = s.kinds[s.kind[i]].scale;
  s.hasten(i, 1 / TREELING.pace);
}

/** Is it far larger than a sapling? */
const isTree = ({ swarm: s }: ForestStep, i: number): boolean => s.scale[i] > s.kinds[s.kind[i]].scale * 1.4;
