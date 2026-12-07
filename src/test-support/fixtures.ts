/**
 * Building blocks for tests: real game objects on placeholder units, no rendering.
 * Only imported by *.test.ts files.
 */
import type * as THREE from "three";
import { placeholderHero, placeholderSkeletonWarrior } from "../assets/placeholderUnit";
import { createSoldierKit, placeholderSoldiers } from "../assets/soldierKit";
import { CLIPS, requireClip } from "../assets/unitLoader";
import { BALANCE } from "../content/balance";
import { Army } from "../game/army/Army";
import { EnemySwarm, type SwarmOptions } from "../game/EnemySwarm";
import { Gems } from "../game/Gems";
import { Hero } from "../game/Hero";
import { bakeVat, type VatData } from "../render/vat";
import { seededRng } from "../util/rng";

let vat: VatData | undefined;
let soldierKit: ReturnType<typeof createSoldierKit> | undefined;

/** Baking is the slow part, so tests share one VAT (its geometry gets the swarm's attributes). */
function sharedVat(): VatData {
  if (!vat) {
    const unit = placeholderSkeletonWarrior();
    vat = bakeVat(unit.scene, [requireClip(unit, CLIPS.walk), requireClip(unit, CLIPS.death)], 15);
  }
  return vat;
}

export const SWARM_OPTIONS: SwarmOptions = {
  capacity: 400,
  radius: 0.42,
  speedMin: 2,
  speedMax: 2,
  spawnRadiusMin: 10,
  spawnRadiusMax: 12,
  despawnRadius: 40,
  clipSpeed: 1.8,
  teamHue: 355,
  walkClip: CLIPS.walk,
  deathClip: CLIPS.death,
  deathClipSpeed: 1.5,
  corpseTime: 1,
  knockback: 4,
  flashTime: 0.1,
};

export function makeSwarm(
  overrides: Partial<SwarmOptions> = {},
  time: THREE.IUniform<number> = { value: 0 },
): { swarm: EnemySwarm; time: THREE.IUniform<number> } {
  const swarm = new EnemySwarm(sharedVat(), time, { rng: seededRng(7), ...SWARM_OPTIONS, ...overrides });
  return { swarm, time };
}

export function makeHero(): Hero {
  return new Hero(placeholderHero(), BALANCE.hero);
}

export function makeArmy(seed = 11): Army {
  soldierKit ??= createSoldierKit(placeholderSoldiers());
  return new Army(soldierKit, { enemyRadius: SWARM_OPTIONS.radius, rng: seededRng(seed) });
}

export function makeGems(): Gems {
  return new Gems({ capacity: 200, magnetSpeed: 14, collectRadius: 0.6 });
}

/** Put enemy `i` at an exact spot (tests need precise layouts). */
export function place(swarm: EnemySwarm, i: number, x: number, z: number): void {
  swarm.x[i] = x;
  swarm.z[i] = z;
}
