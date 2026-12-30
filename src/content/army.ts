import type { StageId } from "./stages";
import type { UnitId } from "./units";

/**
 * The army: soldiers recruited on level-up, their formations and faction synergies. Like
 * balance.ts, every number a designer might tune lives here. Units: metres, seconds, hit points.
 */

export type FactionId = "kingdom" | "horde" | "dwarf" | "sylvan" | "demon" | "lizard" | "heaven";
/** The second synergy axis: what a soldier does in the fight, whatever its faction. */
export type ClassId = "guardian" | "marksman" | "caster" | "brawler" | "mystic";
/** Any synergy: a faction (origin) or a class. */
export type SynergyId = FactionId | ClassId;
/** melee: fights at its slot. ranged: shoots from it. support: never attacks; heals or drums. */
export type SoldierRole = "melee" | "ranged" | "support";

export interface SoldierDef {
  name: string;
  unit: UnitId;
  faction: FactionId;
  class: ClassId;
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
  /** It can only be recruited once this stage has been won (on top of its faction being open). */
  opensAfter?: StageId;
  /** Its hits are spells (magic damage); without it, physical. */
  magic?: true;
  /** Share of damage this soldier takes (its own armour; 1 = none). */
  damageTaken?: number;
  /** Seconds the enemies it hits stay slowed. */
  slow?: number;
  /** Support with an `aura` radius: each pulse curses the enemies in it for this many seconds
   * (they take more damage from every source, like the brawlers' exposure). */
  curse?: number;
  /**
   * Support with an `aura` radius: each pulse poisons the enemies in it, `dps` (× star) for
   * `seconds` (see SYNERGY's venom: poison keeps the stronger dose and refreshes).
   */
  venom?: { dps: number; seconds: number };
  /** Support with an `aura` radius: each pulse shields the soldiers in it for this share of their max HP. */
  ward?: number;
  /** Ranged only: enemies its shots pass through after the first, whatever its star. */
  pierce?: number;
  /** Ranged only: its shots are heavy ones, drawn this much bigger. */
  heavy?: number;
  /** It has no place in the formation: it fights where its own way takes it (game/army/ways). */
  roams?: true;
  /** It wears a model the enemy fields as well: a ring on the ground says whose it is. */
  ringed?: true;
  /** What it attacks with, if not the usual swing, and what its own way of fighting looks like (clips). */
  attackClip?: string;
  artClip?: string;
}

