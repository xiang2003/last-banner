import type { StageId } from "./stages";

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

export interface DiceStats {
  /** At 3½ pips, a die's average. */
  damage: number;
  count: number;
  radius: number;
  cooldown: number;
  /** How often a die that shows 6 goes on to somebody else. */
  rerolls: number;
}
interface GaleStats {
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

export interface PoisonStats {
  /** Damage per tick to each enemy inside a cloud. */
  damage: number;
  /** Flasks per throw, each at a different nearby enemy. */
  count: number;
  radius: number;
  /** Seconds a cloud lingers. */
  duration: number;
  cooldown: number;
  /** Seconds between two ticks of the clouds. */
  tick: number;
}

export interface TrailStats {
  /** Damage per tick to each enemy standing in the fire. */
  damage: number;
  /** Radius of each patch of fire. */
  radius: number;
  /** Seconds a patch burns. */
  duration: number;
  /** Seconds between two ticks of the fire. */
  tick: number;
}

export interface AxeStats {
  damage: number;
  /** Axes per throw, fanned out around the aim. */
  count: number;
  /** How far an axe flies before it turns back (m). */
  range: number;
  speed: number;
  cooldown: number;
  /** How close an enemy must be to the axe to be cut (m). */
  size: number;
}

export interface ShieldStats {
  /** Damage each time a shield strikes an enemy. */
  damage: number;
  shields: number;
  /** Distance of the shields from the hero (m). */
  orbit: number;
  /** Turns per second, in radians. */
  spin: number;
  /** How close an enemy must be to a shield to be struck (m). */
  reach: number;
  /** Seconds between two strikes of the shields. */
  tick: number;
  /** Extra shove on each strike (added to the usual knock-back). */
  push: number;
}

export interface BrushStats {
  damage: number;
  /** Half the stroke's width (m). */
  half: number;
  cooldown: number;
  /** What a closed loop does to everybody inside. */
  splash: number;
  /** How often its edge runs along the stroke: to the hero, or away from them and back. */
  strokes: number;
  /** A stroke ends with a flick at somebody up to so far off (m; 0: it does not). */
  flick: number;
}

export interface FireworksStats {
  damage: number;
  count: number;
  radius: number;
  cooldown: number;
  /** How many kinds of burst it knows (game/weapons/Fireworks.ts: SHAPES). */
  shapes: number;
}

export interface LanceStats {
  damage: number;
  /** Lances per thrust, fanned out around the aim. */
  count: number;
  /** How far a thrust reaches (m). */
  length: number;
  /** How far from the lance's line an enemy is still run through (m). */
  width: number;
  cooldown: number;
  /** Damage multiplier against elites and bosses. */
  eliteMul: number;
}

/** What passives change; per level only the fields a passive touches are listed. */
export interface PassiveStats {
  /** The hero's weapon damage multiplier (only endless mode's boosts raise it). */
  damageMul: number;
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
  /** Share of the hero's weapon damage that heals the hero (capped per second: LIFESTEAL.perSecond). */
  lifesteal: number;
  /** Experience gained multiplier. */
  xpMul: number;
  /** Chance that a hit of the hero's weapons is a critical one (CRIT.mul times the damage). */
  critChance: number;
  /** 多重施放: extra shots of every MULTI_SHOT_WEAPONS weapon, and their damage multiplier. */
  extraShots: number;
  shotDamageMul: number;
  /** 衝鋒號角: soldiers' attack speed multiplier. */
  soldierAttackSpeedMul: number;
}

export const NO_PASSIVES: PassiveStats = {
  damageMul: 1,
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
  lifesteal: 0,
  xpMul: 1,
  critChance: 0,
  extraShots: 0,
  shotDamageMul: 1,
  soldierAttackSpeedMul: 1,
};

/** 利刃: a critical hit's damage multiplier (致命一擊 raises it: AWAKEN.keen). */
export const CRIT = { mul: 2 } as const;

/** 嗜血: the most it heals in one second, however hard the weapons hit. */
export const LIFESTEAL = { perSecond: 4 } as const;

interface UpgradeBase<S> {
  name: string;
  /** One line per level describing what that level adds. */
  describe: (level: number) => string;
  levels: readonly S[];
  /** Only offered once the hero has soldiers (it does nothing without them). */
  army?: true;
  /** A hero's own weapon: never offered as a new weapon, only levelled by the hero who starts with it. */
  exclusive?: true;
  /** Only offered as a new weapon once this stage has been won. */
  opensAfter?: StageId;
}

/** What a passive turns into at its max level: a new way to play, not a bigger number. */
export interface Awakening {
  name: string;
  text: string;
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
  poison: {
    name: "毒霧瓶",
    describe: (l: number) =>
      l === 1 ? "朝敵人丟出毒瓶，留下持續傷害的毒霧" : l % 2 === 0 ? "毒瓶數 +1" : "傷害、範圍與毒霧時間提升",
    levels: [
      { damage: 6, count: 1, radius: 1.8, duration: 3, cooldown: 2.6, tick: 0.5 },
      { damage: 6, count: 2, radius: 1.8, duration: 3, cooldown: 2.6, tick: 0.5 },
      { damage: 9, count: 2, radius: 2.1, duration: 3.5, cooldown: 2.4, tick: 0.5 },
      { damage: 9, count: 3, radius: 2.1, duration: 3.5, cooldown: 2.4, tick: 0.5 },
      { damage: 13, count: 3, radius: 2.5, duration: 4, cooldown: 2.2, tick: 0.5 },
    ],
  },
  trail: {
    name: "烈焰足跡",
    describe: (l: number) =>
      l === 1 ? "走過的地方留下火痕，踩到的敵人持續受傷" : "傷害、火痕範圍與持續時間提升",
    levels: [
      { damage: 5, radius: 1.0, duration: 2.0, tick: 0.4 },
      { damage: 7, radius: 1.1, duration: 2.4, tick: 0.4 },
      { damage: 9, radius: 1.2, duration: 2.8, tick: 0.4 },
      { damage: 11, radius: 1.3, duration: 3.2, tick: 0.4 },
      { damage: 14, radius: 1.5, duration: 3.6, tick: 0.4 },
    ],
  },
  axe: {
    name: "迴旋飛斧",
    describe: (l: number) =>
      l === 1 ? "朝敵人丟出飛斧，飛出去再飛回來，來回都會穿透" : l % 2 === 1 ? "飛斧數 +1" : "傷害與距離提升",
    levels: [
      { damage: 14, count: 1, range: 7, speed: 11, cooldown: 1.9, size: 0.75 },
      { damage: 19, count: 1, range: 7.5, speed: 11, cooldown: 1.8, size: 0.8 },
      { damage: 19, count: 2, range: 7.5, speed: 12, cooldown: 1.7, size: 0.8 },
      { damage: 25, count: 2, range: 8, speed: 12, cooldown: 1.6, size: 0.85 },
      { damage: 31, count: 3, range: 8.5, speed: 13, cooldown: 1.5, size: 0.9 },
    ],
  },
  shield: {
    name: "守護飛盾",
    describe: (l: number) =>
      l === 1 ? "盾牌繞著英雄轉，撞到的敵人受傷並被推開" : l % 2 === 1 ? "盾牌數 +1" : "傷害與轉速提升",
    levels: [
      { damage: 12, shields: 2, orbit: 1.9, spin: 2.6, reach: 0.8, tick: 0.2, push: 2 },
      { damage: 16, shields: 2, orbit: 1.9, spin: 2.9, reach: 0.85, tick: 0.2, push: 2 },
      { damage: 16, shields: 3, orbit: 2.0, spin: 2.9, reach: 0.85, tick: 0.2, push: 3 },
      { damage: 21, shields: 3, orbit: 2.1, spin: 3.2, reach: 0.9, tick: 0.2, push: 3 },
      { damage: 27, shields: 4, orbit: 2.2, spin: 3.4, reach: 0.95, tick: 0.2, push: 3 },
    ],
  },
  lance: {
    name: "破陣長槍",
    describe: (l: number) =>
      l === 1
        ? "朝敵人刺出長槍，貫穿一整排；優先刺精英與頭目，對牠們 2 倍傷害"
        : l % 2 === 1
          ? "長槍數 +1"
          : l === 4
            ? "傷害與長度提升，對精英與頭目 2.5 倍"
            : "傷害與長度提升",
    levels: [
      { damage: 20, count: 1, length: 6, width: 0.6, cooldown: 1.5, eliteMul: 2 },
      { damage: 27, count: 1, length: 6.5, width: 0.6, cooldown: 1.45, eliteMul: 2 },
      { damage: 27, count: 2, length: 6.5, width: 0.65, cooldown: 1.4, eliteMul: 2 },
      { damage: 35, count: 2, length: 7, width: 0.7, cooldown: 1.35, eliteMul: 2.5 },
      { damage: 43, count: 3, length: 7.5, width: 0.7, cooldown: 1.3, eliteMul: 2.5 },
    ],
  },
  fireworks: {
    name: "沖天煙火",
    opensAfter: "forest",
    describe: (l: number) =>
      [
        "朝敵群連射煙火，落下時炸開；每輪最後一支最大",
        "學會「星芒」：五道火光往外竄",
        "煙火數 +1",
        "學會「垂柳」：火星落地繼續燒",
        "煙火數 +1，學會「秋菊」：外圈再炸一次",
      ][l - 1],
    levels: [
      { damage: 13, count: 2, radius: 1.5, cooldown: 2.3, shapes: 1 },
      { damage: 16, count: 2, radius: 1.6, cooldown: 2.2, shapes: 2 },
      { damage: 17, count: 3, radius: 1.7, cooldown: 2.1, shapes: 2 },
      { damage: 21, count: 3, radius: 1.8, cooldown: 2.0, shapes: 3 },
      { damage: 24, count: 4, radius: 2.0, cooldown: 1.8, shapes: 4 },
    ],
  },
  brush: {
    name: "潑墨揮毫",
    opensAfter: "frost",
    describe: (l: number) =>
      [
        "走過的路留下墨跡，拖慢並割傷敵人；繞成一圈就潑滿墨",
        "墨跡更寬，傷害提升",
        "每一筆的收尾甩出一道墨，打向最強的敵人",
        "墨鋒更快再走一次，潑墨更痛",
        "墨鋒去而復返，來回各割一次",
      ][l - 1],
    levels: [
      { damage: 20, half: 0.75, cooldown: 2.4, splash: 32, strokes: 1, flick: 0 },
      { damage: 26, half: 0.85, cooldown: 2.3, splash: 40, strokes: 1, flick: 0 },
      { damage: 30, half: 0.85, cooldown: 2.2, splash: 48, strokes: 1, flick: 7.5 },
      { damage: 37, half: 0.9, cooldown: 1.9, splash: 72, strokes: 1, flick: 7.5 },
      { damage: 40, half: 1, cooldown: 1.8, splash: 90, strokes: 2, flick: 7.5 },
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
  dice: {
    name: "命運骰子",
    exclusive: true,
    describe: (l: number) =>
      l === 1
        ? "擲出大骰子：點數越大，威力與範圍越大；擲出 6 就再擲一次，擲出 1 下一顆至少 4 點"
        : l % 2 === 1
          ? "骰子數 +1"
          : l === 4
            ? "傷害與範圍提升，6 點最多連擲 2 次"
            : "傷害與範圍提升、更快",
    levels: [
      { damage: 17, count: 1, radius: 1.7, cooldown: 1.3, rerolls: 1 },
      { damage: 23, count: 1, radius: 1.8, cooldown: 1.2, rerolls: 1 },
      { damage: 20, count: 2, radius: 1.9, cooldown: 1.2, rerolls: 1 },
      { damage: 26, count: 2, radius: 2, cooldown: 1.1, rerolls: 2 },
      { damage: 27, count: 3, radius: 2.1, cooldown: 1.1, rerolls: 2 },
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
  | UpgradeBase<DiceStats>
  | UpgradeBase<QuakeStats>
  | UpgradeBase<WhirlStats>
  | UpgradeBase<FireballStats>
  | UpgradeBase<ChainStats>
  | UpgradeBase<FrostStats>
  | UpgradeBase<ArcaneStats>
  | UpgradeBase<HolyStats>
  | UpgradeBase<PoisonStats>
  | UpgradeBase<TrailStats>
  | UpgradeBase<AxeStats>
  | UpgradeBase<ShieldStats>
  | UpgradeBase<LanceStats>
  | UpgradeBase<FireworksStats>
  | UpgradeBase<BrushStats>
>;

const LEVELS_5 = [1, 2, 3, 4, 5];

export const PASSIVES = {
  swift: {
    name: "疾行",
    awakening: { name: "疾風步", text: "連續移動 2 秒後，下一次受到的傷害完全閃避（6 秒冷卻）" },
    describe: () => "移動速度 +10%",
    levels: LEVELS_5.map((l) => ({ moveSpeedMul: 1 + 0.1 * l })),
  },
  vigor: {
    name: "堅韌",
    awakening: { name: "不屈", text: "每局一次：生命歸零時以 30% 生命站起，2 秒無敵" },
    describe: () => "最大生命 +20，並回復 20",
    levels: LEVELS_5.map((l) => ({ maxHpBonus: 20 * l })),
  },
  magnet: {
    name: "磁石",
    awakening: { name: "引力場", text: "每 20 秒把全場的經驗寶石與魂晶吸過來" },
    describe: () => "拾取範圍 +30%（寶石與魂晶）",
    levels: [1, 2, 3].map((l) => ({ pickupRadiusMul: 1 + 0.3 * l })),
  },
  area: {
    name: "擴散",
    awakening: { name: "餘波", text: "英雄的武器打中敵人時，擊退加倍（精英不受影響，頭目改為減速）" },
    describe: () => "武器範圍 +10%",
    levels: LEVELS_5.map((l) => ({ areaMul: 1 + 0.1 * l })),
  },
  haste: {
    name: "急速",
    awakening: { name: "連發", text: "武器每次發動，有 10% 機率立刻再發動一次" },
    describe: () => "武器冷卻 -8%",
    levels: LEVELS_5.map((l) => ({ cooldownMul: 1 - 0.08 * l })),
  },
  armor: {
    name: "鐵甲",
    awakening: { name: "荊棘", text: "被近身打中時，對身邊敵人反擊一次並擊退；燃燒最多 3 層" },
    describe: () => "每次受到的傷害 -1",
    levels: LEVELS_5.map((l) => ({ armor: l })),
  },
  regen: {
    name: "再生",
    awakening: { name: "生命湧泉", text: "生命全滿時，多出來的回復轉成護盾（上限 30）" },
    describe: () => "每秒回復 0.4 生命",
    levels: LEVELS_5.map((l) => ({ regen: 0.4 * l })),
  },
  armory: {
    name: "軍需鎧甲",
    awakening: { name: "鋼鐵方陣", text: "兵種生命低於 30% 時，3 秒內受傷減半（每名兵種 20 秒一次）" },
    describe: () => "兵種最大生命 +15%",
    army: true,
    levels: LEVELS_5.map((l) => ({ soldierHpMul: 1 + 0.15 * l })),
  },
  drill: {
    name: "操練",
    awakening: { name: "協同打擊", text: "兵種每第 5 擊造成 2 倍傷害" },
    describe: () => "兵種傷害 +12%",
    army: true,
    levels: LEVELS_5.map((l) => ({ soldierDamageMul: 1 + 0.12 * l })),
  },
  medic: {
    name: "戰地醫官",
    awakening: { name: "戰地急救", text: "兵種復活後 3 秒不受傷害；有兵種倒下時，身邊的兵種回復 15% 生命" },
    describe: () => "兵種復活冷卻 −12%",
    army: true,
    levels: LEVELS_5.map((l) => ({ respawnMul: 1 - 0.12 * l })),
  },
  lifesteal: {
    name: "嗜血",
    awakening: { name: "血祭", text: "每擊殺 100 名敵人，回復 10% 生命" },
    describe: () => `英雄武器傷害的 0.4% 轉為生命（每秒最多 ${LIFESTEAL.perSecond}）`,
    levels: LEVELS_5.map((l) => ({ lifesteal: 0.004 * l })),
  },
  learning: {
    name: "學識",
    awakening: { name: "博學", text: "升級時多一張卡可選（三選一變四選一）" },
    describe: () => "獲得的經驗 +8%",
    levels: LEVELS_5.map((l) => ({ xpMul: 1 + 0.08 * l })),
  },
  keen: {
    name: "利刃",
    awakening: { name: "致命一擊", text: "暴擊傷害從 2 倍變成 3 倍" },
    describe: () => "英雄武器的暴擊率 +5%（暴擊造成 2 倍傷害）",
    levels: LEVELS_5.map((l) => ({ critChance: 0.05 * l })),
  },
  multicast: {
    name: "多重施放",
    awakening: { name: "齊射", text: "多發武器再多 1 發" },
    describe: (l: number) =>
      l === 3
        ? "多發武器（火球、飛彈、聖光、毒瓶、飛斧、長槍、骰子）多 1 發，傷害 +5%"
        : "多發武器（火球、飛彈、聖光、毒瓶、飛斧、長槍、骰子）傷害 +5%",
    levels: LEVELS_5.map((l) => ({ shotDamageMul: 1 + 0.05 * l, extraShots: l >= 3 ? 1 : 0 })),
  },
  warhorn: {
    name: "衝鋒號角",
    awakening: { name: "衝鋒號", text: "每 20 秒吹響號角，5 秒內兵種攻速再 +40%" },
    describe: () => "兵種攻速 +8%",
    army: true,
    levels: LEVELS_5.map((l) => ({ soldierAttackSpeedMul: 1 + 0.08 * l })),
  },
} as const satisfies Record<string, UpgradeBase<Partial<PassiveStats>> & { awakening: Awakening }>;

/** The numbers behind the awakenings (their texts above say the same). */
export const AWAKEN = {
  swift: { moveFor: 2, cooldown: 6 },
  vigor: { hpShare: 0.3, invulnerable: 2 },
  magnet: { every: 20 },
  /** Added to the swarm's base knock-back (4) on the hero's hits: twice the push. */
  area: { knockback: 4 },
  haste: { chance: 0.1 },
  armor: { damage: 20, radius: 2.2, knockback: 6, maxBurnStacks: 3 },
  regen: { maxShield: 30 },
  armory: { below: 0.3, seconds: 3, damageMul: 0.5, every: 20 },
  drill: { every: 5, damageMul: 2 },
  medic: { guardFor: 3, healShare: 0.15, healRadius: 4 },
  lifesteal: { kills: 100, healShare: 0.1 },
  /** Cards in an upgrade draft once awakened (three before). */
  learning: { draftSize: 4 },
  /** A critical hit's multiplier once awakened (CRIT.mul before). */
  keen: { critMul: 3 },
  /** Shots added once awakened (齊射). */
  multicast: { extraShots: 1 },
  /** 衝鋒號: how often the horn sounds, for how long, and the attack speed it adds. */
  warhorn: { every: 20, duration: 5, attackSpeedMul: 1.4 },
} as const satisfies Record<PassiveId, object>;

export type WeaponId = keyof typeof WEAPONS;

/** The stage that has to be won before weapon `id` turns up in the drafts, if there is one. */
export const opensAfter = (id: WeaponId): StageId | undefined =>
  (WEAPONS[id] as UpgradeBase<unknown>).opensAfter;

/** The weapons any hero can learn, once the stages in `cleared` are won. */
export function commonWeapons(cleared: readonly StageId[] = []): WeaponId[] {
  return (Object.keys(WEAPONS) as WeaponId[]).filter((id) => {
    const after = opensAfter(id);
    return !("exclusive" in WEAPONS[id]) && (after === undefined || cleared.includes(after));
  });
}

/**
 * Weapons whose hits are spells (magic damage); the rest are blades and hammers (physical). An
 * evolved weapon keeps its base weapon's type.
 */
export const MAGIC_WEAPONS: ReadonlySet<WeaponId> = new Set<WeaponId>([
  "fireball",
  "chain",
  "frost",
  "arcane",
  "holy",
  "poison",
  "trail",
  "fireworks",
  "brush",
]);
export type PassiveId = keyof typeof PASSIVES;

/** 蓋牌: the levels a die gives at 1, 2, … 6 pips; and after an empty card, the least the next one shows. */
export const GAMBLE = { levels: [0, 1, 1, 2, 2, 3], consolation: 4 } as const;

/**
 * Weapons that fire several shots at once (a count in their stats): 多重施放 adds to the count and
 * to their damage. An evolved weapon keeps its base weapon's place; a form without a count only
 * gets the damage.
 */
export const MULTI_SHOT_WEAPONS: ReadonlySet<WeaponId> = new Set<WeaponId>([
  "fireball",
  "fireworks",
  "arcane",
  "holy",
  "poison",
  "axe",
  "lance",
  "dice",
]);

export const STARTING_WEAPON: WeaponId = "whirl";
