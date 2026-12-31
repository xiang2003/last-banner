import { HEROES, type HeroDef, type HeroId } from "./heroes";

/**
 * 流派: another way to play a hero one has won with. It takes the place of the hero's own trait, gives something
 * and takes something away. A run without one is played exactly as before.
 */
export type SchoolId =
  | "guards"
  | "oath"
  | "draw"
  | "feast"
  | "flags"
  | "bones"
  | "stakes"
  | "petals"
  | "mines"
  | "requiem"
  | "vanguard"
  | "penance"
  | "blood"
  | "forge"
  | "resolve"
  | "stitched"
  | "wheel"
  | "shade"
  | "bomb"
  | "anthem";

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
  vanguard: {
    hero: "commander",
    name: "先鋒",
    style: "衝鋒",
    role: "帶頭往前衝，兵種排成楔形開路",
    text: "朝同一個方向跑一陣子，兵種就在前方排成楔形，撞開並重創擋路的敵人，衝鋒時你受到的傷害 −10%；停步或急轉彎就散陣。招募關只有 3 選 1，開局帶 1 名步兵",
    hint: "往同一個方向一直跑，楔形陣就會衝起來",
    def: { recruitChoices: undefined },
  },
  penance: {
    hero: "paladin",
    name: "苦行",
    style: "受難",
    role: "挨的打都還回去，打中越多人回越多血",
    text: "受到的傷害每累積滿生命的 12%，就放出一圈聖光：重擊並震退周圍敵人，每打中一名就回復生命，兵種也跟著回血。除此之外，任何治療對你都沒有用",
    hint: "只有聖光能治你：在敵群裡挨打，回得最多",
    def: { guard: undefined },
  },
  blood: {
    hero: "blademaster",
    name: "血戰",
    style: "搏命",
    role: "血越少刀越快，靠吸血撐住",
    text: "生命最多只到七成。低於七成、四成五、兩成二各進一階：武器與腳步更快，血刃斬得更勤，血刃打中敵人會替你吸血。其他治療減半，不再狂熱",
    hint: "血越少刀越快，血刃會替你吸血",
    def: { frenzy: undefined },
  },
  forge: {
    hero: "thane",
    name: "鍛爐",
    style: "鍛造",
    role: "撿鐵錠、上鐵砧，兵器越打越利",
    text: "倒下的敵人會留下鐵錠，最多背八塊：越背越慢，也越耐打。背著三塊以上走到鐵砧旁就開始敲：每一錘震開敵人、回一點生命，並永久提高武器傷害；敲打時受到的傷害減半。開局傷害 −10%，不再有山岳之軀",
    hint: "撿起鐵錠，走到鐵砧旁敲成兵器",
    def: { steadfast: undefined },
  },
  resolve: {
    hero: "banner",
    name: "眾志",
    style: "同心",
    role: "兵種把力量借給你，化成一把巨劍",
    text: "每 6 秒，身邊的兵種各借你一分力，化成光之巨劍劈向敵人最密的地方：借力的人越多，劍越大越重。每 2 級一次招募關，開局帶 1 名步兵；兵種不再加成，自己的武器傷害 −35%",
    hint: "讓兵種都在身邊，巨劍才會夠大",
    def: {
      banner: { weaponDamageMul: 0.65, soldierDamageMul: 1, radius: 0, attackSpeedMul: 1 },
    },
  },
  stitched: {
    hero: "lich",
    name: "縫屍",
    style: "縫合",
    role: "把倒下的敵人縫成一隻越長越大的怪物",
    text: "身邊倒下的敵人縫成一隻怪物替你作戰，每多七名就更大、更重、更撐得久；敵人會先去圍牠。撐不住就炸開，再從頭縫起。亡者不再各自站起；每 4 級才一次招募關，自己的武器傷害 −40%",
    hint: "敵人倒在你身邊，怪物就會越縫越大",
    def: { raises: undefined },
  },
  wheel: {
    hero: "gambler",
    name: "輪盤",
    style: "手氣",
    role: "輪盤停下時，指針指著哪一格就開哪一格",
    text: "輪盤繞著你轉，每 9 秒停一次。指針會慢慢轉向你走的方向，停下時指著哪一格就開哪一格：飛刀、連發、冰封、烈焰、紅心、金雨、大獎，還有一格鬼牌。不再有蓋牌",
    hint: "輪盤快停的時候，往想要的那一格走",
    def: { gambles: undefined },
  },
  shade: {
    hero: "dancer",
    name: "影舞",
    style: "分身",
    role: "影子走你走過的路，再跳一次你跳過的舞",
    text: "影子走在你 1.4 秒前走過的路上，你的武器每出手一次，影子就在牠那裡斬一圈。回頭穿過影子，兩人一起轉出一圈大斬，接著 2 秒出手更快。不再步步生花",
    hint: "繞回來，穿過自己的影子",
    def: { dances: undefined },
  },
  bomb: {
    hero: "sapper",
    name: "滾雷",
    style: "拖曳",
    role: "拖著越滾越大的炸彈，甩進敵群裡",
    text: "繩子後面拖著一顆炸彈，越滾越大，輾過的敵人受傷並被撞開；滾到最大就點燃引信，2.5 秒後炸開一大片。急轉彎能把它甩出去。不再留下火藥桶",
    hint: "拖著炸彈跑，轉彎把它甩進敵群",
    def: { kegs: undefined },
  },
  anthem: {
    hero: "harpist",
    name: "行軍曲",
    style: "指揮",
    role: "和弦一響，全隊一起出手",
    text: "和弦不再傷人：琴音所到之處，兵種立刻多出一擊。每 2 級一次招募關，開局帶 1 名弓箭手；自己的武器傷害 −50%",
    hint: "讓兵種都聽得見琴音，他們會一起出手",
    def: { rouses: true, recruitEvery: 2, startSoldier: "archer" },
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
  /** It stands there so long (s). */
  lasts: 28,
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

export const VANGUARD = {
  /** Seconds of running one way until the wedge charges, and how soon it falls apart when he stands (s). */
  gathers: 1.3,
  parts: 0.4,
  /** His heading follows the stick so fast (rad/s); so far off it (cosine) he is turning, and the wedge loosens. */
  turns: 7,
  straight: 0.8,
  /** The tip stands so far before him; the rows so far behind each other, the files so far apart (m). */
  tip: 4.4,
  row: 0.95,
  file: 0.95,
  /** To get before him they run so much faster than usual. */
  sprint: 1.6,
  /** Whoever comes this near to one of them (m) is hit, but not again within so long (s). */
  touch: 0.95,
  again: 0.7,
  damage: 0.36,
  perSoldier: 0.05,
  big: 1.8,
  shove: 5,
  perWeaponLevel: 0.04,
  /** What is left of a blow on him behind the charging wedge. */
  guard: 0.9,
} as const;

export const PENANCE = {
  /** The light comes for so much of his full HP in blows, but not sooner after the last than this (s). */
  every: 0.12,
  wait: 0.9,
  radius: 5.4,
  damage: 1.5,
  big: 2.4,
  shove: 6,
  perWeaponLevel: 0.05,
  /** Shares of full HP: for each it hits (a great one counts as several), at most; and for the soldiers in it. */
  heals: 0.011,
  great: 4,
  most: 0.15,
  mends: 0.12,
} as const;

export const BLOOD = {
  /** He never has more than this share of his full HP. */
  cap: 0.7,
  /** Below these shares he is one, two, three steps deep. */
  below: [1, 0.45, 0.22],
  /** By steps: the pause between his weapons' strokes, his feet, and how often the blood blade cuts (s). */
  cooldown: [0.92, 0.8, 0.66],
  speed: [1.03, 1.08, 1.15],
  every: [1.15, 0.8, 0.5],
  /** It cuts whoever is this near (m) within this angle of where most of them are (cosine). */
  reach: 3.1,
  wide: 0.2,
  damage: 0.62,
  big: 2,
  perWeaponLevel: 0.04,
  /** Shares of full HP it gives back for each it cuts, and at most. */
  heals: 0.005,
  most: 0.034,
  /** What is left of any other healing. */
  others: 0.5,
  /** The picture warns of little HP only below this share: he lives there. */
  alarm: 0.15,
} as const;

export const FORGE = {
  /** One ingot for so many who fall this near (m); so many lie there at once, so long (s). */
  every: 6,
  near: 9,
  lies: 6,
  lasts: 30,
  picks: 1.4,
  carries: 8,
  /** Each he carries slows him and shields him by this much. */
  slows: 0.012,
  guards: 0.04,
  /** What is left of a blow while he works, and the share of his full HP every stroke gives back. */
  shelter: 0.5,
  heals: 0.012,
  /** The first anvil comes after so long, the next so long after the last blow on the one before (s). */
  first: 4,
  next: 3,
  /** It stands so far from him (m), is moved when he has left it this far behind, and is worked at from this near. */
  from: 5,
  to: 8,
  left: 22,
  works: 2,
  /** He begins with so many ingots; each is a stroke, so long after the last (s). */
  least: 3,
  stroke: 0.24,
  radius: 4.2,
  damage: 1.4,
  big: 2.2,
  shove: 4,
  perWeaponLevel: 0.04,
  /** What his weapons are worth at first, and the most they gain, half of it by so many strokes. */
  begins: 0.9,
  gains: 0.9,
  half: 36,
} as const;

export const RESOLVE = {
  /** Seconds from sword to sword, and how long the soldiers' light gathers before it falls. */
  every: 6,
  gathers: 0.7,
  /** Soldiers this near lend their strength; so far off it falls at most (m). */
  near: 9,
  reach: 10,
  /** How wide it strikes (m) and how hard: alone, and more for everyone who lends. */
  radius: 1.9,
  wider: 0.14,
  most: 4,
  damage: 0.35,
  each: 0.13,
  big: 2.4,
  shove: 4,
  perWeaponLevel: 0.04,
  /** It stays in the ground so long (s). */
  stays: 0.7,
} as const;

export const STITCHED = {
  /** So many who fall this near (m) make one, and so many more another part of it. */
  first: 9,
  every: 7,
  near: 9,
  parts: 40,
  /** In the tower and in the arena the floor gives one of the fallen so often (s). */
  floor: 0.7,
  /** Its size among its kind: at first, and more with every part. */
  size: 1.45,
  grows: 0.032,
  speed: 3.7,
  /** It looks for somebody this near to it, and follows him when he is farther off than that (m). */
  sight: 7,
  leash: 11,
  /** A blow so often (s), at everybody within this of its fist (m; more with its size). */
  pace: 1.05,
  sweep: 1.5,
  damage: 1.1,
  each: 0.075,
  big: 2.4,
  shove: 3.5,
  perWeaponLevel: 0.03,
  /** How long it holds (s): at first, and longer with every part; everyone who has it by the throat wears it down. */
  holds: 15,
  longer: 1.6,
  wear: 0.3,
  /** Enemies this near turn on it (m), and hold it from this near. */
  lure: 3,
  grip: 1.5,
  burst: { radius: 3, damage: 1.8, shove: 7 },
} as const;

export type WheelField = "blades" | "haste" | "frost" | "fire" | "heart" | "gold" | "jackpot" | "joker";

export const WHEEL = {
  /** Round the wheel, one beside the other. */
  fields: ["blades", "heart", "frost", "joker", "gold", "haste", "fire", "jackpot"] as readonly WheelField[],
  /** Seconds it runs freely, and runs down; how fast it runs (rad/s). */
  runs: 5.4,
  slows: 2.8,
  speed: 2.8,
  /** The needle turns toward the way he walks (rad/s). */
  needle: 2.4,
  big: 2.4,
  perWeaponLevel: 0.04,
  blades: { radius: 6.5, damage: 1.5 },
  haste: { seconds: 5, cooldown: 0.62 },
  frost: { radius: 7, seconds: 2.2, chill: 4, damage: 0.4 },
  fire: { radius: 3.8, seconds: 4.5, tick: 0.5, damage: 0.42 },
  heart: { heals: 0.12, mends: 0.2 },
  gold: { coins: 12, reach: 10, radius: 1.1, damage: 1.3 },
  /** The joker takes this share of his full HP, but never the last of it. */
  joker: 0.07,
} as const;

export const SHADE = {
  /** It is so long behind her (s). */
  lag: 1.4,
  /** Its cut, at most so often (s). */
  wait: 0.2,
  radius: 2.5,
  damage: 0.3,
  big: 1.9,
  perWeaponLevel: 0.04,
  /** They meet when they are this near (m), at least so long after the last time (s). */
  meets: 0.9,
  again: 3.5,
  /** …and only if she has been this far away from it (m). */
  away: 3,
  both: { radius: 4.4, damage: 2, shove: 5 },
  haste: { seconds: 2, cooldown: 0.75 },
} as const;

export const BOMB = {
  /** The rope (m), and how much of its swing the ball keeps in a second. */
  rope: 2.9,
  keeps: 0.12,
  /** It grows from this radius to that one over so many metres of rolling. */
  from: 0.42,
  to: 1.15,
  rolls: 38,
  /** Whoever it rolls over is hit so hard (at its smallest and largest), and not again within so long (s). */
  damage: [0.35, 1.1],
  again: 0.55,
  shove: 5,
  big: 1.8,
  perWeaponLevel: 0.04,
  /** Slower than this it only leans against them (m/s). */
  least: 1,
  /** Grown, it goes off so long after (s); the next one is tied on so long after that. */
  fuse: 2.5,
  next: 1.2,
  blast: { radius: 4.6, damage: 5.6, shove: 8 },
} as const;

export const ANTHEM = {
  /** What the stroke is worth that a chord calls for. */
  stroke: 1,
} as const;
