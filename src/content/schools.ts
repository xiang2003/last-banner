import { HEROES, type HeroDef, type HeroId } from "./heroes";

/**
 * 流派: another way to play a hero one has won with. It takes the place of the hero's own trait, gives something
 * and takes something away. A run without one is played exactly as before.
 */
export type SchoolId =
  "guards" | "oath" | "draw" | "feast" | "flags" | "bones" | "stakes" | "petals" | "mines" | "requiem";

export interface School {
  hero: HeroId;
  name: string;
  /** How it plays, in two characters and in one line (see `HeroDef`). */
  style: string;
  role: string;
  text: string;
  /** How to get going, said when a run begins. */
  hint: string;
  /** What else is different about the hero; a trait given as `undefined` is gone. */
  def: Partial<HeroDef>;
}

export const SCHOOLS: Readonly<Record<SchoolId, School>> = {
  guards: {
    hero: "commander",
    name: "親衛",
    style: "精兵",
    role: "只帶三名親衛，個個都是精銳",
    text: "最多三名兵種，種類各不相同；再招同一種就直接升一星。每名親衛更耐打，羈絆算兩名，還替你擋下四分之一的傷害。開局帶 1 名步兵",
    hint: "再招同一種兵，他就直接升一星",
    def: { guards: true, recruitChoices: undefined },
  },
  oath: {
    hero: "paladin",
    name: "守誓",
    style: "立陣",
    role: "站定就有聖域，守住腳下這塊地",
    text: "站定半秒，腳下展開聖域，越站越大：敵人變慢並灼燒，你受到的傷害 −25%，你和兵種持續回血；離開後還會留 5 秒。走路慢一成",
    hint: "站著不動，腳下就會展開聖域",
    def: { guard: undefined, speed: 4.25 },
  },
  draw: {
    hero: "blademaster",
    name: "居合",
    style: "拔刀",
    role: "蓄滿刀勢再停步，一刀穿過整群敵人",
    text: "每 2.3 秒蓄一格刀勢（擊殺更快），最多三格。面前有敵人時停步，就衝斬過去，格數越多越遠越重；自己的武器傷害 −35%",
    hint: "刀勢蓄滿了，就面向敵人停步",
    def: { frenzy: undefined, weaponDamageMul: 0.65 },
  },
  feast: {
    hero: "thane",
    name: "酒宴",
    style: "豪飲",
    role: "見到酒桶就乾杯，醉著打比醒著狠",
    text: "附近不時送來一桶麥酒，走過去乾杯：10 秒內兵種攻速 +40%，你受到的傷害 −30%，挨打還會震開身邊敵人；不再有山岳之軀",
    hint: "看到麥酒桶，就走過去乾杯",
    def: { steadfast: undefined },
  },
  flags: {
    hero: "banner",
    name: "旗陣",
    style: "布陣",
    role: "走到哪、旗插到哪，把敵人圈進陣裡",
    text: "每走 5 公尺插下一面旗，最多五面。旗間的光索割傷並拖慢敵人，首尾相連成陣後，陣中敵人受傷更重；旗邊的兵種攻速 +20%。其餘同「戰旗」，但兵種傷害不再加成",
    hint: "繞一圈走回第一面旗，就連成旗陣",
    def: {
      banner: { weaponDamageMul: 0.65, soldierDamageMul: 1, radius: 0, attackSpeedMul: 1.2 },
    },
  },
  bones: {
    hero: "lich",
    name: "骨甲",
    style: "骨甲",
    role: "倒下的敵人化成骨甲，挨一下就炸開一片",
    text: "身邊每倒下 10 名敵人就多一片骨甲，最多五片。披著時受到的傷害 −30%，每挨一下炸開一片；滿了再多一片，就化成骨矛射出。亡者不再站起；每 4 級才一次招募關，自己的武器傷害 −30%",
    hint: "敵人倒在你身邊，骨甲就越來越多",
    def: { raises: undefined, weaponDamageMul: 0.7 },
  },
  stakes: {
    hero: "gambler",
    name: "加注",
    style: "豪賭",
    role: "見好就收，還是再翻一張？",
    text: "升級時桌上只有一張明牌，旁邊蓋著下一張：收下桌上全部，或是再翻一張。翻到鬼牌就全部沒收，而且越翻鬼牌越多",
    hint: "升級時見好就收，或是再翻一張",
    def: { gambles: undefined, stakes: true },
  },
  petals: {
    hero: "dancer",
    name: "飛花",
    style: "護身",
    role: "不停步，花瓣就越繞越多",
    text: "移動時身邊聚起花瓣，繞著你飛斬；滿開時移動 +5%、冷卻 −6%。受傷會散落五瓣，停步太久會凋謝",
    hint: "別停下來，花瓣會越繞越多",
    def: { dances: undefined },
  },
  mines: {
    hero: "sapper",
    name: "佈雷",
    style: "陷阱",
    role: "邊走邊埋，把追兵引進雷區",
    text: "走過的路上埋下地雷，敵人踩到就炸，還會引爆旁邊的地雷，連鎖越長越狠；不再留下火藥桶",
    hint: "繞著圈子走，把追兵引過你埋的地雷",
    def: { kegs: undefined },
  },
  requiem: {
    hero: "harpist",
    name: "安魂曲",
    style: "催眠",
    role: "和弦催人入睡，叫醒他們的那一擊最痛",
    text: "和弦不再傷人，聽見的敵人會睡著：不動也不打人，下一次受到的傷害加倍才驚醒。首領只會變慢。自己的武器傷害只減 35%",
    hint: "和弦會讓敵人睡著，叫醒他的那一擊加倍",
    def: { lulls: true, weaponDamageMul: 0.65 },
  },
};

