import type { HeroId } from "../../content/heroes";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import type { DamageMeter } from "../DamageMeter";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import type { MoveVector } from "../Input";
import { openSpot } from "../Relics";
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
  /** Whose bones lie under it, where nobody has fallen yet (the swarm's kind; −1: nobody's). */
  bones(): number;
}

/** The rule a school brings into a run (render/SchoolView.ts draws it). */
export interface SchoolRule {
  /** A step of the run; `move` is where the hero is being moved to (0, 0: nowhere). */
  update(dt: number, move: MoveVector): void;
  /** Another place, another world: whatever lies there is gone. */
  clear(): void;
  /** Somebody has fallen at (x, z): enemy `i`. */
  fell?(x: number, z: number, i?: number): void;
  /** One of the hero's weapons has gone off. */
  cast?(): void;
  /** A blow has landed on the hero, and was worth so much. */
  hurt?(amount: number): void;
  /** Whether the soldiers at (x, z) are spurred on (see `HeroDef.banner`). */
  rallies?(x: number, z: number): boolean;
  /** What is left of a blow on the hero, and how fast feet and weapons are now (1: as always). */
  readonly hurtMul?: number;
  readonly speedMul?: number;
  readonly cooldownMul?: number;
  /** How hard the hero's own weapons strike now, and what is left of any healing but the school's own. */
  readonly damageMul?: number;
  readonly mercy?: number;
  /** Below this share of the hero's HP the picture warns (undefined: as always). */
  readonly alarm?: number;
  /** Where the hero has something to do for it, if anywhere (the bot goes there). */
  readonly errand?: Readonly<{ x: number; z: number }> | null;
}

/** Whom a rule has hit lately: nobody is hit again before their time. */
export class Lately {
  private readonly at = new Map<number, number>();

  constructor(private readonly wait: number) {}

  /** Whether it may hit the one with this number at `now`; if so, it has. */
  hit(uid: number, now: number): boolean {
    const { at, wait } = this;
    const last = at.get(uid);
    if (last !== undefined && now - last < wait) return false;
    at.set(uid, now);
    if (at.size > 300) for (const [k, t] of at) if (now - t >= wait) at.delete(k);
    return true;
  }
}

/** The one of these places that is nearest to him; null: there is none. */
export function nearestTo<P extends { readonly x: number; readonly z: number }>(
  { hero }: SchoolHost,
  places: readonly P[],
): P | null {
  const { x, z } = hero.position;
  const far = (p: P) => Math.hypot(p.x - x, p.z - z);
  return places.reduce<P | null>((best, p) => (best && far(best) <= far(p) ? best : p), null);
}

/** Nothing is put down nearer to the edge of a floor than this (m). */
const EDGE = 1.6;

/** A free place somewhere round the hero, from `from` to `to` metres away. */
export function broughtTo(
  { hero, swarm, rng, floor }: SchoolHost,
  from: number,
  to: number,
): { x: number; z: number } {
  const far = from + (to - from) * rng();
  const [x, z] = openSpot(swarm, hero.position.x, hero.position.z, far, rng() * Math.PI * 2);
  const ring = floor();
  if (!ring) return { x, z };
  const [dx, dz] = [x - ring.x, z - ring.z];
  const back = Math.min(1, (ring.radius - EDGE) / (Math.hypot(dx, dz) || 1));
  return { x: ring.x + dx * back, z: ring.z + dz * back };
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
