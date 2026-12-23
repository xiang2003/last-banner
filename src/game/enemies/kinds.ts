import { CONFIG } from "../../config";
import { BALANCE } from "../../content/balance";
import { ENEMIES, ENEMY_CLIPS, ENEMY_IDS, type EnemyId } from "../../content/enemies";
import { TEAM_HUES } from "../../render/teamColor";
import type { VatData } from "../../render/vat";
import type { Rng } from "../../util/rng";
import type { EnemyKind, SwarmOptions } from "../EnemySwarm";

/**
 * The swarm's view of every enemy type, in `ENEMY_IDS` order (an enemy's kind is its index).
 * `vats` holds the baked crowd animations of the types drawn by the swarm; the game starts without
 * them and gives each type its own once it is loaded (EnemySwarm.dress).
 */
export function enemyKinds(vats: Partial<Record<EnemyId, VatData>>): EnemyKind[] {
  return ENEMY_IDS.map((id): EnemyKind => {
    const def = ENEMIES[id];
    const vat = def.render === "vat" ? vats[id] : undefined;
    const elite = "elite" in def && def.elite === true;
    return {
      name: def.name,
      vat: vat ?? null,
      radius: def.radius,
      speedMin: def.speedMin,
      speedMax: def.speedMax,
      scale: def.scale,
      clipSpeed: def.clipSpeed,
      contactDamage: def.contactDamage,
      contactBurn: "burnOnContact" in def ? def.burnOnContact : 0,
      knockback: "knockback" in def ? def.knockback : 1,
      staggers: "boss" in def && def.boss === true,
      raisable: !elite && def.render === "vat",
      stealth: "stealth" in def ? def.stealth : 0,
      bodiless: "bodiless" in def && def.bodiless,
    };
  });
}

/** The swarm settings of a real run (the game and the balance simulation share them). */
export function gameSwarmOptions(rng?: Rng): SwarmOptions {
  return {
    capacity: CONFIG.enemyCapacity,
    spawnRadiusMin: CONFIG.spawnRadiusMin,
    spawnRadiusMax: CONFIG.spawnRadiusMax,
    despawnRadius: CONFIG.despawnRadius,
    teamHue: TEAM_HUES.hostile,
    walkClip: ENEMY_CLIPS.walk,
    attackClip: ENEMY_CLIPS.attack,
    castClip: ENEMY_CLIPS.cast,
    deathClip: ENEMY_CLIPS.death,
    deathClipSpeed: BALANCE.enemy.deathClipSpeed,
    corpseTime: BALANCE.enemy.corpseTime,
    knockback: BALANCE.enemy.knockback,
    flashTime: BALANCE.enemy.flashTime,
    rng,
  };
}