export const SOLDIERS = {
  footman: {
    name: "步兵",
    unit: "footman",
    faction: "kingdom",
    class: "guardian",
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
    class: "marksman",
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
    class: "brawler",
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
    class: "caster",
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
    class: "mystic",
    magic: true,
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
    class: "caster",
    magic: true,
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
    class: "caster",
    magic: true,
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
    class: "mystic",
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
    class: "guardian",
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
    class: "marksman",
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
    class: "caster",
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
    class: "mystic",
    magic: true,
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
    class: "brawler",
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
    class: "marksman",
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
    class: "guardian",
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
    class: "mystic",
    magic: true,
    role: "support",
    blurb: "不攻擊；定時回復範圍內所有兵種與英雄",
    maxHp: 90,
    damage: 0,
    cooldown: 3.5,
    range: 5,
    splash: 0,
    healAll: 6,
  },
  legionary: {
    name: "惡魔軍團兵",
    unit: "demon-legionary",
    faction: "demon",
    class: "guardian",
    role: "melee",
    blurb: "持盾的惡魔步兵，血厚，順劈身前敵人",
    maxHp: 170,
    damage: 15,
    cooldown: 0.85,
    range: 0.7,
    splash: 0.8,
  },
  imp: {
    name: "添火小鬼",
    unit: "imp-stoker",
    faction: "demon",
    class: "brawler",
    role: "melee",
    blurb: "血薄手快的小鬼，用火鉗連戳",
    maxHp: 90,
    damage: 11,
    cooldown: 0.5,
    range: 0.7,
    splash: 0.6,
  },
  spineHurler: {
    name: "棘刺投手",
    unit: "spine-hurler",
    faction: "demon",
    class: "marksman",
    role: "ranged",
    blurb: "連續擲出骨刺，射程中等",
    maxHp: 80,
    damage: 15,
    cooldown: 0.8,
    range: 8.5,
    projectileSpeed: 22,
    splash: 0,
  },
  whisperMatron: {
    name: "低語魔女",
    unit: "whisper-matron",
    faction: "demon",
    class: "mystic",
    magic: true,
    role: "support",
    blurb: "不攻擊；低語詛咒周圍的敵人，3 秒內受到所有傷害 +25%",
    maxHp: 100,
    damage: 0,
    cooldown: 2.6,
    range: 0,
    splash: 0,
    aura: { radius: 5 },
    curse: 3,
  },
  scaleWarrior: {
    name: "鱗甲戰士",
    unit: "scale-warrior",
    faction: "lizard",
    class: "guardian",
    role: "melee",
    blurb: "鱗甲厚重的蜥蜴戰士，受到傷害 −10%，順劈身前敵人",
    maxHp: 165,
    damage: 14,
    cooldown: 0.85,
    range: 0.7,
    splash: 0.8,
    damageTaken: 0.9,
  },
  runnerRider: {
    name: "迅蜥騎手",
    unit: "runner-rider",
    faction: "lizard",
    class: "brawler",
    role: "melee",
    blurb: "騎迅蜥的突擊兵，出手快、攻擊距離長",
    maxHp: 125,
    damage: 17,
    cooldown: 0.7,
    range: 1.0,
    splash: 0.9,
  },
  dartThrower: {
    name: "飛鏢手",
    unit: "dart-thrower",
    faction: "lizard",
    class: "caster",
    role: "ranged",
    blurb: "擲出毒鏢，落點小範圍傷害",
    maxHp: 85,
    damage: 15,
    cooldown: 0.9,
    range: 7,
    projectileSpeed: 18,
    splash: 0.9,
  },
  chameleonShaman: {
    name: "變色龍薩滿",
    unit: "chameleon-shaman",
    faction: "lizard",
    class: "mystic",
    magic: true,
    role: "support",
    blurb: "不攻擊；毒霧脈動讓周圍的敵人中毒 3 秒",
    maxHp: 95,
    damage: 0,
    cooldown: 2.6,
    range: 0,
    splash: 0,
    aura: { radius: 5 },
    venom: { dps: 6, seconds: 3 },
  },
  gateWarden: {
    name: "守門衛士",
    unit: "gate-warden",
    faction: "heaven",
    class: "guardian",
    role: "melee",
    blurb: "持長矛的天界守衛，攻擊距離長，受到傷害 −10%",
    maxHp: 160,
    damage: 13,
    cooldown: 0.85,
    range: 1.1,
    splash: 0.6,
    damageTaken: 0.9,
  },
  pegasusKnight: {
    name: "天馬騎士",
    unit: "pegasus-knight",
    faction: "heaven",
    class: "brawler",
    role: "melee",
    blurb: "騎天馬的突擊騎士，出手重、順劈身前敵人",
    maxHp: 130,
    damage: 19,
    cooldown: 0.8,
    range: 0.9,
    splash: 1.0,
  },
  ringThrower: {
    name: "光環投手",
    unit: "ring-thrower",
    faction: "heaven",
    class: "marksman",
    role: "ranged",
    blurb: "擲出光環，遠距離打擊單一目標",
    maxHp: 80,
    damage: 14,
    cooldown: 0.75,
    range: 8.5,
    projectileSpeed: 20,
    splash: 0,
  },
  lightbearer: {
    name: "聖光使者",
    unit: "lightbearer",
    faction: "heaven",
    class: "mystic",
    magic: true,
    role: "support",
    blurb: "不攻擊；聖光脈動給周圍兵種 6% 最大生命的護盾",
    maxHp: 100,
    damage: 0,
    cooldown: 3,
    range: 0,
    splash: 0,
    aura: { radius: 5 },
    ward: 0.06,
  },
  // The king's men, back under the banner once the citadel is free. Last, so that a camp without
  // them drafts exactly as it did before they existed.
  halberdier: {
    name: "長戟兵",
    unit: "halberdier",
    faction: "kingdom",
    class: "guardian",
    role: "melee",
    opensAfter: "citadel",
    blurb: "持長戟的王國衛士，攻擊距離最長，橫掃身前敵人",
    maxHp: 145,
    damage: 17,
    cooldown: 0.95,
    range: 1.3,
    splash: 0.9,
  },
  crossbowman: {
    name: "弩手",
    unit: "crossbowman",
    faction: "kingdom",
    class: "marksman",
    role: "ranged",
    opensAfter: "citadel",
    blurb: "上弦慢、弩箭快而重，射程很遠",
    maxHp: 85,
    damage: 32,
    cooldown: 1.5,
    range: 10,
    projectileSpeed: 28,
    splash: 0,
  },
  // Those of the two lands beyond the capital each fight in a way of their own (content/soldierWays.ts).
  antlerArcher: {
    name: "鹿角弓手",
    unit: "antler-archer",
    faction: "sylvan",
    class: "marksman",
    role: "ranged",
    opensAfter: "forest",
    ringed: true,
    blurb: "一箭射穿整排敵人，把沒倒下的前兩個釘在一起",
    maxHp: 80,
    damage: 24,
    cooldown: 2,
    range: 10,
    projectileSpeed: 24,
    splash: 0,
    pierce: 20,
    heavy: 1.7,
    attackClip: "Volley",
  },
  stagRider: {
    name: "牡鹿騎兵",
    unit: "stag-rider",
    faction: "sylvan",
    class: "brawler",
    role: "melee",
    opensAfter: "forest",
    ringed: true,
    roams: true,
    blurb: "繞著軍隊越跑越快，再一躍踏進敵人最密的地方",
    maxHp: 130,
    damage: 19,
    cooldown: 1,
    range: 0.9,
    splash: 0,
    artClip: "Rear",
  },
  leafSeer: {
    name: "葉語者",
    unit: "leaf-seer",
    faction: "sylvan",
    class: "mystic",
    magic: true,
    role: "support",
    opensAfter: "forest",
    ringed: true,
    blurb: "不攻擊；替傷得最重的兵種掛上 3 片葉子，葉子擋完傷害或時間到，就飛去割敵人",
    maxHp: 90,
    damage: 0,
    cooldown: 4,
    range: 8,
    splash: 0,
    attackClip: "Cast1",
  },
  windHarpist: {
    name: "風琴師",
    unit: "wind-harpist",
    faction: "sylvan",
    class: "caster",
    magic: true,
    role: "ranged",
    opensAfter: "forest",
    ringed: true,
    blurb: "奏出一道長風，傷到一路上的敵人，把他們往兩旁推開",
    maxHp: 85,
    damage: 17,
    cooldown: 2.4,
    range: 7,
    splash: 0,
    attackClip: "Play",
  },
  orcBrute: {
    name: "獸人蠻兵",
    unit: "orc-brute",
    faction: "horde",
    class: "guardian",
    role: "melee",
    opensAfter: "frost",
    ringed: true,
    blurb: "挨打和出手都會累積怒氣，越怒打得越重；怒滿時雙拳砸地，震開周圍敵人",
    maxHp: 230,
    damage: 20,
    cooldown: 1.15,
    range: 0.9,
    splash: 0.9,
    artClip: "Slam",
  },
  boarRider: {
    name: "野豬騎兵",
    unit: "boar-rider",
    faction: "horde",
    class: "brawler",
    role: "melee",
    opensAfter: "frost",
    ringed: true,
    blurb: "每隔幾秒衝過整群敵人再衝回來，把一路上的都撞開",
    maxHp: 140,
    damage: 19,
    cooldown: 0.95,
    range: 0.9,
    splash: 0.9,
    artClip: "Gore",
  },
  dwarfMiner: {
    name: "矮人礦工",
    unit: "dwarf-miner",
    faction: "dwarf",
    class: "guardian",
    role: "melee",
    opensAfter: "frost",
    ringed: true,
    blurb: "鑽進地底，從敵人最密的地方破土而出，把他們掀上天；偶爾挖到寶石",
    maxHp: 185,
    damage: 21,
    cooldown: 1,
    range: 0.7,
    splash: 0.7,
    artClip: "Work1",
  },
  ramRider: {
    name: "山羊騎兵",
    unit: "ram-rider",
    faction: "dwarf",
    class: "brawler",
    role: "melee",
    opensAfter: "frost",
    ringed: true,
    roams: true,
    blurb: "跳向附近血最多的敵人，一頭撞暈，再翻到另一側接著撞",
    maxHp: 140,
    damage: 30,
    cooldown: 1.2,
    range: 0.6,
    splash: 0,
    artClip: "Butt",
  },
} as const satisfies Record<string, SoldierDef>;

