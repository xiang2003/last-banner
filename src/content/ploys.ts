/**
 * 三十六計: the enemy has a strategist without a face, and two or three times a run he plays a stratagem. Each
 * has its tell, after 《孫子・行軍篇》: who sees it and acts on it (識破) gets a sealed bag (錦囊); who falls
 * for it is hurt, but never felled by it.
 */

export const PLOY = {
  /** When in a run (s), give or take `jitter`: clear of the omens, the duel and the rift. */
  at: [80, 262, 441],
  jitter: 6,
  /** Endless: after those, one this often. */
  every: 170,
  everyJitter: 12,
  /** If something else is going on it waits this long (s), then it is called off. */
  patience: 24,
  /** Seconds between the scroll and the stratagem. */
  lead: 2.5,
  /** Not this close to a boss's arrival (s). */
  clear: 6,
  /** Seconds what became of it stays on the screen. */
  toldFor: 3.4,
  /** The most a trap takes, of the hero's health, and what it never takes him below. */
  hurt: 0.22,
  floor: 0.12,
} as const;

export type PloyId = "feint" | "knife" | "cicada" | "gate" | "fort" | "chain";

export interface PloyDef {
  /** Its number among the thirty-six. */
  no: number;
  name: string;
  /** What everybody sees. */
  text: string;
  /** The line from 行軍篇 (or a saying) that gives it away. */
  tell: string;
  /** Seen through; fallen for; left alone until it was over. */
  seen: string;
  fallen: string;
  ignored: string;
  /** How long it is played at most (s). */
  seconds: number;
}

export const PLOYS: Readonly<Record<PloyId, PloyDef>> = {
  feint: {
    no: 6,
    name: "聲東擊西",
    text: "一側戰鼓喧天、旌旗蔽日",
    tell: "鳥起者，伏也",
    seen: "鼓聲是假的，騎兵撲了個空",
    fallen: "真正的騎兵從背後殺到",
    ignored: "",
    seconds: 15,
  },
  knife: {
    no: 10,
    name: "笑裡藏刀",
    text: "地上多了三只寶箱",
    tell: "會喘氣的，不是箱子",
    seen: "剩下兩只露出牙齒，逃走了",
    fallen: "寶箱咬了你一口",
    ignored: "寶箱長出腳，自己走了",
    seconds: 20,
  },
  cicada: {
    no: 21,
    name: "金蟬脫殼",
    text: "一名精英化成六個，刀劍穿身而過",
    tell: "有身者，必有影",
    seen: "你揪住了本尊，空殼一起碎了",
    fallen: "你抓住的是一具空殼",
    ignored: "六個一哄而散",
    seconds: 18,
  },
  gate: {
    no: 22,
    name: "關門捉賊",
    text: "盾陣從四面合攏",
    tell: "旌旗動者，亂也",
    seen: "你從最亂的地方衝了出去",
    fallen: "門關上了，長槍一齊刺來",
    ignored: "",
    seconds: 16,
  },
  fort: {
    no: 32,
    name: "空城計",
    text: "城門大開，城樓上有人彈琴",
    tell: "鳥集者，虛也；鳥起者，伏也",
    seen: "",
    fallen: "",
    ignored: "",
    seconds: 14,
  },
  chain: {
    no: 35,
    name: "連環計",
    text: "一排重甲用鐵鍊相連，打不動",
    tell: "見火而不避者，其鎖也",
    seen: "火把落地，整排燒了起來",
    fallen: "鐵鍊撞開了你的陣腳",
    ignored: "鐵鍊鬆開，各走各的",
    seconds: 22,
  },
};

export const PLOY_IDS = Object.keys(PLOYS) as PloyId[];

/** 空城計 has two truths, each with its own two endings. */
export const FORT_TOLD = {
  empty: { seen: "城裡一個人也沒有，寶箱是你的", fallen: "他收起琴笑了：「你不敢進來」" },
  ambush: { seen: "伏兵等不到人，自己走了出來", fallen: "城門後面全是長槍" },
} as const;