export const SCHOOL_IDS = Object.keys(SCHOOLS) as SchoolId[];

/** The schools of this hero, in the order they are learnt in. */
export const schoolsOf = (hero: HeroId): SchoolId[] => SCHOOL_IDS.filter((id) => SCHOOLS[id].hero === hero);

/** The hero as this school has them (made once: it is asked for in every step of a run). */
export const SCHOOL_DEFS = Object.fromEntries(
  SCHOOL_IDS.map((id) => {
    const { hero, name, style, role, text, def } = SCHOOLS[id];
    return [id, { ...HEROES[hero], style, role, ...def, trait: { name, text } }];
  }),
) as unknown as Readonly<Record<SchoolId, HeroDef>>;

/** What the great ones take, compared with a common enemy, is given as `big`; every blow is in common enemies' HP. */
export const GUARDS = {
  /** So many, each of another kind, and as many heads each counts toward a bond. */
  most: 3,
  heads: 2,
  hp: 1.25,
  respawn: 0.7,
  /** The nearest within this distance (m) takes this share of a blow meant for the hero. */
  near: 7,
  takes: 0.25,
  /** They stand so much taller. */
  size: 1.18,
} as const;

export const FEAST = {
  /** The first barrel comes after so long, the next ones so long after the one before (s), two at most. */
  first: 5,
  every: 14,
  most: 2,
  /** It is rolled in this far from him (m), and drunk from this near. */
  from: 4,
  to: 6.5,
  drinks: 1.25,
  /** It stands there so long (s), and never nearer to the edge of a floor than this (m). */
  lasts: 28,
  edge: 1.6,
  seconds: 10,
  /** Shares of full HP, for him and for his soldiers. */
  heals: 0.08,
  mends: 0.12,
  haste: 1.4,
  guard: 0.7,
  /** Drunk, he lashes out when he is hurt, so often at most (s). */
  lash: { every: 0.8, radius: 3.4, damage: 0.9, shove: 6 },
  big: 2.2,
  perWeaponLevel: 0.04,
} as const;

export const FLAGS = {
  most: 5,
  /** None is planted nearer to another than this (m): whoever stays in the ring does not undo it. */
  apart: 5,
  /** No cord is longer than this, and the last flag is tied to the first when they are this near (m). */
  cord: 11,
  closes: 8,
  /** The cords cut whoever is this near to them (m), so often (s), and slow them so long. */
  reach: 0.55,
  tick: 0.4,
  damage: 0.05,
  chill: 0.6,
  big: 1.8,
  perWeaponLevel: 0.04,
  /** Soldiers this near to a flag (m), or in the ring, attack faster (see the school's `banner`). */
  rally: 4.5,
} as const;