export type SoldierId = keyof typeof SOLDIERS;

/**
 * Every n-th attack (or, for support, every n-th pulse) is an empowered one. Melee: a blow on
 * everything within `radius` of the soldier. Ranged: a shot that explodes over `radius`. Drums:
 * a war cry that sends the soldiers in the aura berserk.
 */
export interface Empowered {
  n: number;
  radius?: number;
  damageMul?: number;
  /** Seconds the enemies it hits are held in place. */
  root?: number;
  /** Extra knock-back speed (m/s) on the enemies it hits. */
  shove?: number;
  /** Share of its own max HP the soldier regains. */
  selfHeal?: number;
  /** Seconds the soldiers in the aura go berserk. */
  berserk?: number;
}

/** What a soldier's ground is made of: only looks. */
export type GroundKind = "fire" | "thorn" | "venom" | "holy";

/** Ground that hurts enemies standing on it for a while (burning, thorny). */
export interface GroundZone {
  radius: number;
  /** Damage per second, as a share of the soldier's own damage. */
  dpsMul: number;
  seconds: number;
  /** Enemies on it are slowed too. */
  slow?: boolean;
  /** One zone at most this often per soldier (seconds). */
  every?: number;
  kind: GroundKind;
}

/**
 * What a star changes in how a soldier fights. ★2 adds its traits; ★3 adds its own on top and
 * keeps ★2's. Fields are read by the army.
 */
