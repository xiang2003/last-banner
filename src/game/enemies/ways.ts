import { ENEMY_IDS, type EnemyId } from "../../content/enemies";
import type { Art } from "../../content/enemyArts";
import { ANIM, MODE, type AnimSlot, type EnemySwarm } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import { begin, type Duel } from "./arts";

/** Farther than this the hero is not to be seen at all (EnemyAI puts it out of reach), in metres. */
export const LOST = 100;

/**
 * Steps (swarm.phase) of whoever has a way of its own: 0 is its usual way, and EnemyAI keeps those below
 * ten. In the middle of its attack…
 */
export const STRIKE = 10;
/** …and whatever else each of them does numbers its steps from here on. */
export const OWN = 11;
/** It has fallen, and what it leaves behind lies there. */
export const FELLED = 99;

/** What everybody who has a way of its own knows in a step. */
export interface Step {
  readonly swarm: EnemySwarm;
  readonly hazards: Hazards;
  dt: number;
  now: number;
  hx: number;
  hz: number;
  /** A common enemy's HP now. */
  baseHp: number;
  /** Per kind: how many are in the middle of their attack. */
  readonly busy: Uint16Array;
  /** Where everybody was before this step, by uid (see `find`). */
  readonly where: Int32Array;
  /** Whose marks lie on the ground, by uid, and until when they may. */
  readonly owners: number[];
  readonly until: number[];
}

/** How one kind of enemy moves and attacks. */
export interface Way<C extends Step> {
  /** A step of enemy `i`, alive. */
  step(c: C, i: number): void;
  /** Enemy `i`, alive, before anybody moves. */
  seen?(c: C, i: number): void;
  /** Enemy `i` has just been slain. */
  fell?(c: C, i: number): void;
  /** Enemy `i` has been raised from the dead. */
  rises?(c: C, i: number): void;
  /** Is it at its attack in this phase, besides STRIKE? */
  busy?(phase: number): boolean;
  /** It has just come with the crowd. */
  comes?(c: C, i: number): void;
  /** EnemyAI moves it as well, always or only at the moment. */
  also?: boolean | ((c: C, i: number) => boolean);
}

/** More than there are enemies: two of the same place are looked for one by one. */
const PLACES = 4096;

export const firstStep = (swarm: EnemySwarm, hazards: Hazards): Step => ({
  swarm,
  hazards,
  dt: 0,
  now: 0,
  hx: 0,
  hz: 0,
  baseHp: 0,
  busy: new Uint16Array(ENEMY_IDS.length),
  where: new Int32Array(PLACES),
  owners: [],
  until: [],
});

/**
 * A battlefield's crowd with ways to move and to attack of its own, called by EnemyAI for whoever has one.
 * What somebody has announced is taken back when it falls.
 */
export class Ways<C extends Step> {
  private readonly byKind: readonly (Way<C> | undefined)[];

  constructor(
    protected readonly c: C,
    ways: Partial<Record<EnemyId, Way<C>>>,
  ) {
    this.byKind = ENEMY_IDS.map((id) => ways[id]);
  }

  /** A new run: nobody of the last one is remembered, should their numbers come again. */
  forget(): void {
    const { c } = this;
    c.owners.length = c.until.length = 0;
    c.dt = c.now = c.hx = c.hz = c.baseHp = 0;
    c.busy.fill(0);
    c.where.fill(0);
  }

  /** Before anybody moves: who is at it already, who has fallen, and whose marks have lost their owner. */
  prepare(dt: number, now: number, baseHp: number): void {
    const { c } = this;
    const { swarm: s, hazards, owners, until } = c;
    c.dt = dt;
    c.now = now;
    c.baseHp = baseHp;
    c.busy.fill(0);
    for (let i = 0; i < s.count; i++) {
      c.where[s.uid[i] % PLACES] = i;
      const way = this.byKind[s.kind[i]];
      if (!way) continue;
      if (s.isAlive(i)) {
        if (s.phase[i] === STRIKE || way.busy?.(s.phase[i])) c.busy[s.kind[i]]++;
        way.seen?.(c, i);
      } else if (s.phase[i] !== FELLED) {
        s.phase[i] = FELLED;
        hazards.withdraw(s.uid[i]);
        // (Who only went away, or crumbled with everybody else, still has its life.)
        if (s.hp[i] <= 0 && s.shade[i] === 0) way.fell?.(c, i);
      }
    }
    for (let k = owners.length - 1; k >= 0; k--) {
      const i = find(c, owners[k]);
      const alive = i >= 0 && s.isAlive(i);
      if (alive && now < until[k]) continue;
      if (!alive) hazards.withdraw(owners[k]);
      owners.splice(k, 1);
      until.splice(k, 1);
    }
  }

  /** Enemy `i` has just come with the crowd, to the hero at (hx, hz). */
  arrived(i: number, hx: number, hz: number): void {
    const { c } = this;
    const way = this.byKind[c.swarm.kind[i]];
    if (!way?.comes) return;
    c.hx = hx;
    c.hz = hz;
    way.comes(c, i);
  }

  /** Enemy `i`'s step, if it has a way of its own (false: it is EnemyAI's to move). */
  moves(i: number, hx: number, hz: number): boolean {
    const { c } = this;
    const { swarm: s } = c;
    const way = this.byKind[s.kind[i]];
    if (!way) return false;
    c.hx = hx;
    c.hz = hz;
    if (s.phase[i] === FELLED) {
      // Raised from the dead it begins anew: what it had announced is gone.
      s.phase[i] = 0;
      s.timer[i] = 0;
      way.rises?.(c, i);
    }
    way.step(c, i);
    return typeof way.also === "function" ? !way.also(c, i) : !way.also;
  }

  /** Whose marks enemy `i` lays when EnemyAI moves it: its own, if it has a way here (else nobody's: 0). */
  owner(i: number): number {
    const { swarm: s } = this.c;
    return this.byKind[s.kind[i]] ? s.uid[i] : 0;
  }
}

/** Enemy `i`, facing (hx, hz), by default the hero: what an art needs to know. */
export function aimed(c: Step, i: number, hx = c.hx, hz = c.hz): Duel {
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

/** None of their marks lies longer than this (s), unless said. */
const LASTS = 3;

/** What `lay` puts on the ground is enemy `i`'s: it is taken back when `i` falls or goes. */
export function claim(c: Step, i: number, lay: () => void, lasts = LASTS): void {
  c.hazards.actor = c.swarm.uid[i];
  lay();
  c.hazards.actor = 0;
  c.owners.push(c.swarm.uid[i]);
  c.until.push(c.now + lasts);
}

/** Enemy `i` plants its feet and announces `art`, aimed at where the hero is now (goalX, goalZ: that way). */
export function strike(c: Step, i: number, art: Art, slot: AnimSlot = ANIM.attack): void {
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

/** The index of whoever has `uid`, or -1 once it is gone. (EnemySwarm.indexOf looks at everybody.) */
export function find({ swarm: s, where }: Step, uid: number): number {
  const i = where[uid % PLACES];
  return i < s.count && s.uid[i] === uid ? i : s.indexOf(uid);
}

/** Once every `every` seconds, for enemy `i` at a moment of its own. */
export function beat({ swarm: s, now, dt }: Step, i: number, every: number): boolean {
  const t = now + s.uid[i] * 0.37;
  return Math.floor(t / every) > Math.floor((t - dt) / every);
}

/** Enemy `i` is off its feet. */
export const flying = ({ swarm: s, now }: Step, i: number): boolean => s.tossUntil[i] > now;
