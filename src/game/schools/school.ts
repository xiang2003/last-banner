import type { HeroId } from "../../content/heroes";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import type { DamageMeter } from "../DamageMeter";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import type { MoveVector } from "../Input";
import type { Rng } from "../../util/rng";

/** What a school's rule needs of the run; the session hands it over. */
export interface SchoolHost {
  hero: Hero;
  swarm: EnemySwarm;
  army: Army;
  cues?: Cues;
  meter: DamageMeter;
  now(): number;
  /** HP of a common (1×) enemy now. */
  baseHp(): number;
  level(): number;
  /** The levels of all the hero's weapons together. */
  arms(): number;
  /** Chance of the school's own, so that a run with it draws nothing from the others' streams. */
  rng: Rng;
  /** The round floor the run is on just now (the tower's, the arena's), or null. */
  floor(): Readonly<{ x: number; z: number; radius: number }> | null;
}

/** The rule a school brings into a run (render/SchoolView.ts draws it). */
export interface SchoolRule {
  /** A step of the run; `move` is where the hero is being moved to (0, 0: nowhere). */
  update(dt: number, move: MoveVector): void;
  /** Another place, another world: whatever lies there is gone. */
  clear(): void;
  /** Somebody has fallen at (x, z). */
  fell?(x: number, z: number): void;
  /** A blow has landed on the hero, and was worth so much. */
  hurt?(amount: number): void;
  /** Whether the soldiers at (x, z) are spurred on (see `HeroDef.banner`). */
  rallies?(x: number, z: number): boolean;
  /** What is left of a blow on the hero, and how fast feet and weapons are now (1: as always). */
  readonly hurtMul?: number;
  readonly speedMul?: number;
  readonly cooldownMul?: number;
}

/** So much harder with the levels of the weapons: a trait keeps up with the rest of the run. */
export const armed = (perLevel: number, levels: number): number => 1 + perLevel * Math.max(0, levels - 1);

/** The trait's blow on enemy `i`: `times` a common enemy's HP, and `big` times that on a great one. */
export function blow(
  { swarm, hero, baseHp }: SchoolHost,
  source: HeroId,
  i: number,
  times: number,
  big: number,
): void {
  swarm.sourceKind = "trait";
  swarm.source = source;
  const { x, z } = hero.position;
  swarm.damage(i, times * baseHp() * (swarm.common(i) ? 1 : big), x, z);
  swarm.sourceKind = "weapon";
  swarm.source = "";
}