export interface TraitFx {
  /** Extra knock-back speed (m/s) on every melee hit. */
  shove?: number;
  every?: Empowered;
  /** Enemies a shot passes through after the first. */
  pierce?: number;
  /** More shots per attack, each at another enemy in range. */
  extraShots?: number;
  /** A landed shot bounces on to the nearest other enemy this many times. */
  bounce?: number;
  /** Seconds the enemies it hits stay slowed. */
  slow?: number;
  /** Seconds the enemies it hits are held in place (the common crowd only). */
  root?: number;
  /** Seconds the enemies it hits take more damage from every source. */
  expose?: number;
  /** The lightning's last jump strikes the ground: damage over `radius` around it. */
  chainBlast?: { radius: number; damageMul: number };
  zone?: GroundZone;
  /** A blast scatters this many smaller blasts around it. */
  cluster?: { count: number; radius: number; damageMul: number };
  /** Share of max HP regained per kill. */
  killHeal?: number;
  /** Damage multiplier against elites and bosses. */
  bigDamage?: number;
  /** Damage per second to every enemy touching it, as a share of its own damage. */
  thorns?: number;
  /** Healers: allies healed at once (the most hurt first). */
  healTargets?: number;
  /** Healers: the healed also gain a shield of this share of the heal. */
  healShield?: number;
  /** Drums: soldiers in the aura deal this much more damage. */
  auraDamage?: number;
  /** Runes: each pulse shields the soldiers in the aura for this share of their max HP. */
  pulseShield?: number;
  /** Runes: each pulse hits the enemies in the aura for this much (× star) and slows them. */
  pulseDamage?: number;
  /** Druid: seconds the enemies in the bloom stay slowed. */
  bloomSlow?: number;
  /** Druid: seconds the bloom takes off the respawn of fallen soldiers in range. */
  bloomRespawn?: number;
  /** How far its own way of fighting has come (game/army/ways): 1 with ★2's trait, 2 with ★3's. */
  way?: 1 | 2;
}

export interface StarTrait {
  name: string;
  /** One line for the recruit card and the army panel. */
  text: string;
  fx: TraitFx;
}

