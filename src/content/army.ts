import type { UnitId } from "./units";

/**
 * The army: soldiers recruited on level-up, their formations and faction synergies. Like
 * balance.ts, every number a designer might tune lives here. Units: metres, seconds, hit points.
 */

export type FactionId = "kingdom" | "horde";
export type SoldierRole = "melee" | "ranged";

export interface SoldierDef {
  name: string;
  unit: UnitId;
  faction: FactionId;
  role: SoldierRole;
  /** One line for the recruit card. */
  blurb: string;
  maxHp: number;
  damage: number;
  /** Seconds between attacks. */
  cooldown: number;
  /** Melee: reach from the soldier's edge. Ranged: how far it shoots. */
  range: number;
  /** Ranged only: projectile speed (m/s). */
  projectileSpeed?: number;
  /** Damage radius around the hit point (0 = one target). */
  splash: number;
}

export const SOLDIERS = {
  footman: {
    name: "步兵",
    unit: "footman",
    faction: "kingdom",
    role: "melee",
    blurb: "血厚的近戰兵，擋在英雄前面，順劈身前敵人",
    maxHp: 160,
    damage: 16,
    cooldown: 0.8,
    range: 0.7,
    splash: 0.8,
  },
  archer: {
    name: "弓箭手",
    unit: "archer",
    faction: "kingdom",
    role: "ranged",
    blurb: "遠距離射擊單一目標",
    maxHp: 80,
    damage: 18,
    cooldown: 0.9,
    range: 9,
    projectileSpeed: 20,
    splash: 0,
  },
  grunt: {
    name: "獸人步兵",
    unit: "orc-grunt",
    faction: "horde",
    role: "melee",
    blurb: "重擊近戰兵，打中會波及身旁敵人",
    maxHp: 120,
    damage: 24,
    cooldown: 1.0,
    range: 0.8,
    splash: 1.2,
  },
  axe: {
    name: "投斧手",
    unit: "axe-thrower",
    faction: "horde",
    role: "ranged",
    blurb: "中距離擲斧，落點小範圍傷害",
    maxHp: 90,
    damage: 20,
    cooldown: 1.1,
    range: 6.5,
    projectileSpeed: 13,
    splash: 1.2,
  },
} as const satisfies Record<string, SoldierDef>;

export type SoldierId = keyof typeof SOLDIERS;

export const ARMY = {
  /** Most soldiers following the hero at once. */
  maxSoldiers: 12,
  /** Same type and star: this many merge into one soldier of the next star. */
  mergeCount: 3,
  /** Stat multiplier (HP and damage) per star, index 0 = ★1. */
  starMul: [1, 1.8, 3.2],
  /** Body radius used for blocking enemies. */
  radius: 0.45,
  /** Soldiers run this much faster than the hero's base speed, so they can catch up. */
  speedOverHero: 1.2,
  /** A soldier this far from its slot is teleported back (left behind behind a wall of enemies). */
  leash: 14,
  /** Damage per second each touching enemy deals to a soldier. */
  contactDps: 4,
  /** At most this many enemies hurt one soldier at a time (a mob cannot delete it in one frame). */
  maxAttackers: 3,
  /** Living soldiers heal this share of their max HP per second. */
  regenPerSecond: 0.03,
  /** A fallen soldier leaves a banner; the hero walking over it within this time revives it. */
  bannerTime: 10,
  /** Small, and only after a moment, so reviving takes walking over on purpose (the shield wall's
   * ring sits well outside it). */
  bannerPickupRadius: 0.8,
  bannerArmDelay: 1,
  /** Share of max HP a revived soldier comes back with. */
  reviveHp: 0.5,
  /** Every this many levels (Lv 3, 6, 9 …) the level-up is a recruit draft instead of upgrades. */
  recruitEvery: 3,
  /** Cards in a recruit draft: the usual three, plus one for the Lord Commander's trait. */
  recruitDraftSize: 4,
} as const;

export type FormationId = "wall" | "spread";

export interface FormationDef {
  name: string;
  /** Distance of the first ring of slots from the hero. */
  ringRadius: number;
  /** Extra rings start this much further out. */
  ringStep: number;
  /** How far from its slot a melee soldier will step out to fight. */
  engage: number;
  damageTakenMul: number;
  attackSpeedMul: number;
  rangeMul: number;
}

export const FORMATIONS: Record<FormationId, FormationDef> = {
  wall: {
    name: "盾牆",
    ringRadius: 1.35,
    ringStep: 0.95,
    engage: 1.0,
    damageTakenMul: 0.7,
    attackSpeedMul: 0.85,
    rangeMul: 1,
  },
  spread: {
    name: "散開",
    ringRadius: 3.2,
    ringStep: 1.4,
    engage: 2.6,
    damageTakenMul: 1,
    attackSpeedMul: 1.15,
    rangeMul: 1.2,
  },
};

export const STARTING_FORMATION: FormationId = "wall";

export interface SynergyTier {
  /** Soldiers of the faction needed. */
  count: number;
  text: string;
}

export interface FactionDef {
  name: string;
  tiers: readonly SynergyTier[];
}

export const FACTIONS: Record<FactionId, FactionDef> = {
  kingdom: {
    name: "人類王國",
    tiers: [
      { count: 2, text: "全隊受到傷害 −10%" },
      { count: 4, text: "每 20 秒全隊與英雄獲得護盾" },
    ],
  },
  horde: {
    name: "獸人部落",
    tiers: [
      { count: 2, text: "全隊攻速 +10%" },
      { count: 4, text: "兵種擊殺時 10% 機率狂暴（攻速 +50%）" },
    ],
  },
};

/** Synergy numbers, kept next to the tier texts above. */
export const SYNERGY = {
  kingdomArmor: 0.9,
  kingdomShieldEvery: 20,
  /** Shield as a share of each unit's max HP. */
  kingdomShield: 0.25,
  hordeAttackSpeed: 1.1,
  hordeBerserkChance: 0.1,
  hordeBerserkTime: 4,
  hordeBerserkSpeed: 1.5,
} as const;
