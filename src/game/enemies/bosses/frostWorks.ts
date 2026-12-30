import type { HazardLook } from "../../../content/enemyArts";
import type { Army } from "../../army/Army";
import type { EnemySwarm } from "../../EnemySwarm";
import type { Hazard, Hazards, HazardSpec } from "../../Hazards";
import type { Hero } from "../../Hero";
import type { BossContext } from "../bosses";
import { Kegs } from "./frostKegs";
import { Powder } from "./frostPowder";
import { Snow } from "./frostSnow";
import { Storm } from "./frostStorm";

/** Who has set a thing up. His brain keeps this up to date for as long as he fights. */
export interface Maker {
  readonly uid: number;
  /** What his blows are worth now, and how they land. */
  might: number;
  readonly look: HazardLook;
  /** The HP of a common enemy, for what his things do to the crowd. */
  baseHp: number;
  /** What he has set up has turned against him: so long (s) he is dazed. His brain takes it back. */
  jolt: number;
  /** Where he was last. */
  x: number;
  z: number;
}

export const makerOf = (uid: number, look: HazardLook): Maker => ({
  uid,
  look,
  might: 1,
  baseHp: 0,
  jolt: 0,
  x: 0,
  z: 0,
});

/** What one step of theirs works with. */
export interface WorksStep {
  dt: number;
  now: number;
  hero: Hero;
  army: Army | undefined;
  /** Is the run on? If not, nobody is touched. */
  harmful: boolean;
}

/** How near a body has to be to be touched by one of radius `r` (m). */
export const HERO_RADIUS = 0.5;
export const SOLDIER_RADIUS = 0.45;

/**
 * What the bosses of 霜嶺雪原 set up on the field: powder (爆破大師), rods, clouds and a hammer (雷霆守望者),
 * the avalanche and the totems (獸人先知). The hazards hold it and step it, because there the hero and the
 * soldiers are at hand; what it strikes with it announces through them. Everything counts its time down, so
 * a field that stands still for a while goes on where it was. FrostWorksView draws it.
 */
export class FrostWorks {
  readonly powder = new Powder(this);
  readonly storm = new Storm(this);
  readonly snow = new Snow(this);
  /** 爆破大師's, once he is a general of the hero's. */
  readonly kegs = new Kegs();
  /** Whom the crowd's harm goes to; set by whoever sets something up. */
  swarm: EnemySwarm | null = null;
  private readonly step = {} as WorksStep;

  constructor(readonly hazards: Hazards) {}

  /** Is there anything at all? */
  get busy(): boolean {
    return this.powder.busy || this.storm.busy || this.snow.busy || this.kegs.busy;
  }

  /** A step of the brain of `maker`, enemy `i`: what his things are worth now, and whom they can harm. */
  attend({ swarm, baseHp }: BossContext, i: number, maker: Maker): void {
    this.swarm = swarm;
    maker.might = this.hazards.might;
    maker.baseHp = baseHp;
    maker.x = swarm.x[i];
    maker.z = swarm.z[i];
  }

  update(dt: number, now: number, hero: Hero, army: Army | undefined, harmful: boolean): void {
    const { step } = this;
    step.dt = dt;
    step.now = now;
    step.hero = hero;
    step.army = army;
    step.harmful = harmful;
    if (this.powder.busy) this.powder.update(step);
    if (this.storm.busy) this.storm.update(step);
    if (this.snow.busy) this.snow.update(step);
    if (this.kegs.busy) this.kegs.update(dt);
  }

  /** `uid` fights no more: what he has set up goes with him. */
  withdraw(uid: number): void {
    this.powder.withdraw(uid);
    this.storm.withdraw(uid);
    this.snow.withdraw(uid);
  }

  clear(): void {
    this.powder.clear();
    this.storm.clear();
    this.snow.clear();
    this.kegs.clear();
  }

  /** Announce a strike in the name of `by`, whoever acts now. */
  strike(by: Maker, now: number, warn: number, damage: number, spec: HazardSpec): Hazard {
    const { hazards } = this;
    const { actor, might, mood } = hazards;
    hazards.actor = by.uid;
    hazards.might = by.might;
    hazards.mood = by.look;
    const hazard = hazards.strike(now, warn, damage, spec);
    hazards.actor = actor;
    hazards.might = might;
    hazards.mood = mood;
    return hazard;
  }

  /** A mark that strikes nobody, in the name of `by`. */
  warning(by: Maker, now: number, seconds: number, spec: HazardSpec): Hazard {
    const { hazards } = this;
    const { actor } = hazards;
    hazards.actor = by.uid;
    const hazard = hazards.warning(now, seconds, spec);
    hazards.actor = actor;
    return hazard;
  }

  /**
   * It does not ask whose side anybody is on: everyone of the crowd within `r` of (x, z) but its maker loses
   * `times` the HP of a common enemy and is thrown back.
   */
  harm(by: Maker, x: number, z: number, r: number, times: number, shove: number): void {
    const { swarm } = this;
    if (!swarm) return;
    swarm.forEachAliveInRadius(x, z, r, (i) => {
      if (swarm.uid[i] === by.uid) return;
      swarm.shove(i, x, z, shove);
      swarm.damage(i, by.baseHp * times, x, z);
    });
  }

  /** The maker's place in the swarm (−1: he is gone). */
  placeOf(by: Maker): number {
    const { swarm } = this;
    const i = swarm?.indexOf(by.uid) ?? -1;
    return i >= 0 && swarm!.isAlive(i) ? i : -1;
  }
}

/** What has been announced does not come down after all (`id`: whose turn of the pooled hazard it was). */
export function takeBack(hazard: Hazard, id: number): void {
  if (hazard.id !== id) return;
  if (hazard.role === "strike") hazard.role = "warning";
  hazard.at = 0;
}
