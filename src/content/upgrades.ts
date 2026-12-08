/**
 * Weapons and passives offered on level-up. Each entry lists its stats per level (index 0 = level 1),
 * so the max level is the length of `levels`. Descriptions are shown on the level-up cards.
 * Weapon radii and cooldowns are base values: the area and cooldown passives scale them.
 */
export interface WhirlStats {
  damage: number;
  radius: number;
  cooldown: number;
}

export interface FireballStats {
  damage: number;
  /** Fireballs per volley, each at a different nearby enemy. */
  count: number;
  cooldown: number;
  blastRadius: number;
  speed: number;
}

export interface ChainStats {
  damage: number;
  /** Enemies hit after the first. */
  jumps: number;
  cooldown: number;
  /** Reach of the first strike from the hero, and of each jump. */
  range: number;
  jumpRange: number;
}

export interface FrostStats {
  damage: number;
  radius: number;
  cooldown: number;
  /** Seconds hit enemies stay slowed. */
  chill: number;
}

export interface ArcaneStats {
  damage: number;
  /** Missiles per volley. */
  count: number;
  cooldown: number;
  speed: number;
}

export interface GaleStats {
  damage: number;
  /** Length of each slash's cone (m). */
  reach: number;
  cooldown: number;
  /** Slashes per swing, each at a different nearby enemy. */
  slashes: number;
}

export interface QuakeStats {
  damage: number;
  radius: number;
  cooldown: number;
  /** Seconds the crowd hit by the slam stands rooted. */
  root: number;
  /** Outer edge of the aftershock ring (m) and its damage. */
  aftershock: number;
  shockDamage: number;
}

export interface HolyStats {
  damage: number;
  /** Pillars per cast, each on a different enemy. */
  count: number;
  radius: number;
  cooldown: number;
  /** Seconds between the mark on the ground and the pillar landing. */
  delay: number;
}

/** What passives change; per level only the fields a passive touches are listed. */
export interface PassiveStats {
  moveSpeedMul: number;
  maxHpBonus: number;
  pickupRadiusMul: number;
  /** Weapon radius multiplier. */
  areaMul: number;
  /** Weapon cooldown multiplier (lower is faster). */
  cooldownMul: number;
  /** Damage taken per hit is reduced by this much (never below 1). */
  armor: number;
  /** HP regained per second. */
  regen: number;
  /** Soldiers' max HP multiplier. */
  soldierHpMul: number;
  /** Soldiers' damage multiplier. */
  soldierDamageMul: number;
  /** Fallen soldiers' respawn time multiplier (lower is sooner). */
  respawnMul: number;
}

export const NO_PASSIVES: PassiveStats = {
  moveSpeedMul: 1,
  maxHpBonus: 0,
  pickupRadiusMul: 1,
  areaMul: 1,
  cooldownMul: 1,
  armor: 0,
  regen: 0,
  soldierHpMul: 1,
  soldierDamageMul: 1,
  respawnMul: 1,
};

interface UpgradeBase<S> {
  name: string;
  /** One line per level describing what that level adds. */
  describe: (level: number) => string;
  levels: readonly S[];
  /** Only offered once the hero has soldiers (it does nothing without them). */
  army?: true;
  /** A hero's own weapon: never offered as a new weapon, only levelled by the hero who starts with it. */
  exclusive?: true;
}

