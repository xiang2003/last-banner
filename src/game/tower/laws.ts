import type { LawId, TowerBossId } from "../../content/tower";
import type { WeaponId } from "../../content/upgrades";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import type { BossContext } from "../enemies/bosses";
import type { Hero } from "../Hero";

/** What a law may read and act on each step (the floor's bosses' brains get the same). */
export interface LawContext extends BossContext {
  hero: Hero;
  army: Army;
  cues?: Cues;
  /** The middle of the arena. */
  x: number;
  z: number;
  /** 1–3: how many laws rule floors this high (each law has more teeth higher up). */
  tier: number;
  /** Uids of the bosses that have to fall. */
  readonly bosses: readonly number[];
  /** Bring another boss that has to fall as well. Returns its uid (-1: no room). */
  addBoss(enemy: TowerBossId, x: number, z: number, hp: number): number;
  /** Give boss `uid` the attacks of `enemy`. */
  rebrain(uid: number, enemy: TowerBossId): void;
  /** How far from the middle one can stand now. */
  setRadius(radius: number): void;
  /** Take a weapon out of the hero's hands until the floor is over (null: give it back). */
  steal(weapon: WeaponId | null): void;
  /** The hero's weapons, the one that has dealt the most damage first. */
  weapons(): WeaponId[];
  say(text: string): void;
}

/** One law at work on one floor. */
export interface Law {
  readonly id: LawId;
  /** What the HUD shows beside its name ("" when there is nothing to say). */
  readonly status: string;
  update(c: LawContext): void;
  /** Would someone standing at (x, z) be hurt by it soon? */
  danger?(x: number, z: number): boolean;
  /** How much of a blow on boss `i` gets through. */
  guard?(c: LawContext, i: number, amount: number): number;
  /** The world's pace for the next `dt` seconds of the hero's own time. */
  pace?(dt: number, moving: boolean): number;
}

const MAKERS: Partial<Record<LawId, () => Law>> = {};

export function createLaw(id: LawId): Law | undefined {
  return MAKERS[id]?.();
}
