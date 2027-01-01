import { NO_BOOSTS, type RunBoosts } from "./armory";
import type { SoldierId } from "./army";
import type { EnemyId } from "./enemies";
import type { HeroId } from "./heroes";
import type { StageId } from "./stages";

/** What the way to play is called. */
export const TALES_NAME = "英雄外傳";

/** One hero's story: a short run of its own kind, moved with nothing but the stick. */
export interface TaleDef {
  name: string;
  /** Read before one sets out. */
  before: string;
  /** What to do, in a line. */
  goal: string;
  /** How it ended, for whoever brought it to its end (kept in the codex). */
  after: string;
  /** Where it happened. */
  land: StageId;
  /** How long it goes on at most (s). */
  seconds: number;
  /** What is counted: in the HUD, and on the cards. */
  unit: string;
  /** So much for one medal, two, three. */
  marks: readonly [number, number, number];
  /** Less is better (a time): the marks go down. */
  fewer?: boolean;
  /** The hero's own weapon speaks in it, at this level (0: it rests). */
  armed: number;
  /** Who goes along from the start. */
  troops: readonly (readonly [SoldierId, number])[];
  /** So much of their life they have left (default: all of it). */
  frail?: number;
  /** Who may join on the way. */
  joins?: readonly SoldierId[];
  /** Who comes. */
  cast: readonly EnemyId[];
  /** And who else is to be seen in it. */
  also?: readonly EnemyId[];
  /** The life of a common enemy at its beginning, and how many times that at its end. */
  life: readonly [number, number];
}

export const TALE = {
  /** So long one only reads what it is about (s). */
  overture: 3,
  /** And so long the last picture stands. */
  epilogue: 3.2,
  /** Wounds close by this share of the hero's life a second, and blows hurt so much. */
  mends: 0.012,
  hurt: 0.75,
  /** What the first time with one, two and three medals is worth in merit. */
  merit: [150, 250, 400],
  /** And every time after that. */
  again: 30,
} as const;

/** 斷橋: a river, one bridge over it, and the carts behind it. */
export const BRIDGE = {
  /** The river runs along x, so far to either side of 0 in z; the bridge is so wide. */
  bank: 3.1,
  half: 2.1,
  /** The road the carts take, and how far it goes before they are out of reach. */
  road: 11,
  away: 21,
  carts: 12,
  /** A cart sets out every so often (s), and rolls so fast (m/s). */
  every: 9.5,
  pace: 2.6,
  apart: 2.7,
  /** So many bites a cart bears, and how often one who stands at it bites (s). */
  holds: 5,
  bite: 1.1,
  /** Enemies come from so far on the other side, so many a second at first and at last. */
  from: 17,
  rate: [1.1, 3.4],
  most: 70,
  /** The ropes: where they are made fast, how near one has to be, and how long it takes (s). */
  post: 2.7,
  near: 1.7,
  cut: 1.6,
  falls: 1.1,
} as const;

/** 守夜: five lamps, and nobody but the hero to tend them. */
export const VIGIL = {
  lamps: 5,
  /** How far from the middle one the others stand (m). */
  apart: 9.5,
  /** A lamp burns so long (s), and so much less for every one who throws himself at it. */
  burns: 26,
  bite: 2.4,
  /** So near it is filled again, in so many seconds from empty; and a full one sends its light out. */
  near: 1.9,
  fills: 1.1,
  /** Its light reaches so far when it is full. */
  light: 6.4,
  /** The burst of a lamp that was low: how far, and how many common lives it takes. */
  burst: 5.6,
  might: 1.6,
  low: 0.45,
  rate: [0.9, 3],
  most: 80,
  from: 16,
} as const;

/** 一閃: seven masters, one after another. */
export const DUELS = {
  foes: ["boneRider", "deathKnight", "royalKnight", "avenger", "abyssExecutioner", "archangel", "reflection"],
  /** The field they meet on (m). */
  field: 9.5,
  /** They go round one at this distance, for so long at first and at last (s). */
  far: 6.2,
  circles: [2, 1.1],
  /** The line they announce: how long it stands (s), how wide and how long it is (m). */
  warn: [0.95, 0.56],
  width: 1.9,
  length: 13,
  /** Crossing it takes them so long (s); then they stand open for so long. */
  flash: 0.16,
  open: [1.7, 0.95],
  /** So near one has to come by (m). */
  reach: 1.75,
  /** So many wounds and it is over. */
  wounds: 3,
  /** How many lines each of them draws before he stands open. */
  lines: [1, 1, 2, 2, 3, 2, 4],
  /** And these draw a ring round themselves first (m). */
  ring: 3.4,
  rings: [false, false, false, true, false, true, true],
  rest: 1.3,
} as const;

