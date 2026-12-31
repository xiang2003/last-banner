import { ENEMIES, ENEMY_INDEX, type EnemyDef, type EnemyId } from "../../content/enemies";
import { PLOY, type PloyId } from "../../content/ploys";
import type { Stage } from "../../content/stages";
import type { OmenContext, OmenHost } from "../omens/Omen";

/** Who plays the parts on this battlefield: its footmen, its fastest, its sturdiest, and its elite. */
export interface PloyCast {
  foot: EnemyId;
  rider: EnemyId;
  heavy: EnemyId;
  elite: EnemyId;
}

/** What a stratagem reaches of the run. */
export interface PloyHost extends OmenHost {
  /** Something else is going on, or will be within `seconds`: no time for a stratagem. */
  busy(seconds: number): boolean;
  /** Nobody but the hero may settle what is going on (a duel): no bag opens. */
  free(): boolean;
  /** Put a chest on the field. */
  chest(x: number, z: number): void;
}

export interface PloyContext extends PloyHost, OmenContext {
  cast: PloyCast;
  /** Those who have a part in what is played (uids): until it is over they do nothing else. */
  troupe: Set<number>;
}

/** Seen through, fallen for, or left alone until it was over. */
export type Outcome = "seen" | "fallen" | "ignored";

/** One stratagem while it is played, made anew each time. `update` tells how it ended, once it has. */
export interface Ploy {
  readonly id: PloyId;
  start(c: PloyContext): void;
  update(c: PloyContext): Outcome | null;
  /** It is over, however it went: whatever it did to the enemies is put back. */
  end?(c: PloyContext, outcome: Outcome | null): void;
  /** What gets through of a blow on enemy `i` (never strike or search the crowd from here). */
  guard?(c: PloyContext, i: number, amount: number): number;
  died?(c: PloyContext, i: number): void;
  /** How many shadows enemy `i` casts (0: it has no body); whether it is made of straw. */
  shadows?(i: number): number;
  straw?(c: PloyContext, i: number): boolean;
  /** What to say of `outcome`, if not what its entry in the table says. */
  told?(outcome: Outcome): string;
}

const shows = (id: EnemyId) => !("stealth" in ENEMIES[id]);

export function castOf(stage: Stage): PloyCast {
  const all = new Set(stage.waves.flatMap((w) => Object.keys(w.weights) as EnemyId[]));
  const commons = [...all].filter(shows);
  const most = (of: (e: EnemyDef) => number) =>
    commons.reduce((a, b) => (of(ENEMIES[b]) > of(ENEMIES[a]) ? b : a));
  return {
    foot: commons[0],
    rider: most((e) => e.speedMax),
    heavy: most((e) => e.hpMul),
    elite: stage.events[0].enemy,
  };
}

/** The trap shuts on the hero: it hurts, but he does not fall to it. */
export function trap(c: PloyContext): void {
  const { hero } = c;
  const most = Math.max(0, hero.hp - hero.maxHp * PLOY.floor);
  // (What it takes is told beforehand: neither the battlefield nor armour changes it.)
  const share = (Math.min(most, hero.maxHp * PLOY.hurt) + hero.armor) / hero.hurtMul;
  hero.bare();
  hero.foe = 0;
  hero.takeDamage(share, c.now);
  c.cues?.emit("ployTrap", c.hx, c.hz);
}

/** Put one of `id` down, looking at the hero. Its uid (-1: there was no room). */
export function place(c: PloyContext, id: EnemyId, x: number, z: number, hp: number): number {
  const i = c.swarm.spawnAt(x, z, hp * c.baseHp, ENEMY_INDEX[id], c.hx, c.hz);
  if (i < 0) return -1;
  c.troupe.add(c.swarm.uid[i]);
  return c.swarm.uid[i];
}

/**
 * Which way to put on something that has to be seen (radians): up or down the screen and a little aside, so
 * that 6 m are still in the picture, be it broad or upright.
 */
export function inView(rng: () => number): number {
  const a = (0.3 + 0.12 * rng()) * Math.PI;
  return (rng() < 0.5 ? a : Math.PI - a) * (rng() < 0.5 ? 1 : -1);
}

/** One of the troupe acts out his part: for all to see, but nobody can touch him, nor he anybody. */
export function aside({ swarm }: PloyContext, uid: number): void {
  const i = uid < 0 ? -1 : swarm.indexOf(uid);
  if (i < 0) return;
  swarm.away[i] = 1;
  swarm.afloat[i] = 0.01;
}

/** His part is over. His index (-1: he is no more). */
export function loose({ swarm }: PloyContext, uid: number): number {
  const i = uid < 0 ? -1 : swarm.indexOf(uid);
  if (i < 0) return -1;
  if (swarm.afloat[i] > 0) swarm.away[i] = swarm.afloat[i] = 0;
  return swarm.isAlive(i) ? i : -1;
}

/** Those of `uids` who still stand, as indices. */
export function standing(c: PloyContext, uids: readonly number[]): number[] {
  return uids.map((uid) => (uid < 0 ? -1 : c.swarm.indexOf(uid))).filter((i) => i >= 0 && c.swarm.isAlive(i));
}