export const BONES = {
  /** One plate for so many who fall this near (m), but never sooner after the last than this (s). */
  every: 10,
  near: 8,
  wait: 2.4,
  /** In the tower and in the arena one comes by itself after so long (s). */
  floor: 5,
  most: 5,
  more: 7,
  from: 20,
  /** What is left of a blow on him while he wears one; it bursts, and this is what that does to those around him. */
  guard: 0.7,
  burst: { radius: 4.2, damage: 0.75, shove: 5 },
  /** One too many: all but so many fly out as spears, this far and this wide (m). */
  keeps: 2,
  spear: { reach: 10, half: 0.7, damage: 1.3 },
  big: 2.2,
  perWeaponLevel: 0.04,
} as const;

export const STAKES = {
  /** The chance that the next card is the joker, by how many lie open already; there is no turning after the last. */
  joker: [0.3, 0.4, 0.5, 0.6],
  /** After a joker the next deal starts with so many open. */
  consoled: 2,
  /** The cards taken fly at whoever stands near: so many each, how far, and how hard (common enemies' HP). */
  throws: 2,
  reach: 9,
  damage: 1.1,
  big: 2.5,
  /** A card flies so fast (m/s), and hits whoever is this near its middle (m). */
  speed: 20,
  touch: 0.35,
} as const;

export const REQUIEM = {
  /** Asleep so long, at the rim and beside her (s). */
  seconds: [1.3, 2.3],
  /** The blow that wakes one, and the least it must be worth to wake it (share of its full HP). */
  wakes: 2,
  stirs: 0.08,
  /** The great ones are slowed so long (s). */
  slows: 2,
} as const;

export const OATH = {
  /** The ground opens when he has stood so long (s). */
  stands: 0.5,
  /** From this radius it grows to that one, in so many seconds of standing (m, s). */
  from: 2.4,
  to: 6,
  grows: 3.5,
  /** It stays so long without him (s), and so many lie there at once. */
  stays: 5,
  most: 2,
  tick: 0.5,
  burn: 0.2,
  big: 2.2,
  /** What is left of a blow that hits him in it. */
  guard: 0.75,
  /** Shares of full HP a second, for him and for his soldiers. */
  heals: 0.01,
  mends: 0.03,
} as const;

export const DRAW = {
  most: 3,
  /** Seconds for a notch, and what everybody who falls takes off it. */
  every: 2.3,
  kill: 0.08,
  /** By notches: how far (m), and how hard. */
  far: [5, 8, 11],
  damage: [1.1, 2.4, 4.2],
  big: 2.4,
  half: 1.5,
  /** The rush takes so long (s), and nothing hits him until so long after it. */
  seconds: 0.2,
  spares: 0.25,
  /** Having let go of the stick, he still sets out when somebody comes before him within this time (s). */
  waits: 0.35,
  perWeaponLevel: 0.05,
} as const;

export const PETALS = {
  /** Seconds of moving for a petal; how many at most, early and from this level on. */
  every: 0.55,
  most: 12,
  more: 18,
  from: 20,
  /** They circle at this distance (m), and cut whoever is within this of it, so often (s). */
  ring: 2.1,
  reach: 0.75,
  tick: 0.25,
  /** What a full ring of twelve does in a second. */
  damage: 0.42,
  big: 1.8,
  perWeaponLevel: 0.04,
  /** A blow scatters so many, and each cuts whoever it flies through. */
  lost: 5,
  scatter: { radius: 3.6, damage: 0.22 },
  /** Standing longer than this they wither, one every so often (s). */
  rests: 0.6,
  withers: 0.18,
  /** In full bloom. */
  speed: 1.05,
  cooldown: 0.94,
} as const;

export const MINES = {
  /** Seconds of moving for a mine, and how far apart they lie (m). */
  every: 1.5,
  apart: 1.2,
  most: 12,
  more: 18,
  from: 20,
  /** It listens after this time (s), hears whoever is this near (m), and is gone after that long (s). */
  arms: 0.7,
  hears: 0.95,
  lasts: 40,
  radius: 2.1,
  damage: 0.85,
  big: 2.5,
  perWeaponLevel: 0.04,
  /** The next one goes off so much later (s), so much harder, up to so many times. */
  chain: { after: 0.12, mul: 1.12, most: 5 },
} as const;