/** 爐火: coal to the fire, and a blow for every heat. */
export const FORGE = {
  /** The heat at the start; what a piece of coal brings, and what goes a second at first and at last. */
  start: 45,
  coal: 8,
  cools: [1.6, 3.3],
  /** Water on it: what one of them takes. */
  douse: 5,
  /** After a blow so much is left. */
  left: 30,
  /** One in so many leaves coal; so many pieces lie about at most; so many can be carried. */
  drops: 0.62,
  lie: 46,
  carry: 8,
  /** Each piece in the arms slows by so much. */
  heavy: 0.03,
  pick: 1.35,
  /** How near the fire one throws it in, and how often (s). */
  near: 2.7,
  throws: 0.11,
  /** The blow: how far it goes, and how many common lives it takes. */
  blow: 9,
  might: 3,
  pieces: 7,
  /** Every second one makes for the fire. */
  rate: [1.5, 3.3],
  most: 80,
  from: 15,
} as const;

/** 向前: a long way home with a flag, and whoever is still out there. */
export const ROAD = {
  length: 236,
  /** The flag is heavy: so much of one's pace is left. */
  pace: 0.62,
  /** How wide the way is (m to either side). */
  wide: 13,
  /** What comes behind: where it starts, and how fast (m/s) at first and at last. */
  behind: 17,
  storm: [2.35, 3.3],
  burns: 16,
  /** The scattered: so many fires by the way, so many round each, and so near they hear the flag. */
  fires: 8,
  each: 3,
  hears: 2.7,
  /** And so many round each fire who found it first, one more at every one; seen from so far (m). */
  guards: 4,
  seen: 17,
  /** Ambushes; and they run so much faster than elsewhere: nobody gets away from them with a flag. */
  haste: 1.75,
  rate: [1.6, 3.8],
  most: 90,
  from: 15,
} as const;

/** 不眠: nobody at one's side but the dead. */
export const SLEEPLESS = {
  /** Graves on the field, and how long it takes to call one (s within `near` m). */
  graves: 26,
  near: 1.7,
  field: 19,
  /** The gate: where, its life in blows, and how near the dead have to be to strike it. */
  gate: 22,
  life: 900,
  reach: 4.2,
  strikes: 0.5,
  /** So many of the dead walk at most. */
  most: 40,
  speed: 5.4,
  lasts: 46,
  /** How many of the living stand before it, and how many come a second. */
  rate: [1.7, 4],
  crowd: 76,
  from: 15,
} as const;

/** 再一把: twice as much, or nothing. */
export const WAGER = {
  /** A round (s), and how long the two plates lie there. */
  round: 11,
  plates: 9,
  away: 4.2,
  near: 1.5,
  /** What the first round brings; every one after that twice as much. */
  first: 10,
  /** A wound costs so much of what lies on the table. */
  loses: 0.2,
  /** So many more come a second with every round. */
  rate: [1.4, 1.1],
  most: 110,
  from: 13,
  /** After so many rounds the house has nothing left. */
  rounds: 8,
  /** So often he throws the dice that say what comes along (s). */
  lines: [3.4, 1.15],
} as const;

/** 引信: a spark on its way to the gate. */
export const FUSE = {
  /** The spark runs so fast (m/s) while one is as near as this (m), and creeps otherwise. */
  pace: 1.9,
  near: 4.6,
  alone: 0.25,
  /** Its life, what a foot on it takes a second, and what comes back a second. */
  life: 10,
  stamp: 4,
  mends: 0.8,
  foot: 1.1,
  /** Kegs by the way: how far they throw, and how many common lives that takes. */
  kegs: 9,
  blast: 4.4,
  might: 6,
  length: 150,
  rate: [2, 5.4],
  most: 80,
  from: 14,
} as const;