/** ★2 and ★3 traits: stars change how a soldier fights, not only its numbers. */
export const STAR_TRAITS: Record<SoldierId, readonly [StarTrait, StarTrait]> = {
  footman: [
    { name: "盾擊", text: "每次攻擊都把敵人撞退", fx: { shove: 5 } },
    {
      name: "旋風斬",
      text: "每第 3 次攻擊改為旋身斬，砍中 2.2 公尺內所有敵人",
      fx: { every: { n: 3, radius: 2.2, damageMul: 1.5 } },
    },
  ],
  archer: [
    { name: "穿透箭", text: "箭矢貫穿，最多再射穿 2 名敵人", fx: { pierce: 2 } },
    { name: "三連射", text: "每次同時射出 3 支箭，各射不同敵人", fx: { extraShots: 2 } },
  ],
  grunt: [
    { name: "嗜血", text: "每擊殺一名敵人回復 6% 最大生命", fx: { killHeal: 0.06 } },
    {
      name: "震地",
      text: "每第 3 擊重砸地面，2 公尺內敵人定身 1.2 秒",
      fx: { every: { n: 3, radius: 2, damageMul: 1.3, root: 1.2 } },
    },
  ],
  axe: [
    { name: "迴旋斧", text: "斧頭落地後再彈向附近另一名敵人", fx: { bounce: 1 } },
    { name: "斷筋", text: "斧頭彈跳 2 次，打中的敵人減速 2 秒", fx: { bounce: 2, slow: 2 } },
  ],
  priest: [
    { name: "雙重治療", text: "一次治療 2 名傷勢最重的隊友", fx: { healTargets: 2 } },
    { name: "聖盾", text: "被治療者另外獲得等同治療量的護盾", fx: { healShield: 1 } },
  ],
  mage: [
    { name: "冰霜法球", text: "爆炸範圍內的敵人減速 2 秒", fx: { slow: 2 } },
    {
      name: "大爆炸",
      text: "每第 3 顆法球化為巨型爆炸（範圍更大、傷害 ×1.5），並定身 1 秒",
      fx: { every: { n: 3, radius: 3, damageMul: 1.5, root: 1 } },
    },
  ],
  shaman: [
    { name: "麻痺", text: "被閃電打中的敵人定身 0.6 秒", fx: { root: 0.6 } },
    {
      name: "落雷",
      text: "閃電最後一跳化為落雷，炸傷 2 公尺內所有敵人",
      fx: { chainBlast: { radius: 2, damageMul: 2 } },
    },
  ],
  drummer: [
    { name: "戰歌", text: "鼓聲範圍內的兵種傷害 +15%", fx: { auraDamage: 1.15 } },
    {
      name: "戰吼",
      text: "每第 3 次鼓聲讓範圍內兵種狂暴 4 秒，攻速再提升",
      fx: { every: { n: 3, berserk: 4 } },
    },
  ],
  shieldbearer: [
    { name: "尖刺盾", text: "貼身的敵人持續受到反傷", fx: { thorns: 1 } },
    {
      name: "盾牆衝擊",
      text: "每第 6 次攻擊猛撞地面，擊退 2.5 公尺內敵人並定身 1 秒",
      fx: { every: { n: 6, radius: 2.5, damageMul: 1, root: 1, shove: 6 } },
    },
  ],
  musketeer: [
    { name: "穿甲彈", text: "子彈貫穿一整排敵人", fx: { pierce: 8 } },
    { name: "重彈", text: "對精英與頭目的傷害 ×2", fx: { bigDamage: 2 } },
  ],
  engineer: [
    {
      name: "燃燒彈",
      text: "爆炸處燃燒 3 秒，灼傷踏入的敵人",
      fx: { zone: { radius: 1.8, dpsMul: 0.4, seconds: 3, kind: "fire" } },
    },
    {
      name: "集束炸藥",
      text: "爆炸後再向四周炸開 3 顆子炸藥",
      fx: { cluster: { count: 3, radius: 1.3, damageMul: 0.5 } },
    },
  ],
  runePriest: [
    { name: "符文護盾", text: "每次符文脈動給範圍內兵種 6% 最大生命的護盾", fx: { pulseShield: 0.06 } },
    { name: "符文爆發", text: "符文脈動同時灼傷並減速範圍內的敵人", fx: { pulseDamage: 14 } },
  ],
  warden: [
    { name: "纏根", text: "打中的敵人被藤蔓定身 0.6 秒", fx: { root: 0.6 } },
    {
      name: "荊棘地",
      text: "攻擊處長出荊棘 2.5 秒，踏入的敵人受傷並減速",
      fx: { zone: { radius: 1.3, dpsMul: 0.6, seconds: 2.5, slow: true, every: 1.5, kind: "thorn" } },
    },
  ],
  ranger: [
    { name: "分裂箭", text: "每次多射 1 支箭給另一名敵人", fx: { extraShots: 1 } },
    { name: "獵人印記", text: "被射中的敵人 3 秒內受到所有傷害 +25%", fx: { expose: 3 } },
  ],
  treant: [
    { name: "根縛", text: "重砸讓範圍內敵人定身 1 秒", fx: { root: 1 } },
    {
      name: "地震波",
      text: "每第 2 次重砸引發震波，擊退 3 公尺內所有敵人並回復自身 8% 生命",
      fx: { every: { n: 2, radius: 3, damageMul: 1, shove: 7, selfHeal: 0.08 } },
    },
  ],
  druid: [
    { name: "纏繞綻放", text: "綻放時範圍內敵人減速 2 秒", fx: { bloomSlow: 2 } },
    { name: "重生之種", text: "綻放讓範圍內倒下的兵種復活時間縮短 3 秒", fx: { bloomRespawn: 3 } },
  ],
  legionary: [
    {
      name: "熔鐵矛",
      text: "攻擊處燒起獄火 2 秒，灼傷踏入的敵人",
      fx: { zone: { radius: 1.4, dpsMul: 0.5, seconds: 2, every: 2, kind: "fire" } },
    },
    {
      name: "獄火之牆",
      text: "每第 4 次攻擊揮出火環，砍中 2.4 公尺內所有敵人並擊退",
      fx: { every: { n: 4, radius: 2.4, damageMul: 1.4, shove: 5 } },
    },
  ],
  imp: [
    {
      name: "火種",
      text: "戳中的地方留下小火堆，灼傷踏入的敵人",
      fx: { zone: { radius: 1.1, dpsMul: 0.5, seconds: 2, every: 1.2, kind: "fire" } },
    },
    {
      name: "爆燃",
      text: "每第 4 擊引爆火焰，炸傷 2 公尺內所有敵人",
      fx: { every: { n: 4, radius: 2, damageMul: 1.6 } },
    },
  ],
  spineHurler: [
    { name: "倒刺", text: "骨刺貫穿 1 名敵人，打中的敵人減速 1.5 秒", fx: { pierce: 1, slow: 1.5 } },
    { name: "彈射骨刺", text: "骨刺命中後再彈向附近的敵人 2 次", fx: { bounce: 2 } },
  ],
  whisperMatron: [
    { name: "汲魂", text: "詛咒同時灼傷並減速範圍內的敵人", fx: { pulseDamage: 12 } },
    {
      name: "恐懼低語",
      text: "每第 3 次低語讓範圍內敵人恐懼，定身 1.2 秒",
      fx: { every: { n: 3, root: 1.2 } },
    },
  ],
  scaleWarrior: [
    { name: "毒鱗", text: "貼身的敵人持續受到反傷", fx: { thorns: 0.5 } },
    {
      name: "盾擊",
      text: "每第 4 次攻擊用盾猛擊，砍中 1.8 公尺內所有敵人並定身 1 秒",
      fx: { every: { n: 4, radius: 1.8, damageMul: 1.2, root: 1 } },
    },
  ],
  runnerRider: [
    { name: "踐踏", text: "打中的敵人被撞退，每擊殺回復 4% 最大生命", fx: { shove: 3, killHeal: 0.04 } },
    {
      name: "奔襲",
      text: "每第 3 擊衝撞，撞傷 2 公尺內所有敵人並擊退",
      fx: { every: { n: 3, radius: 2, damageMul: 1.5, shove: 4 } },
    },
  ],
  dartThrower: [
    { name: "連鏢", text: "每次多擲一支飛鏢，射向另一名敵人", fx: { extraShots: 1 } },
    {
      name: "毒沼",
      text: "飛鏢落點留下毒池 3 秒，毒傷並減速踏入的敵人",
      fx: { zone: { radius: 1.3, dpsMul: 0.5, seconds: 3, slow: true, every: 1.5, kind: "venom" } },
    },
  ],
  chameleonShaman: [
    { name: "蛻皮祝福", text: "每次脈動給範圍內的兵種 10% 最大生命的護盾", fx: { pulseShield: 0.1 } },
    { name: "瘴氣", text: "毒霧同時灼傷並減速範圍內的敵人", fx: { pulseDamage: 10 } },
  ],
  gateWarden: [
    { name: "守門", text: "對精英與首領的傷害 +40%", fx: { bigDamage: 1.4 } },
    {
      name: "審判之矛",
      text: "每第 4 次攻擊橫掃長矛，打中 2.2 公尺內所有敵人並定身 1 秒",
      fx: { every: { n: 4, radius: 2.2, damageMul: 1.4, root: 1 } },
    },
  ],
  pegasusKnight: [
    { name: "俯衝", text: "打中的敵人被撞退，每擊殺回復 4% 最大生命", fx: { shove: 4, killHeal: 0.04 } },
    {
      name: "天馬衝鋒",
      text: "每第 3 擊衝撞，撞傷 2.2 公尺內所有敵人並擊退",
      fx: { every: { n: 3, radius: 2.2, damageMul: 1.5, shove: 5 } },
    },
  ],
  ringThrower: [
    { name: "迴旋光環", text: "光環打中後彈向另外 2 名敵人", fx: { bounce: 2 } },
    {
      name: "聖光地帶",
      text: "光環落點留下聖光 3 秒，灼傷並減速踏入的敵人",
      fx: { zone: { radius: 1.3, dpsMul: 0.5, seconds: 3, slow: true, every: 1.5, kind: "holy" } },
    },
  ],
  lightbearer: [
    { name: "聖光灼燒", text: "每次脈動灼傷並減速範圍內的敵人", fx: { pulseDamage: 12 } },
    { name: "聖域", text: "每次脈動再給範圍內兵種 6% 最大生命的護盾", fx: { pulseShield: 0.06 } },
  ],
  halberdier: [
    { name: "拒馬", text: "打中的敵人被長戟頂退並減速 1.5 秒", fx: { shove: 4, slow: 1.5 } },
    {
      name: "橫掃千軍",
      text: "每第 4 次攻擊橫掃 2.6 公尺內所有敵人，定身 0.8 秒",
      fx: { every: { n: 4, radius: 2.6, damageMul: 1.4, root: 0.8 } },
    },
  ],
  crossbowman: [
    {
      name: "破甲弩箭",
      text: "弩箭貫穿 1 名敵人，被射中的敵人 2 秒內受到所有傷害 +25%",
      fx: { pierce: 1, expose: 2 },
    },
    {
      name: "爆裂弩箭",
      text: "每第 3 箭在命中處炸開 1.8 公尺，傷害 ×1.5",
      fx: { every: { n: 3, radius: 1.8, damageMul: 1.5 } },
    },
  ],
  antlerArcher: [
    { name: "釘骨", text: "被釘住的敵人 2.5 秒內受到所有傷害 +25%", fx: { way: 1 } },
    { name: "鹿角開枝", text: "箭飛到盡頭時岔成 5 支，呈扇形射出去", fx: { way: 2 } },
  ],
  stagRider: [
    { name: "蹄下生荊", text: "落地處長出荊棘 2.5 秒，踏入的敵人受傷並減速", fx: { way: 1 } },
    { name: "白影", text: "落地後一道白影跟著再踏一次，傷害為 60%", fx: { way: 2 } },
  ],
  leafSeer: [
    { name: "並蒂", text: "一次替 2 名兵種掛葉，飛葉傷害 +60%", fx: { way: 1 } },
    { name: "新芽", text: "附近倒下的兵種，復活時間縮短 40%", fx: { way: 2 } },
  ],
  windHarpist: [
    { name: "伴奏", text: "每一曲讓附近的兵種攻速 +20%，持續 1.8 秒", fx: { way: 1 } },
    { name: "回風", text: "每第 3 曲把附近飛來的敵箭吹回去", fx: { way: 2 } },
  ],
  orcBrute: [
    { name: "越戰越怒", text: "怒氣越高出手越快，最多 +50%", fx: { way: 1 } },
    { name: "擲人", text: "砸地時把敵人拋出去，砸傷落地處的其他敵人", fx: { way: 2 } },
  ],
  boarRider: [
    { name: "獠牙", text: "衝撞把敵人挑飛到兩旁，摔暈 0.5 秒", fx: { way: 1 } },
    { name: "焦土", text: "衝過的路燒起來，灼傷踏入的敵人 2.5 秒", fx: { way: 2 } },
  ],
  dwarfMiner: [
    { name: "碎甲鎬", text: "打中的敵人 2 秒內受到所有傷害 +25%", fx: { expose: 2 } },
    { name: "礦脈", text: "每第 5 次破土挖到礦脈，範圍更大，噴出 5 顆寶石", fx: { way: 2 } },
  ],
  ramRider: [
    { name: "擒王", text: "對精英與首領的傷害 +60%", fx: { bigDamage: 1.6 } },
    { name: "破防", text: "被撞的敵人 3 秒內受到所有傷害 +25%", fx: { expose: 3 } },
  ],
};