export const WEAPONS = {
  whirl: {
    name: "旋風劍斬",
    describe: (l: number) => (l === 1 ? "週期性斬擊周圍所有敵人" : "傷害與範圍提升、冷卻縮短"),
    levels: [
      { damage: 10, radius: 2.3, cooldown: 1.3 },
      { damage: 14, radius: 2.5, cooldown: 1.2 },
      { damage: 18, radius: 2.7, cooldown: 1.1 },
      { damage: 24, radius: 2.9, cooldown: 1.0 },
      { damage: 32, radius: 3.2, cooldown: 0.85 },
    ],
  },
  fireball: {
    name: "火球投擲",
    describe: (l: number) =>
      l === 1 ? "朝最近的敵人投出爆炸火球" : l % 2 === 0 ? "火球數 +1" : "傷害與爆炸範圍提升",
    levels: [
      { damage: 16, count: 1, cooldown: 1.6, blastRadius: 1.6, speed: 12 },
      { damage: 16, count: 2, cooldown: 1.6, blastRadius: 1.6, speed: 12 },
      { damage: 22, count: 2, cooldown: 1.4, blastRadius: 1.9, speed: 13 },
      { damage: 22, count: 3, cooldown: 1.4, blastRadius: 1.9, speed: 13 },
      { damage: 30, count: 3, cooldown: 1.2, blastRadius: 2.3, speed: 14 },
    ],
  },
  chain: {
    name: "連鎖閃電",
    describe: (l: number) => (l === 1 ? "閃電擊中最近的敵人並在敵群間跳躍" : "傷害與跳躍次數提升"),
    levels: [
      { damage: 14, jumps: 3, cooldown: 1.6, range: 9, jumpRange: 3.5 },
      { damage: 18, jumps: 4, cooldown: 1.5, range: 9, jumpRange: 3.5 },
      { damage: 22, jumps: 5, cooldown: 1.4, range: 10, jumpRange: 3.8 },
      { damage: 28, jumps: 6, cooldown: 1.3, range: 10, jumpRange: 3.8 },
      { damage: 36, jumps: 8, cooldown: 1.1, range: 11, jumpRange: 4.2 },
    ],
  },
  frost: {
    name: "冰霜新星",
    describe: (l: number) => (l === 1 ? "周圍爆發寒氣，傷害並減速敵人" : "傷害、範圍與減速時間提升"),
    levels: [
      { damage: 8, radius: 3.2, cooldown: 2.6, chill: 1.5 },
      { damage: 11, radius: 3.5, cooldown: 2.4, chill: 1.8 },
      { damage: 14, radius: 3.8, cooldown: 2.2, chill: 2.0 },
      { damage: 18, radius: 4.2, cooldown: 2.0, chill: 2.3 },
      { damage: 24, radius: 4.8, cooldown: 1.7, chill: 2.6 },
    ],
  },
  arcane: {
    name: "奧術飛彈",
    describe: (l: number) =>
      l === 1 ? "發射追蹤敵人的奧術飛彈" : l % 2 === 0 ? "飛彈數 +1" : "傷害提升、飛彈數 +1",
    levels: [
      { damage: 12, count: 2, cooldown: 1.4, speed: 9 },
      { damage: 12, count: 3, cooldown: 1.3, speed: 9 },
      { damage: 16, count: 4, cooldown: 1.2, speed: 10 },
      { damage: 16, count: 5, cooldown: 1.1, speed: 10 },
      { damage: 22, count: 6, cooldown: 1.0, speed: 11 },
    ],
  },
  holy: {
    name: "聖光審判",
    describe: (l: number) =>
      l === 1 ? "聖光柱降在敵人身上，重創周圍" : l % 2 === 0 ? "光柱數 +1" : "傷害與範圍提升",
    levels: [
      { damage: 30, count: 1, radius: 1.6, cooldown: 3.0, delay: 0.45 },
      { damage: 30, count: 2, radius: 1.6, cooldown: 2.8, delay: 0.45 },
      { damage: 40, count: 2, radius: 1.9, cooldown: 2.6, delay: 0.4 },
      { damage: 40, count: 3, radius: 1.9, cooldown: 2.4, delay: 0.4 },
      { damage: 55, count: 4, radius: 2.2, cooldown: 2.0, delay: 0.35 },
    ],
  },
  gale: {
    name: "疾風連斬",
    exclusive: true,
    describe: (l: number) =>
      l === 1 ? "快速朝最近的敵人揮出扇形斬擊" : l % 2 === 1 ? "每次多斬一個方向" : "傷害與距離提升、更快",
    levels: [
      { damage: 9, reach: 2.6, cooldown: 0.55, slashes: 1 },
      { damage: 12, reach: 2.7, cooldown: 0.5, slashes: 1 },
      { damage: 14, reach: 2.9, cooldown: 0.5, slashes: 2 },
      { damage: 18, reach: 3.0, cooldown: 0.45, slashes: 2 },
      { damage: 22, reach: 3.3, cooldown: 0.4, slashes: 3 },
    ],
  },
  quake: {
    name: "雷錘震地",
    exclusive: true,
    describe: (l: number) =>
      l === 1 ? "重錘砸地：周圍的敵人受傷並定身，餘震再傷外圈" : "傷害、範圍與定身時間提升",
    levels: [
      { damage: 18, radius: 2.4, cooldown: 2.2, root: 0.6, aftershock: 3.6, shockDamage: 10 },
      { damage: 24, radius: 2.5, cooldown: 2.1, root: 0.7, aftershock: 3.8, shockDamage: 13 },
      { damage: 30, radius: 2.7, cooldown: 2.0, root: 0.8, aftershock: 4.0, shockDamage: 17 },
      { damage: 38, radius: 2.9, cooldown: 1.8, root: 0.9, aftershock: 4.3, shockDamage: 22 },
      { damage: 50, radius: 3.2, cooldown: 1.6, root: 1.0, aftershock: 4.8, shockDamage: 30 },
    ],
  },
} as const satisfies Record<
  string,
  | UpgradeBase<GaleStats>
  | UpgradeBase<QuakeStats>
  | UpgradeBase<WhirlStats>
  | UpgradeBase<FireballStats>
  | UpgradeBase<ChainStats>
  | UpgradeBase<FrostStats>
  | UpgradeBase<ArcaneStats>
  | UpgradeBase<HolyStats>
