import * as THREE from "three";
import { ENEMIES, ENEMY_CLIPS, ENEMY_IDS, type EnemyDef, type EnemyId } from "../content/enemies";
import { bakeVat, type VatData } from "../render/vat";
import { placeholderEnemy, placeholderSkeletonWarrior, type PlaceholderEnemyLook } from "./placeholderUnit";
import { loadUnit, requireClip, type UnitSource } from "./unitLoader";

const LOOKS: Record<Exclude<EnemyId, "skeleton">, PlaceholderEnemyLook> = {
  gravedigger: { body: 0x9c9a7a, cloth: 0x4d4436, eyes: 0xffc94a },
  boneArcher: { body: 0xd9d2bc, cloth: 0x3f5a3a, eyes: 0x7dff6a },
  mourner: { body: 0xb8b4d6, cloth: 0x3b2f55, eyes: 0xb48cff },
  boneRider: { body: 0xcfc4a6, cloth: 0x5a2a2a, eyes: 0xff5a3a },
  boneGolem: { body: 0xe6dcc0, cloth: 0x6b6050, eyes: 0xff7a2a },
  necromancer: { body: 0xc9c2b0, cloth: 0x2a1f3d, eyes: 0x6aff9c },
  deathKnight: { body: 0x9aa0aa, cloth: 0x1c1f2a, eyes: 0x4ad2ff },
  lichKing: { body: 0xdde6f0, cloth: 0x274a7a, eyes: 0x8af0ff },
  imp: { body: 0xc0502a, cloth: 0x3a1a14, eyes: 0xffd040 },
  legionary: { body: 0x8a2a24, cloth: 0x2a1a1c, eyes: 0xffa040 },
  spineHurler: { body: 0x9a4a3a, cloth: 0x3a2a24, eyes: 0xffe060 },
  censerBearer: { body: 0x6a5a5a, cloth: 0x5a1a1a, eyes: 0xff8030 },
  nightmareRider: { body: 0x2a2a30, cloth: 0x6a1a1a, eyes: 0xff4020 },
  magmaColossus: { body: 0x4a3430, cloth: 0xff6a20, eyes: 0xffd040 },
  cultistSummoner: { body: 0xb09a8a, cloth: 0x5a1020, eyes: 0xff6a3a },
  abyssExecutioner: { body: 0x5a3a3a, cloth: 0x1a1010, eyes: 0xff3a1a },
  ashDuke: { body: 0x3a3030, cloth: 0x8a2a10, eyes: 0xffb030 },
  reedGatherer: { body: 0x6a8a4a, cloth: 0x8a7a4a, eyes: 0xffe060 },
  scaleWarrior: { body: 0x4a7a4a, cloth: 0x5a4a2a, eyes: 0xffd040 },
  dartThrower: { body: 0x5a8a5a, cloth: 0x6a3a2a, eyes: 0xffa040 },
  blowgunHunter: { body: 0x4a6a3a, cloth: 0x3a4a2a, eyes: 0xc0ff40 },
  chameleonShaman: { body: 0x3a9a7a, cloth: 0x4a2a5a, eyes: 0xff60c0 },
  runnerRider: { body: 0x5a7a3a, cloth: 0x7a4a2a, eyes: 0xffc040 },
  swampBulwark: { body: 0x3a5a3a, cloth: 0x4a4a3a, eyes: 0xa0ff40 },
  totemKeeper: { body: 0x5a6a4a, cloth: 0x8a5a2a, eyes: 0x60ffa0 },
  featheredChief: { body: 0x4a8a5a, cloth: 0xc04a2a, eyes: 0xffe040 },
  sunPriestess: { body: 0x6a9a6a, cloth: 0xe0b030, eyes: 0xfff0a0 },
  angelApprentice: { body: 0xe8e4d8, cloth: 0xd8b860, eyes: 0x8ad8ff },
  gateWarden: { body: 0xd0ccc0, cloth: 0x4a6aa0, eyes: 0x8ad8ff },
  ringThrower: { body: 0xe0dcd0, cloth: 0xc0a040, eyes: 0xfff0a0 },
  heraldTrumpeter: { body: 0xe8e0c8, cloth: 0xc04a4a, eyes: 0xfff0a0 },
  scaleOracle: { body: 0xd8d4e0, cloth: 0x6a5aa0, eyes: 0xc0a0ff },
  pegasusKnight: { body: 0xf0f0f0, cloth: 0x4a7ac0, eyes: 0x8ad8ff },
  marbleColossus: { body: 0xe0dcd4, cloth: 0xa09a8a, eyes: 0xffd060 },
  lightbearer: { body: 0xf0e8d0, cloth: 0xf0c040, eyes: 0xffffff },
  avenger: { body: 0xc8c0b0, cloth: 0x8a2a2a, eyes: 0xff6040 },
  archangel: { body: 0xf8f4e8, cloth: 0xf0c850, eyes: 0xffffff },
  peasant: { body: 0xc8a888, cloth: 0x7a5a3a, eyes: 0xff6a5a },
  halberdier: { body: 0x9aa0ac, cloth: 0x8a2a2a, eyes: 0xff6a5a },
  crossbowman: { body: 0x8a8a92, cloth: 0x6a3a2a, eyes: 0xff6a5a },
  horseArcher: { body: 0x9a7a5a, cloth: 0x8a2a2a, eyes: 0xff6a5a },
  royalKnight: { body: 0xb0b8c4, cloth: 0x9a2a3a, eyes: 0xff6a5a },
  armoredGiant: { body: 0x8a929e, cloth: 0x5a2a2a, eyes: 0xffa040 },
  plagueDoctor: { body: 0x3a3a3a, cloth: 0x2a2a30, eyes: 0x9aff5a },
  ogreMercenary: { body: 0x8a9a5a, cloth: 0x6a4a2a, eyes: 0xffc040 },
  archmage: { body: 0xd8c8b8, cloth: 0x5a2a8a, eyes: 0xd08aff },
};