/** 聲東擊西. */
export const FEINT = {
  /** The straw men: how many, on a front so wide (m), so far off; they fall at a touch. */
  straw: 26,
  front: 11,
  from: 7.6,
  /** The birds rise on the other side at this second, so far off (m)… */
  birds: 3.2,
  birdsAt: 5.6,
  /** …and there the riders come in so many lanes (m apart, m wide), the first at `ride`. */
  ride: 6.2,
  lanes: 5,
  apart: 2.1,
  wide: 1.7,
  length: 26,
  warn: 1,
  waves: 3,
  every: 2.1,
} as const;

/** 笑裡藏刀. */
/** `breath`: seconds a breath takes. */
export const KNIFE = { chests: 3, away: 4.6, reach: 1.1, breath: 1.1 } as const;

/** 金蟬脫殼. */
export const CICADA = {
  shells: 5,
  /** They stand so far off (m; a phone held upright shows 4.5 to each side) and circle so fast (rad/s). */
  ring: 4.9,
  spin: 0.3,
  /** The ring closes round the hero and goes with him this long (s). */
  forms: 2,
  /** When they change places (s), and how long that takes: then they are smoke, and nobody is caught. */
  changes: [5, 9, 13],
  change: 0.9,
  /** HP in common enemies. */
  hp: 26,
  /** The true one's shadow is this many shadows dark. */
  shadows: 3,
  /** So near is caught (m); who is caught is slow and open to every blow for so long (s). */
  touch: 1.35,
  caught: 8,
  /** A shell bursts, so wide (m). */
  burst: 2.6,
} as const;

/** 關門捉賊. */
export const GATE = {
  /** The ring closes from here to here (m) in so many seconds. */
  from: 10.5,
  to: 3.6,
  closes: 12,
  men: 34,
  hp: 9,
  /** What gets through their shields; and in the disordered part, which is so wide (rad) and sways so far (m). */
  tough: 0.12,
  weak: 2.4,
  gap: 1.05,
  sway: 0.4,
} as const;

/** 空城計. */
export const FORT = { away: 4.5, clear: 8, door: 1.3, waits: 11, spears: 10, thrust: 4.2 } as const;

/** 連環計. */
export const CHAIN = {
  men: 15,
  apart: 1.15,
  from: 9,
  hp: 16,
  tough: 0.1,
  /** The torch bearer's own HP, and the fire once he is down: common enemies' HP a second. */
  bearer: 6,
  burns: 16,
  speed: 1.1,
} as const;

export type BagId = "flee" | "king" | "rise" | "douse";

export interface BagDef {
  no: number;
  name: string;
  /** What opens it, and what it does. */
  when: string;
  text: string;
}

/**
 * 錦囊: sealed, like the three Zhao Yun carried. Nobody knows what is inside; the first need that arises
 * opens one. Every kind comes once a run.
 */
export const BAG = {
  most: 3,
  /** Seconds between two that open, and how long what it was stays on the screen. */
  apart: 1.2,
  toldFor: 3,
} as const;

export const BAGS: Readonly<Record<BagId, BagDef>> = {
  flee: {
    no: 36,
    name: "走為上計",
    when: "生命低於 25%",
    text: "躍到最空曠的地方，回復 20% 生命，2.5 秒不會受傷",
  },
  king: {
    no: 18,
    name: "擒賊擒王",
    when: "首領來到身邊",
    text: "首領遲緩並露出破綻，12 秒內受到的傷害 +25%",
  },
  rise: { no: 14, name: "借屍還魂", when: "兩名士兵倒下", text: "倒下的士兵立刻站起來，六成生命" },
  douse: { no: 19, name: "釜底抽薪", when: "被重重包圍", text: "8 公尺內的敵人定身 2 秒，小兵大量倒下" },
};

export const BAG_IDS = Object.keys(BAGS) as BagId[];

export const BAG_RULES = {
  flee: { below: 0.25, leap: 9, heal: 0.2, safe: 2.5 },
  king: { near: 9, seconds: 12 },
  rise: { fallen: 2, hp: 0.6 },
  douse: { near: 5, many: 34, reach: 8, root: 2, blow: 6 },
} as const;
