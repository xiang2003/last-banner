import type { UnitId } from "./units";

/**
 * The army: soldiers recruited on level-up, their formations and faction synergies. Like
 * balance.ts, every number a designer might tune lives here. Units: metres, seconds, hit points.
 */

export type FactionId = "kingdom" | "horde" | "dwarf" | "sylvan";
/** melee: fights at its slot. ranged: shoots from it. support: never attacks; heals or drums. */
export type SoldierRole = "melee" | "ranged" | "support";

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
  /** Ranged only: instead of a projectile, lightning that jumps to this many more enemies. */
  chainJumps?: number;
  /** Support: HP restored to the most hurt ally in `range` every `cooldown` (scales with star). */
  heal?: number;
  /** Support: HP restored to every ally in `range` (hero included) every `cooldown` (scales with star). */
  healAll?: number;
  /**
   * Support: soldiers within `radius` attack this much faster (+0.1 per extra star) and/or take
   * this share of damage (−0.05 per extra star). Auras of one kind do not stack.
   */
  aura?: { radius: number; attackSpeed?: number; damageTaken?: number };
  /** Share of damage this soldier takes (its own armour; 1 = none). */
  damageTaken?: number;
  /** Seconds the enemies it hits stay slowed. */
  slow?: number;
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
  priest: {
    name: "牧師",
    unit: "priest",
    faction: "kingdom",
    role: "support",
    blurb: "不攻擊；定時治療傷勢最重的兵種或英雄",
    maxHp: 90,
    damage: 0,
    cooldown: 3,
    range: 7,
    splash: 0,
    heal: 14,
  },
  mage: {
    name: "法師",
    unit: "mage",
    faction: "kingdom",
    role: "ranged",
    blurb: "緩慢施放大範圍爆炸法球",
    maxHp: 70,
    damage: 26,
    cooldown: 1.8,
    range: 8,
    projectileSpeed: 11,
    splash: 1.9,
  },
  shaman: {
    name: "獸人薩滿",
    unit: "orc-shaman",
    faction: "horde",
    role: "ranged",
    blurb: "召喚閃電，在敵人之間跳躍三次",
    maxHp: 100,
    damage: 15,
    cooldown: 1.4,
    range: 7,
    splash: 0,
    chainJumps: 3,
  },
  drummer: {
    name: "戰鼓手",
    unit: "war-drummer",
    faction: "horde",
    role: "support",
    blurb: "不攻擊；鼓聲讓附近兵種攻速 +25%",
    maxHp: 130,
    damage: 0,
    cooldown: 2.4,
    range: 0,
    splash: 0,
    aura: { radius: 5, attackSpeed: 1.25 },
  },
  shieldbearer: {
    name: "矮人盾衛",
    unit: "dwarf-shieldbearer",
    faction: "dwarf",
    role: "melee",
    blurb: "身披重甲，受到的傷害 −40%，用盾撞開身前敵人",
    maxHp: 200,
    damage: 12,
    cooldown: 0.9,
    range: 0.7,
    splash: 0.9,
    damageTaken: 0.6,
  },
  musketeer: {
    name: "矮人火槍手",
    unit: "dwarf-musketeer",
    faction: "dwarf",
    role: "ranged",
    blurb: "射程最遠，裝填緩慢，一槍重創單一目標",
    maxHp: 80,
    damage: 46,
    cooldown: 2.0,
    range: 11,
    projectileSpeed: 32,
    splash: 0,
  },
  engineer: {
    name: "矮人工兵",
    unit: "dwarf-engineer",
    faction: "dwarf",
    role: "ranged",
    blurb: "拋出炸藥包，炸開一大片敵人",
    maxHp: 110,
    damage: 30,
    cooldown: 2.2,
    range: 7.5,
    projectileSpeed: 9,
    splash: 2.1,
  },
  runePriest: {
    name: "符文祭司",
    unit: "rune-priest",
    faction: "dwarf",
    role: "support",
    blurb: "不攻擊；符文讓附近兵種受到的傷害 −25%",
    maxHp: 120,
    damage: 0,
    cooldown: 2.4,
    range: 0,
    splash: 0,
    aura: { radius: 5, damageTaken: 0.75 },
  },
  warden: {
    name: "林地守衛",
    unit: "grove-warden",
    faction: "sylvan",
    role: "melee",
    blurb: "出手快的近戰兵，打中的敵人被藤蔓纏住減速",
    maxHp: 130,
    damage: 14,
    cooldown: 0.6,
    range: 0.8,
    splash: 0.7,
    slow: 1.5,
  },
  ranger: {
    name: "遊俠",
    unit: "ranger",
    faction: "sylvan",
    role: "ranged",
    blurb: "連珠快箭，射速最快的遠程兵",
    maxHp: 75,
    damage: 10,
    cooldown: 0.45,
    range: 9.5,
    projectileSpeed: 24,
    splash: 0,
  },
  treant: {
    name: "樹人",
    unit: "treant",
    faction: "sylvan",
    role: "melee",
    blurb: "最高的生命，緩慢重砸一大片敵人",
    maxHp: 260,
    damage: 34,
    cooldown: 1.9,
    range: 0.9,
    splash: 1.7,
  },
  druid: {
    name: "德魯伊",
    unit: "elf-druid",
    faction: "sylvan",
    role: "support",
    blurb: "不攻擊；定時回復範圍內所有兵種與英雄",
    maxHp: 90,
    damage: 0,
    cooldown: 3.5,
    range: 5,
    splash: 0,
    healAll: 6,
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
  /** Healing grows more gently with stars than HP and damage do, so ★3 healers cannot outheal a mob. */
  healStarMul: [1, 1.4, 1.8],
  /**
   * Soldier heals that land on the hero restore only this share: the hero has far more HP and its
   * own sustain, and full heals made a healer escort all but immortal.
   */
  heroHealShare: 0.7,
  /** Body radius used for blocking enemies. */
  radius: 0.45,
  /**
   * Soldiers never stand closer than this to the hero's centre (hero radius + soldier radius): the
   * hero walks through its own ranks and they step aside, instead of overlapping it. Kept below
   * the shield wall's ring (1.35 m).
   */
  heroClearance: 0.95,
  /** Soldiers run this much faster than the hero's base speed, so they can catch up. */
  speedOverHero: 1.2,
  /** A soldier this far from its slot is teleported back (left behind behind a wall of enemies). */
  leash: 14,
  /**
   * A touching enemy deals its own contact damage (the hero's per-hit figure) this many times per
   * second to a soldier, so bigger enemies hurt soldiers more.
   */
  contactHitsPerSecond: 1.5,
  /** At most this many enemies hurt one soldier at a time (a mob cannot delete it in one frame). */
  maxAttackers: 3,
  /** Soldiers out of combat heal this share of their max HP per second… */
  regenPerSecond: 0.04,
  /** …once they have taken no damage for this long. */
  regenDelay: 3,
  /** A fallen soldier leaves a banner and rises again by the hero after this many seconds. */
  respawnTime: 12,
  /** Upgrades and synergies never bring the respawn below this. */
  minRespawnTime: 3,
  /** Share of max HP a soldier comes back with when it respawns. */
  respawnHp: 1,
  /** Small, and only after a moment, so reviving takes walking over on purpose (the shield wall's
   * ring sits well outside it). */
  bannerPickupRadius: 0.8,
  bannerArmDelay: 1,
  /** Share of max HP a soldier picked up from its banner (before the respawn) comes back with. */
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
      { count: 6, text: "英雄受到致命傷時，由一名兵種代死（每 60 秒一次）" },
    ],
  },
  horde: {
    name: "獸人部落",
    tiers: [
      { count: 2, text: "全隊攻速 +10%" },
      { count: 4, text: "兵種擊殺時 10% 機率狂暴（攻速 +50%）" },
      { count: 6, text: "全隊吸血：兵種造成傷害的 15% 回復自身" },
    ],
  },
  dwarf: {
    name: "矮人山堡",
    tiers: [
      { count: 2, text: "全隊最大生命 +15%" },
      { count: 4, text: "兵種復活冷卻 −40%" },
      { count: 6, text: "兵種倒下時引爆火藥，重創周圍敵人" },
    ],
  },
  sylvan: {
    name: "精靈林地",
    tiers: [
      { count: 2, text: "遠程兵種射程 +15%" },
      { count: 4, text: "遠程兵種攻擊時 25% 機率多射一發" },
      { count: 6, text: "兵種戰鬥中也會回復生命，英雄每秒回復 1 生命" },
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
  kingdomSacrificeEvery: 60,
  /** HP share the hero keeps after a soldier takes the fatal blow. */
  kingdomSacrificeHp: 0.3,
  hordeLifesteal: 0.15,
  dwarfHp: 1.15,
  dwarfRespawn: 0.6,
  /** Blast when a soldier falls: damage (× the soldier's star multiplier) and radius. */
  dwarfBlastDamage: 70,
  dwarfBlastRadius: 2.6,
  sylvanRange: 1.15,
  sylvanExtraShot: 0.25,
  /** Share of max HP per second soldiers regain even while fighting. */
  sylvanRegen: 0.015,
  sylvanHeroRegen: 1,
} as const;