/** 花步: one foot after the other, in time. */
export const PETALS = {
  /** The time from one step to the next at first and at last (s), and how far apart they are (m). */
  beat: [0.92, 0.62],
  apart: [2.5, 3.1],
  steps: 96,
  /** How many are to be seen ahead, and how near one has to stand when its time comes. */
  ahead: 4,
  near: 1.15,
  /** In a row: after so many a ring of blades goes out, so far, and takes so many common lives. */
  ring: 8,
  reach: 6.4,
  might: 4,
  field: 12,
  rate: [0.9, 2.6],
  most: 60,
  from: 14,
} as const;

/** 五弦: five stones that remember a tune. */
export const STRINGS = {
  stones: 5,
  apart: 6.2,
  near: 1.35,
  /** Each tone is shown for so long at first and at last (s), with so much silence after it. */
  tone: [0.62, 0.4],
  gap: 0.12,
  /** The first tune has so many tones. */
  first: 3,
  longest: 12,
  /** One played to its end puts everybody within reach to sleep for so long (s). */
  reach: 13,
  sleep: 5,
  slow: 0.42,
  /** One that comes up to her (m) spoils the tune, and runs off with everybody that near (m). */
  touch: 0.95,
  scares: 3.2,
  rate: [0.45, 1.25],
  most: 46,
  from: 15,
} as const;

