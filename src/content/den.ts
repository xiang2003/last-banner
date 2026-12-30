import type { Quality } from "./gear";

/**
 * 賭坊: 戰功 is staked at one of its tables, and what is won is paid in whatever the player has asked for. How
 * the tables are played is in game/den, how they look in render/den, what a save keeps of it in meta/den.
 */
export const PRIZES = ["merit", "iron", "gear"] as const;
/** What a win is paid in: 戰功, the craftsman's materials, or a chest that grows with every win. */
export type Prize = (typeof PRIZES)[number];
export const PRIZE_NAMES: Readonly<Record<Prize, string>> = { merit: "戰功", iron: "材料", gear: "裝備" };

export const TABLES = ["dice", "pachinko", "race", "claw", "pusher"] as const;
export type TableId = (typeof TABLES)[number];
export const TABLE_NAMES: Readonly<Record<TableId, string>> = {
  dice: "骰盅",
  pachinko: "小鋼珠",
  race: "群魔賽跑",
  claw: "夾娃娃機",
  pusher: "推金山",
};
/** What one does at each, in a line. */
export const TABLE_TEXT: Readonly<Record<TableId, string>> = {
  dice: "三顆骰子蓋在盅裡，猜它開出什麼。",
  pachinko: "五十顆鋼珠，瞄準魔王的嘴。三個圖案連成一線，底下的大門就開了。",
  race: "你打過的怪物排成一列起跑。押一個，再決定把骨頭丟給誰。",
  claw: "玻璃櫃裡全是你打過的人。夾得起來就是你的，還能擺上娃娃架。",
  pusher: "兩個食人魔推著一座金山。把硬幣倒上去，推下來的全是你的。",
};

export const DEN = {
  /** It opens once so many battlefields are won. */
  opensAfter: 1,
  /** What putting up the next table costs (戰功); every one of them also raises the stakes. */
  levels: [800, 2500, 3500, 5000],
  stakes: [50, 100, 200, 500, 1000, 2000, 5000],
  /** The highest stake, by how many tables there are. */
  tops: [200, 1000, 5000, 5000, 5000],
  /** No bet can win more than this (戰功): on a long shot that keeps the stake small. */
  most: 50_000,
  /** What one 天鐵 and one 塔心 count for (戰功), and how much of a win goes into whole 塔心 first. */
  iron: 40,
  core: 1000,
  coreShare: 0.5,
  /** What the chest has to hold for a piece of each quality. */
  chest: [600, 1000, 2400, 6000],
  /** The first throw of the day is on the house, up to this stake. */
  treat: 100,
} as const;

export const DEN_TOP = DEN.levels.length + 1;

/** The stakes one may choose on level `level`. */
export const stakesAt = (level: number): readonly number[] =>
  DEN.stakes.filter((s) => s <= DEN.tops[level - 1]);

/** Whether a bet that pays `pays` times its stake can be won with this one. */
export const fits = (stake: number, pays: number): boolean => stake * pays <= DEN.most;

/** How good a piece comes out of a chest that holds so much (null: it is not worth opening yet). */
export function chestQuality(holds: number): Quality | null {
  for (const q of [3, 2, 1, 0] as const) if (holds >= DEN.chest[q]) return q;
  return null;
}

/** What a win of `worth` (in 戰功) comes to in materials; what is left over is less than one 天鐵. */
export function inMaterials(worth: number): { iron: number; core: number; left: number } {
  const core = Math.floor((worth * DEN.coreShare) / DEN.core);
  const rest = worth - core * DEN.core;
  const iron = Math.floor(rest / DEN.iron);
  return { iron, core, left: rest - iron * DEN.iron };
}

/** 骰盅: three dice under a cup, and what can be said about them beforehand. */
export type Dice = readonly [number, number, number];
export type DiceBet = "small" | "big" | "pair" | "run" | "triple";

export interface DiceBetDef {
  name: string;
  /** What it says, in a few words. */
  text: string;
  /** Times the stake a win pays (the stake itself is in it). */
  pays: number;
  wins: (dice: Dice) => boolean;
}

const sum = (d: Dice) => d[0] + d[1] + d[2];
const same = (d: Dice) => new Set(d).size;

export const DICE_BETS: Readonly<Record<DiceBet, DiceBetDef>> = {
  small: { name: "小", text: "4～10 點，豹子除外", pays: 2, wins: (d) => sum(d) <= 10 && same(d) > 1 },
  big: { name: "大", text: "11～17 點，豹子除外", pays: 2, wins: (d) => sum(d) >= 11 && same(d) > 1 },
  pair: { name: "對子", text: "剛好兩顆一樣", pays: 2.3, wins: (d) => same(d) === 2 },
  run: {
    name: "順子",
    text: "三顆連號，像 2、3、4",
    pays: 8.5,
    wins: (d) => same(d) === 3 && Math.max(...d) - Math.min(...d) === 2,
  },
  triple: { name: "豹子", text: "三顆一樣", pays: 34, wins: (d) => same(d) === 1 },
};
export const DICE_BET_IDS = Object.keys(DICE_BETS) as DiceBet[];

/** What he says: at the camp's fire, before a bet, and after one. */
export const DEALER_SAYS = {
  greets: [
    "輸的是戰功，不是命。坐。",
    "三顆骰子，比三個將軍誠實。",
    "我不治病，只治手癢。",
    "戰功堆在帳裡會發霉，拿來轉一轉。",
  ],
  waits: ["押多少？押哪裡？", "手別抖，抖的是我的骰盅。", "看好了再押，押了不能反悔。"],
  wins: ["你贏了。別這樣看我。", "好手氣，拿去吧。", "哼，今晚第幾次了？", "拿好，別說是我給的。"],
  big: ["……我要換一副骰子。", "這種手氣，一年見不到兩次！", "關門！今天提早關門！"],
  loses: [
    "下一把就回來了，大家都這麼說。",
    "收下了。謝謝惠顧。",
    "差一點。永遠都是差一點。",
    "別難過，它去了好地方。",
  ],
} as const;