/**
 * `extra` laid over `base`: a number keeps the larger of the two (a ★2 shieldbearer's own spikes
 * outdo the guardians' bonus), anything else keeps `base`'s when it has one.
 */
export function mergeFx(base: TraitFx, extra: TraitFx): TraitFx {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const own = out[key];
    if (own === undefined) out[key] = value;
    else if (typeof own === "number" && typeof value === "number") out[key] = Math.max(own, value);
  }
  return out as TraitFx;
}

/** The traits a soldier of `type` has at `star` (★3 includes ★2's). */
export function traitsAt(type: SoldierId, star: number): TraitFx {
  const [two, three] = STAR_TRAITS[type];
  if (star >= 3) return { ...two.fx, ...three.fx };
  if (star === 2) return { ...two.fx };
  return {};
}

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
  /** A fallen soldier leaves a banner and rises again by the hero after this many seconds… */
  respawnTime: 12,
  /** …and so many more for every time it has fallen before, but never after more than this. */
  respawnStep: 6,
  maxRespawnTime: 60,
  /** Upgrades and synergies never bring the respawn below this. */
  minRespawnTime: 3,
  /** Share of max HP a soldier comes back with when it respawns. */
  respawnHp: 0.4,
  /** Small, and only after a moment, so reviving takes walking over on purpose (the shield wall's
   * ring sits well outside it). */
  bannerPickupRadius: 0.8,
  bannerArmDelay: 1,
  /** Share of max HP a soldier picked up from its banner (before the respawn) comes back with. */
  reviveHp: 0.5,
  /** Every this many levels (Lv 3, 6, 9 …) the level-up is a recruit draft instead of upgrades. */
  recruitEvery: 3,
  /** Cards in a recruit draft: the usual three, plus one for the Lord Commander's trait. */
  /** Soldiers on a recruit draft (the commander's trait adds one). */
  recruitDraftSize: 3,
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
  /** Its soldiers can only be recruited once this stage has been won (none: from the start). */
  opensAfter?: StageId;
}