export const TALES: Record<HeroId, TaleDef> = {
  commander: {
    name: "斷橋",
    before: "王都陷落的那一夜，十二輛車的百姓等著過河後的那條路。橋還在，追兵也在。",
    goal: "守住橋，別讓他們碰到車；車走完以後，砍斷橋頭兩邊的繩索",
    after: "車隊走遠以後，你才砍斷最後一根繩。那一夜之後，人們開始叫你領主——在你失去所有領地的那一天。",
    land: "citadel",
    seconds: 190,
    unit: "輛車",
    marks: [6, 9, 12],
    armed: 5,
    troops: [
      ["footman", 3],
      ["shieldbearer", 2],
      ["archer", 3],
    ],
    cast: ["peasant", "halberdier", "crossbowman", "royalKnight", "armoredGiant"],
    life: [16, 3.2],
  },
  paladin: {
    name: "守夜",
    before: "修道院只剩下你和五盞燈。老修女說過：只要燈還亮著，牠們就不敢進來。",
    goal: "站到燈旁添油，別讓它熄；快熄的燈重新點滿，光會把牠們燒掉",
    after: "天亮的時候，你還站著，燈也是。後來你走到哪裡，都替人留一盞燈。",
    land: "graveyard",
    seconds: 150,
    unit: "% 光",
    marks: [60, 76, 88],
    armed: 4,
    troops: [],
    cast: ["skeleton", "gravedigger", "mourner", "boneRider", "boneGolem"],
    life: [15, 3],
  },
  blademaster: {
    name: "一閃",
    before: "部族的規矩：要拿走師父的劍，先贏過用劍的七個人。一人一刀，不多也不少。",
    goal: "躲開他們的劍路；收劍的那一刻破綻全開，從身邊掠過就是一刀",
    after: "第七個人長得和你一樣。你收劍，他也收劍。師父說：這把劍，從今天起沒有主人，只有你。",
    land: "heaven",
    seconds: 240,
    unit: "場勝",
    marks: [7, 7, 7],
    armed: 0,
    troops: [],
    cast: ["boneRider", "deathKnight", "royalKnight", "avenger", "abyssExecutioner", "archangel"],
    life: [10, 1],
  },
  thane: {
    name: "爐火",
    before: "群山最後一座爐。火一熄，先王的斧就永遠缺了刃。他們把煤帶來了——帶在自己身上。",
    goal: "撿起煤送進爐子；火旺到頂就是一鎚，七鎚打成一把斧",
    after: "斧刃出爐時還是紅的，你用雪把它淬亮。從此每一道雷，都像落在那塊鐵砧上。",
    land: "abyss",
    seconds: 165,
    unit: "鎚",
    marks: [3, 5, 7],
    armed: 4,
    troops: [],
    cast: ["imp", "legionary", "censerBearer", "nightmareRider", "magmaColossus"],
    life: [15, 3.4],
  },
  banner: {
    name: "向前",
    before: "敗仗。雪崩在後面追，走散的弟兄在路邊的火堆旁發抖。旗還在你手上。",
    goal: "扛著旗往前走，經過火堆把弟兄帶上，趕在雪崩前回到大門",
    after: "門開的時候，沒有人數過有幾個人回來。他們只看見旗，就都站了起來。",
    land: "frost",
    seconds: 210,
    unit: "人",
    marks: [9, 15, 21],
    armed: 4,
    troops: [["footman", 1]],
    frail: 0.3,
    joins: ["footman", "archer", "priest"],
    cast: ["skeleton", "boneArcher", "boneRider", "gravedigger", "boneGolem"],
    life: [18, 4.5],
  },
  lich: {
    name: "不眠",
    before: "他們把你和整支軍隊埋在一起，門從外面鎖上。你醒了。其他人也可以醒。",
    goal: "走近墳頭把他們喚醒，帶著他們去撞開大門；活人的劍傷不了那扇門",
    after: "門倒下的時候，外面在下雪。你回頭數了數：一個也沒少。從那天起，你的人再也沒有少過。",
    land: "graveyard",
    seconds: 180,
    unit: "秒",
    marks: [170, 125, 95],
    fewer: true,
    armed: 3,
    troops: [],
    cast: ["peasant", "halberdier", "crossbowman", "royalKnight"],
    also: ["skeleton", "gravedigger"],
    life: [16, 2.6],
  },
  gambler: {
    name: "再一把",
    before: "莊家是條龍，賭桌是它的背。規矩只有一條：贏了，可以走，也可以再來一把。",
    goal: "撐過一把，桌上的錢就翻倍；受傷會賠掉一些。想收手就站上收手的盤子",
    after: "你把最後一枚金幣留在桌上，說那是它的過路錢。龍笑了很久。它說：你下次還會來的。",
    land: "abyss",
    seconds: 175,
    unit: "金",
    marks: [60, 200, 480],
    armed: 4,
    troops: [],
    cast: ["imp", "legionary", "spineHurler", "nightmareRider", "magmaColossus"],
    life: [12, 4],
  },
  sapper: {
    name: "引信",
    before: "圍城第九十天。你算過，火藥只夠一次，引信只有這一條，而且他們都看見了。",
    goal: "陪著火星走完引信，別讓他們踩熄它；路上的火藥桶會替你開路",
    after: "城門飛起來的時候，你沒有回頭看，你在數秒。分毫不差。",
    land: "citadel",
    seconds: 170,
    unit: "秒",
    marks: [150, 114, 92],
    fewer: true,
    armed: 3,
    troops: [],
    cast: ["peasant", "halberdier", "crossbowman", "royalKnight", "armoredGiant"],
    life: [22, 5],
  },
  dancer: {
    name: "花步",
    before: "老師說，真正的舞台沒有觀眾席。他們圍上來的時候，就當是謝幕提早了。",
    goal: "跟著拍子踩上發光的花；連踩八步不漏，刀花就開一圈",
    after: "最後一步落下，滿地是花。沒有人鼓掌——能鼓掌的都躺著。你還是行了禮。",
    land: "forest",
    seconds: 110,
    unit: "步",
    marks: [50, 68, 86],
    armed: 0,
    troops: [],
    cast: ["reedGatherer", "scaleWarrior", "runnerRider"],
    life: [14, 2.4],
  },
  harpist: {
    name: "五弦",
    before: "林子裡有五塊石頭，各記得一個音。牠們聽過那首歌的，只是睡不著太久了。",
    goal: "記住石頭亮起的順序，照著走一遍；彈對了，牠們就睡了",
    after: "最後一隻把頭枕在你的裙邊。你坐到天亮，一個音也沒有再彈，怕吵醒牠們。",
    land: "swamp",
    seconds: 165,
    unit: "個音",
    marks: [5, 7, 9],
    armed: 0,
    troops: [],
    cast: ["reedGatherer", "scaleWarrior", "runnerRider", "swampBulwark"],
    life: [60, 1],
  },
};

/** What the hero sets out with: nothing of the camp's, only what was there that day. */
export const taleBoosts = (id: HeroId): RunBoosts => ({ ...NO_BOOSTS, soldierHpMul: TALES[id].frail ?? 1 });

/** What the next medal is worth in merit when one has `had` so many. */
export const medalMerit = (had: number): number => TALE.merit[had] ?? 0;

/** How many medals `score` is worth in the story of `id`. */
export function medalsFor(id: HeroId, score: number): number {
  const { marks, fewer } = TALES[id];
  return marks.filter((mark) => (fewer ? score > 0 && score <= mark : score >= mark)).length;
}