>;

const LEVELS_5 = [1, 2, 3, 4, 5];

export const PASSIVES = {
  swift: {
    name: "疾行",
    describe: () => "移動速度 +10%",
    levels: LEVELS_5.map((l) => ({ moveSpeedMul: 1 + 0.1 * l })),
  },
  vigor: {
    name: "堅韌",
    describe: () => "最大生命 +20，並回復 20",
    levels: LEVELS_5.map((l) => ({ maxHpBonus: 20 * l })),
  },
  magnet: {
    name: "磁石",
    describe: () => "拾取範圍 +30%",
    levels: [1, 2, 3].map((l) => ({ pickupRadiusMul: 1 + 0.3 * l })),
  },
  area: {
    name: "擴散",
    describe: () => "武器範圍 +10%",
    levels: LEVELS_5.map((l) => ({ areaMul: 1 + 0.1 * l })),
  },
  haste: {
    name: "急速",
    describe: () => "武器冷卻 -8%",
    levels: LEVELS_5.map((l) => ({ cooldownMul: 1 - 0.08 * l })),
  },
  armor: {
    name: "鐵甲",
    describe: () => "每次受到的傷害 -1",
    levels: LEVELS_5.map((l) => ({ armor: l })),
  },
  regen: {
    name: "再生",
    describe: () => "每秒回復 0.4 生命",
    levels: LEVELS_5.map((l) => ({ regen: 0.4 * l })),
  },
  armory: {
    name: "軍需鎧甲",
    describe: () => "兵種最大生命 +15%",
    army: true,
    levels: LEVELS_5.map((l) => ({ soldierHpMul: 1 + 0.15 * l })),
  },
  drill: {
    name: "操練",
    describe: () => "兵種傷害 +12%",
    army: true,
    levels: LEVELS_5.map((l) => ({ soldierDamageMul: 1 + 0.12 * l })),
  },
  medic: {
    name: "戰地醫官",
    describe: () => "兵種復活冷卻 −12%",
    army: true,
    levels: LEVELS_5.map((l) => ({ respawnMul: 1 - 0.12 * l })),
  },
} as const satisfies Record<string, UpgradeBase<Partial<PassiveStats>>>;

export type WeaponId = keyof typeof WEAPONS;
export type PassiveId = keyof typeof PASSIVES;

export const STARTING_WEAPON: WeaponId = "whirl";