/** A class synergy has the same shape as a faction's. */
export type ClassDef = FactionDef;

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
  demon: {
    name: "惡魔軍團",
    opensAfter: "abyss",
    tiers: [
      { count: 2, text: "全隊傷害 +12%" },
      { count: 4, text: "惡魔兵種擊殺時，敵人爆出獄火，炸傷周圍敵人" },
      { count: 6, text: "惡魔契約：英雄生命低於一半時，全隊攻速與傷害 +30%" },
    ],
  },
  lizard: {
    name: "蜥蜴部族",
    opensAfter: "swamp",
    tiers: [
      { count: 2, text: "蜥蜴兵種打中的敵人中毒：3 秒內再受到這一擊 40% 的傷害" },
      { count: 4, text: "全隊兵種的攻擊都會讓敵人中毒" },
      { count: 6, text: "瘟疫：中毒的敵人倒下時，毒傳給 2.5 公尺內的敵人" },
    ],
  },
  heaven: {
    name: "天界",
    opensAfter: "heaven",
    tiers: [
      { count: 2, text: "天界兵種對精英與首領的傷害 +30%" },
      { count: 4, text: "天罰：每 6 秒一道光柱落在英雄附近的敵人身上，重創 2.5 公尺內的敵人" },
      { count: 6, text: "復生：兵種倒下時立刻在英雄身邊重生（每 30 秒一次）" },
    ],
  },
};

