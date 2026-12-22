/**
 * Building blocks for tests: real game objects on placeholder units, no rendering.
 * Only imported by *.test.ts files.
 */
import type * as THREE from "three";
import { placeholderHero, placeholderSkeletonWarrior } from "../assets/placeholderUnit";
import { createSoldierKit, placeholderSoldiers } from "../assets/soldierKit";
import { enemyClips } from "../assets/enemyKit";
import { BALANCE } from "../content/balance";
import { ENEMIES, ENEMY_CLIPS, ENEMY_IDS, type EnemyId } from "../content/enemies";
import { enemyKinds, gameSwarmOptions } from "../game/enemies/kinds";
import { Army } from "../game/army/Army";
import { EnemySwarm, type EnemyKind, type SwarmOptions } from "../game/EnemySwarm";
import { Gems } from "../game/Gems";
import { Hero } from "../game/Hero";
import { bakeVat, type VatData } from "../render/vat";
import { seededRng, type Rng } from "../util/rng";

let kinds: EnemyKind[] | undefined;
let realKinds: EnemyKind[] | undefined;
let soldierKit: ReturnType<typeof createSoldierKit> | undefined;

/** Radius of the default enemy (kind 0, the skeleton). */
export const ENEMY_RADIUS = ENEMIES.skeleton.radius;

/**
 * Baking is the slow part, so tests share one placeholder VAT for every crowd-drawn type (each
 * swarm clones its geometry). Kind 0 walks at a fixed speed so movement tests are exact.
 */
function sharedKinds(): EnemyKind[] {
  if (!kinds) {
    const unit = placeholderSkeletonWarrior();
    const vat = bakeVat(unit.scene, enemyClips(unit), 15);
    const vats: Partial<Record<EnemyId, VatData>> = {};
    for (const id of ENEMY_IDS) vats[id] = vat;
    realKinds = enemyKinds(vats);
    kinds = [...realKinds];
    kinds[0] = { ...kinds[0], speedMin: 2, speedMax: 2 };
  }
  return kinds;
}

export const SWARM_OPTIONS: SwarmOptions = {
  capacity: 400,
  spawnRadiusMin: 10,
  spawnRadiusMax: 12,
  despawnRadius: 40,
  teamHue: 355,
  walkClip: ENEMY_CLIPS.walk,
  attackClip: ENEMY_CLIPS.attack,
  castClip: ENEMY_CLIPS.cast,
  deathClip: ENEMY_CLIPS.death,
  deathClipSpeed: 1.5,
  corpseTime: 1,
  knockback: 4,
  flashTime: 0.1,
};

export function makeSwarm(
  overrides: Partial<SwarmOptions> = {},
  time: THREE.IUniform<number> = { value: 0 },
): { swarm: EnemySwarm; time: THREE.IUniform<number> } {
  const swarm = new EnemySwarm(sharedKinds(), time, { rng: seededRng(7), ...SWARM_OPTIONS, ...overrides });
  return { swarm, time };
}

/** A swarm exactly as a real run has it (content speeds, game settings), for simulations. */
export function makeGameSwarm(rng: Rng): { swarm: EnemySwarm; time: THREE.IUniform<number> } {
  sharedKinds();
  const time = { value: 0 };
  return { swarm: new EnemySwarm(realKinds!, time, gameSwarmOptions(rng)), time };
}

export function makeHero(): Hero {
  return new Hero(placeholderHero(), BALANCE.hero);
}

export function makeArmy(seed = 11): Army {
  if (!soldierKit) {
    const sources = placeholderSoldiers();
    soldierKit = createSoldierKit((type) => sources[type]);
  }
  return new Army(soldierKit, { enemyRadius: ENEMY_RADIUS, rng: seededRng(seed) });
}

export function makeGems(capacity = 200): Gems {
  return new Gems({ capacity, magnetSpeed: BALANCE.xp.magnetSpeed, collectRadius: BALANCE.xp.collectRadius });
}

/** Put enemy `i` at an exact spot (tests need precise layouts). */
export function place(swarm: EnemySwarm, i: number, x: number, z: number): void {
  swarm.x[i] = x;
  swarm.z[i] = z;
}