function placeholderFor(id: EnemyId): UnitSource {
  return id === "skeleton" ? placeholderSkeletonWarrior() : placeholderEnemy(ENEMIES[id].unit, LOOKS[id]);
}

export function placeholderEnemies(): Record<EnemyId, UnitSource> {
  const out = {} as Record<EnemyId, UnitSource>;
  for (const id of ENEMY_IDS) out[id] = placeholderFor(id);
  return out;
}

/** Load every enemy unit (placeholders for any the pack does not provide). */
export async function loadEnemySources(): Promise<Record<EnemyId, UnitSource>> {
  const loaded = await Promise.all(
    ENEMY_IDS.map((id) => loadUnit(ENEMIES[id].unit, () => placeholderFor(id))),
  );
  const out = {} as Record<EnemyId, UnitSource>;
  ENEMY_IDS.forEach((id, i) => (out[id] = loaded[i]));
  return out;
}

/**
 * The clips to bake for a unit: walk and death always, attack and cast only when the type's
 * behaviour plays them and the unit has them. Every baked frame costs texture memory per vertex.
 */
export function enemyClips(
  unit: UnitSource,
  needs: { attack: boolean; cast: boolean } = ALL,
): THREE.AnimationClip[] {
  const find = (name: string) => THREE.AnimationClip.findByName(unit.animations, name);
  const out = [requireClip(unit, ENEMY_CLIPS.walk)];
  const attack = needs.attack ? find(ENEMY_CLIPS.attack) : undefined;
  const cast = needs.cast ? find(ENEMY_CLIPS.cast) : undefined;
  if (attack) out.push(attack);
  if (cast) out.push(cast);
  out.push(requireClip(unit, ENEMY_CLIPS.death));
  return out;
}

const ALL = { attack: true, cast: true };

/** Bake the crowd animation of every enemy type the swarm draws. */
export function bakeEnemyVats(
  sources: Record<EnemyId, UnitSource>,
  fps: number,
): Partial<Record<EnemyId, VatData>> {
  const out: Partial<Record<EnemyId, VatData>> = {};
  for (const id of ENEMY_IDS) {
    const def: EnemyDef = ENEMIES[id];
    if (def.render !== "vat") continue;
    const needs = {
      attack: def.behavior === "shooter" || def.behavior === "charger",
      cast: def.behavior === "summoner",
    };
    out[id] = bakeVat(sources[id].scene, enemyClips(sources[id], needs), fps);
  }
  return out;
}
