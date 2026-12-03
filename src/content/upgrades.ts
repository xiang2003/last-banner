/**
 * Weapons and passives offered on level-up. Each entry lists its stats per level (index 0 = level 1),
 * so the max level is the length of `levels`. Descriptions are shown on the level-up cards.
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

export interface PassiveStats {
  moveSpeedMul: number;
  maxHpBonus: number;
  pickupRadiusMul: number;
}

interface UpgradeBase<S> {
  name: string;
  /** One line per level describing what that level adds. */
  describe: (level: number) => string;
  levels: readonly S[];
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
} as const satisfies Record<string, UpgradeBase<WhirlStats> | UpgradeBase<FireballStats>>;

export const PASSIVES = {
  swift: {
    name: "疾行",
    describe: () => "移動速度 +10%",
    levels: [1, 2, 3, 4, 5].map((l) => ({ moveSpeedMul: 1 + 0.1 * l, maxHpBonus: 0, pickupRadiusMul: 1 })),
  },
  vigor: {
    name: "堅韌",
    describe: () => "最大生命 +20，並回復 20",
    levels: [1, 2, 3, 4, 5].map((l) => ({ moveSpeedMul: 1, maxHpBonus: 20 * l, pickupRadiusMul: 1 })),
  },
  magnet: {
    name: "磁石",
    describe: () => "拾取範圍 +30%",
    levels: [1, 2, 3].map((l) => ({ moveSpeedMul: 1, maxHpBonus: 0, pickupRadiusMul: 1 + 0.3 * l })),
  },
} as const satisfies Record<string, UpgradeBase<PassiveStats>>;

export type WeaponId = keyof typeof WEAPONS;
export type PassiveId = keyof typeof PASSIVES;

export const STARTING_WEAPON: WeaponId = "whirl";
