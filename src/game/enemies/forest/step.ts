import type { Art } from "../../../content/enemyArts";
import { ANIM, MODE, type AnimSlot, type EnemySwarm } from "../../EnemySwarm";
import type { Hazards } from "../../Hazards";
import { begin, type Duel } from "../arts";
import type { Bond } from "./leafSeer";
import type { Herd } from "./stagRider";
import type { Thorns } from "./Thorns";

/** Farther than this the hero is not to be seen at all (EnemyAI puts it out of reach), in metres. */
export const LOST = 100;

/**
 * Steps (swarm.phase) of the forest's crowd: 0 is its usual way, and EnemyAI keeps those below ten.
 * In the middle of its attack…
 */
export const STRIKE = 10;
/** …and whatever else each of them does numbers its steps from here on. */
export const OWN = 11;
/** It has fallen, and what it leaves behind lies there. */
export const FELLED = 99;

/** What everybody of the forest's crowd knows in a step. */
export interface ForestStep {
  readonly swarm: EnemySwarm;
  readonly hazards: Hazards;
  readonly thorns: Thorns;
  dt: number;
  now: number;
  hx: number;
  hz: number;
  /** A common enemy's HP now. */
  baseHp: number;
  /** Per kind: how many are in the middle of their attack. */
  readonly busy: Uint16Array;
  /** How many saplings have become trees. */
  grown: number;
  /** Whom the seers look after. */
  readonly bonds: Bond[];
  /** The riders who came together. */
  readonly herds: Herd[];
  /** Where everybody was before this step, by uid (see `find`). */
  readonly where: Int32Array;
  /** Giants whose crown has been shaken out, by uid. */
  readonly shaken: number[];
  /** Whose marks lie on the ground, by uid, and until when they may. */
  readonly owners: number[];
  readonly until: number[];
}

/** Enemy `i`, facing (hx, hz), by default the hero: what an art needs to know. */
export function aimed(c: ForestStep, i: number, hx = c.hx, hz = c.hz): Duel {
  const { swarm: s } = c;
  const dx = hx - s.x[i];
  const dz = hz - s.z[i];
  const d = Math.hypot(dx, dz) || 1;
  return {
    x: s.x[i],
    z: s.z[i],
    hx,
    hz,
    dirX: dx / d,
    dirZ: dz / d,
    might: s.mightOf(i),
    turn: s.uid[i] + s.turns[i],
  };
}

/** None of their marks lies longer than this (s). */
const LASTS = 3;

/** What `lay` puts on the ground is enemy `i`'s: it is taken back when `i` falls or goes. */
export function claim(c: ForestStep, i: number, lay: () => void): void {
  c.hazards.actor = c.swarm.uid[i];
  lay();
  c.hazards.actor = 0;
  c.owners.push(c.swarm.uid[i]);
  c.until.push(c.now + LASTS);
}

/** Enemy `i` plants its feet and announces `art`, aimed at where the hero is now (goalX, goalZ: that way). */
export function strike(c: ForestStep, i: number, art: Art, slot: AnimSlot = ANIM.attack): void {
  const { swarm: s } = c;
  const duel = aimed(c, i);
  c.busy[s.kind[i]]++;
  s.phase[i] = STRIKE;
  s.mode[i] = MODE.hold;
  s.timer[i] = art.stand;
  s.goalX[i] = duel.dirX;
  s.goalZ[i] = duel.dirZ;
  s.act(i, slot, art.stand + 0.1);
  claim(c, i, () => begin(art, c.hazards, c.now, duel));
}

/** More than there are enemies: two of the same place are looked for one by one. */
export const PLACES = 4096;

/** The index of whoever has `uid`, or -1 once it is gone. (EnemySwarm.indexOf looks at everybody.) */
export function find({ swarm: s, where }: ForestStep, uid: number): number {
  const i = where[uid % PLACES];
  return i < s.count && s.uid[i] === uid ? i : s.indexOf(uid);
}

/** Once every `every` seconds, for enemy `i` at a moment of its own. */
export function beat({ swarm: s, now, dt }: ForestStep, i: number, every: number): boolean {
  const t = now + s.uid[i] * 0.37;
  return Math.floor(t / every) > Math.floor((t - dt) / every);
}

/** Enemy `i` is off its feet. */
export const flying = ({ swarm: s, now }: ForestStep, i: number): boolean => s.tossUntil[i] > now;
