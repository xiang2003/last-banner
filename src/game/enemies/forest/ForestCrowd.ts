import { ENEMY_IDS, type EnemyId } from "../../../content/enemies";
import type { EnemySwarm } from "../../EnemySwarm";
import type { Hazards } from "../../Hazards";
import { antlerArcher, drawing } from "./antlerArcher";
import { elderTreant } from "./elderTreant";
import { forester } from "./forester";
import { leafSeer, tend } from "./leafSeer";
import { gather, muster, stagRider } from "./stagRider";
import { FELLED, PLACES, STRIKE, find, type ForestStep } from "./step";
import { Thorns } from "./Thorns";
import { TREE, treeling, treelingFell, treelingRises } from "./treeling";

interface Way {
  /** A step of enemy `i`, alive. */
  step(c: ForestStep, i: number): void;
  /** Enemy `i` has just been slain. */
  fell?(c: ForestStep, i: number): void;
  /** Enemy `i` has been raised from the dead. */
  rises?(c: ForestStep, i: number): void;
  /** Is it at its attack in this phase, besides STRIKE? */
  busy?(phase: number): boolean;
  /** It has just come with the crowd. */
  comes?(c: ForestStep, i: number): void;
  /** EnemyAI moves it as well. */
  also?: boolean;
}

/** Who of the forest moves in a way of its own. */
const WAYS: Partial<Record<EnemyId, Way>> = {
  forester: { step: forester },
  treeling: { step: treeling, fell: treelingFell, rises: treelingRises },
  antlerArcher: { step: antlerArcher, busy: drawing },
  leafSeer: { step: leafSeer },
  stagRider: { step: stagRider, comes: gather },
  elderTreant: { step: elderTreant, also: true },
};
const BY_KIND: readonly (Way | undefined)[] = ENEMY_IDS.map((id) => WAYS[id]);
const TREELING = ENEMY_IDS.indexOf("treeling");

/**
 * 千年古森: the crowd's own ways to move and to attack, called by EnemyAI for whoever has one. What
 * somebody has announced is taken back when it falls.
 */
export class ForestCrowd {
  private readonly step: ForestStep;

  constructor(swarm: EnemySwarm, hazards: Hazards) {
    this.step = {
      swarm,
      hazards,
      thorns: new Thorns(swarm, hazards),
      dt: 0,
      now: 0,
      hx: 0,
      hz: 0,
      baseHp: 0,
      busy: new Uint16Array(ENEMY_IDS.length),
      grown: 0,
      bonds: [],
      herds: [],
      shaken: [],
      where: new Int32Array(PLACES),
      owners: [],
      until: [],
    };
  }

  /** Before anybody moves: who is at it already, who has fallen, and whose marks have lost their owner. */
  prepare(dt: number, now: number, baseHp: number): void {
    const c = this.step;
    const { swarm: s, hazards, owners, until } = c;
    c.dt = dt;
    c.now = now;
    c.baseHp = baseHp;
    c.busy.fill(0);
    c.grown = 0;
    for (let i = 0; i < s.count; i++) {
      c.where[s.uid[i] % PLACES] = i;
      const way = BY_KIND[s.kind[i]];
      if (!way) continue;
      if (s.isAlive(i)) {
        if (s.phase[i] === STRIKE || way.busy?.(s.phase[i])) c.busy[s.kind[i]]++;
        if (s.kind[i] === TREELING && (s.phase[i] === STRIKE || s.phase[i] >= TREE - 1)) c.grown++;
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
    tend(c);
    muster(c);
    c.thorns.update(now);
  }

  /** Enemy `i` has just come with the crowd, to the hero at (hx, hz). */
  arrived(i: number, hx: number, hz: number): void {
    const c = this.step;
    const way = BY_KIND[c.swarm.kind[i]];
    if (!way?.comes) return;
    c.hx = hx;
    c.hz = hz;
    way.comes(c, i);
  }

  /** Enemy `i`'s step, if it has a way of its own (false: it is EnemyAI's to move). */
  moves(i: number, hx: number, hz: number): boolean {
    const c = this.step;
    const { swarm: s } = c;
    const way = BY_KIND[s.kind[i]];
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
    return !way.also;
  }

  /** Whose marks enemy `i` lays when EnemyAI moves it: its own, if it is the forest's (else nobody's: 0). */
  owner(i: number): number {
    const { swarm: s } = this.step;
    return BY_KIND[s.kind[i]] ? s.uid[i] : 0;
  }
}