/** Synergy numbers, kept next to the tier texts above. */
/** Class synergies: 2 and 4 soldiers of a class. Their effects reach that class's soldiers only. */
export const CLASSES: Record<ClassId, ClassDef> = {
  guardian: {
    name: "鐵衛",
    tiers: [
      { count: 2, text: "鐵衛受到傷害 −15%" },
      { count: 4, text: "近身的敵人持續受到鐵衛的反傷" },
    ],
  },
  marksman: {
    name: "射手",
    tiers: [
      { count: 2, text: "射手攻速 +15%" },
      { count: 4, text: "射手的箭矢與子彈多貫穿 1 名敵人" },
    ],
  },
  caster: {
    name: "術士",
    tiers: [
      { count: 2, text: "術士傷害 +15%" },
      { count: 4, text: "術士打中的敵人減速 1.5 秒" },
    ],
  },
  brawler: {
    name: "狂戰",
    tiers: [
      { count: 2, text: "狂戰每擊殺回復 5% 最大生命" },
      { count: 4, text: "狂戰打中的敵人 2 秒內受到所有傷害 +25%" },
    ],
  },
  mystic: {
    name: "聖職",
    tiers: [
      { count: 2, text: "聖職的治療、光環範圍 +20%" },
      { count: 4, text: "聖職施法與脈動加快 25%" },
    ],
  },
};

export const FACTION_IDS = Object.keys(FACTIONS) as FactionId[];
export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];
/** Every synergy, factions first. */
export const SYNERGY_IDS: readonly SynergyId[] = [...FACTION_IDS, ...CLASS_IDS];

export function isFaction(id: SynergyId): id is FactionId {
  return id in FACTIONS;
}

/** Name and tiers of any synergy. */
export function synergyDef(id: SynergyId): FactionDef {
  return isFaction(id) ? FACTIONS[id] : CLASSES[id];
}

/**
 * The hero's emblem: it counts as one soldier of this faction for synergies (like an emblem in
 * auto-battlers). The Lord Commander is a man of the kingdom; each hero will have its own.
 */
export const HERO_EMBLEM: FactionId = "kingdom";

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
  guardianArmor: 0.85,
  /** Thorns (× the guardian's own damage per second) at four guardians. */
  guardianThorns: 0.6,
  marksmanAttackSpeed: 1.15,
  marksmanPierce: 1,
  casterDamage: 1.15,
  casterSlow: 1.5,
  brawlerKillHeal: 0.05,
  brawlerExpose: 2,
  mysticRange: 1.2,
  mysticHaste: 1.25,
  demonDamage: 1.12,
  /** Hellfire burst where a demon soldier's kill falls: radius, and damage as a share of its hit. */
  demonBurstRadius: 1.8,
  demonBurstDamage: 0.6,
  /** The pact: below this share of the hero's HP, the army attacks faster and hits harder. */
  demonPactBelow: 0.5,
  demonPactSpeed: 1.3,
  demonPactDamage: 1.3,
  /** Venom: an envenoming hit poisons for this share of its damage, spread over `lizardVenomSeconds`. */
  lizardVenomShare: 0.4,
  lizardVenomSeconds: 3,
  /** The plague: a poisoned enemy that falls passes its poison to the enemies within this radius. */
  lizardPlagueRadius: 2.5,
  /** Holy: heavenly soldiers' damage against elites and bosses. */
  heavenBigDamage: 1.3,
  /** Smite: every this many seconds, light falls on an enemy within `heavenSmiteReach` of the hero. */
  heavenSmiteEvery: 6,
  heavenSmiteReach: 9,
  heavenSmiteRadius: 2.5,
  /** The smite hits for this many times the strongest heavenly soldier's damage. */
  heavenSmiteDamage: 4,
  /** Rebirth: a soldier that falls rises at once by the hero, once every this many seconds. */
  heavenRebirthEvery: 30,
} as const;

/** Factions whose soldiers can be recruited from the start. */
export const BASE_FACTIONS: readonly FactionId[] = (Object.keys(FACTIONS) as FactionId[]).filter(
  (id) => !FACTIONS[id].opensAfter,
);
