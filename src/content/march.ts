import { FOREST_PLACES } from "./lands/forest/land";
import { FROST_PLACES } from "./lands/frost/land";
import type { StageId } from "./stages";

/**
 * 遠征: a run fought not on one battlefield but across the land. A map leads from the camp to the seat of
 * one of the masters, stop by stop, and at every fork the player picks the road; what a stop has in store is
 * told beforehand. The clock, the enemies' strength and the length are an ordinary run's ten minutes. The
 * rules are in game/march, the map in ui/MarchMap; the numbers and words are here.
 */
export const MARCH = {
  /** So many battlefields won before the first march sets out. */
  opensAfter: 2,
  /** Stops before the last battle, and how long each is held (s). */
  stops: 8,
  seconds: 70,
  /** On the last field its master comes after so long (s). */
  masterAfter: 40,
  /** What is under way at the end of a stop is waited for, at most so long (s). */
  patience: 20,
  /** From the end of a stop until the map is unrolled (s): what lies about flies to the hero. */
  closing: 1.8,
  /** What every enemy has more of HP, and how much harder it hits, stop by stop; the last battle's at the end. */
  hp: [1, 1.3, 1.5, 1.75, 1.95, 2.2, 2.4, 2.6, 2.8],
  hurt: [1, 1.25, 1.4, 1.55, 1.65, 1.8, 1.9, 2, 2.05],
  /** What its merit is multiplied by (the citadel's is 3), and the 天鐵 for every stop left behind. */
  merit: 2.5,
  iron: 1,
  /** Stops with a camp among them (counted from 0). */
  camps: [3, 6],
  /** The hero starts on a new field at most this far from its middle (m). */
  spread: 60,
  /** What lies unopened on a field goes along, and is laid out this far from the hero (m). */
  beside: 2.6,
} as const;

export type StopKind = "battle" | "elite" | "omen" | "ploy" | "duel" | "rift" | "camp" | "chance" | "boss";

export interface StopDef {
  name: string;
  /** What waits there. */
  text: string;
  /** What there is to be won. */
  gain: string;
  /** How much of a crowd comes, of an ordinary run's. */
  crowd: number;
  /** From which stop on it can lie on the map, and how often it does. */
  from: number;
  weight: number;
}

export const STOPS: Readonly<Record<StopKind, StopDef>> = {
  battle: {
    name: "激戰",
    text: "敵潮多四成，一波接著一波",
    gain: "經驗最多",
    crowd: 1.4,
    from: 0,
    weight: 1.2,
  },
  elite: {
    name: "強敵",
    text: "精英成群把守，殺不完就讓他們走了",
    gain: "每名精英一個寶箱",
    crowd: 0.85,
    from: 1,
    weight: 1,
  },
  omen: {
    name: "異象",
    text: "天色不對，這裡的規矩和別處不同",
    gain: "撐過去，天上落下寶箱",
    crowd: 1,
    from: 1,
    weight: 1,
  },
  ploy: {
    name: "軍師",
    text: "敵方軍師在此設伏，接連用上兩計",
    gain: "識破一計，得一個錦囊",
    crowd: 1,
    from: 1,
    weight: 1,
  },
  duel: {
    name: "叫陣",
    text: "有人在此等你，圈內單挑",
    gain: "打贏可以收他為將",
    crowd: 1,
    from: 2,
    weight: 0.8,
  },
  rift: {
    name: "裂縫",
    text: "天上裂了一道口子，只容你一個人走進去",
    gain: "依星數得寶箱與將星",
    crowd: 1,
    from: 2,
    weight: 0.8,
  },
  camp: {
    name: "紮營",
    text: "沒有敵人，生一堆火",
    gain: "休整、操練、點兵，選一樣",
    crowd: 0,
    from: 3,
    weight: 0,
  },
  chance: {
    name: "奇遇",
    text: "路上有人，或有什麼東西",
    gain: "怎麼做由你，後果也是",
    crowd: 0,
    from: 1,
    weight: 0,
  },
  boss: {
    name: "決戰",
    text: "路到這裡為止",
    gain: "擊敗他，遠征完成",
    crowd: 1,
    from: 8,
    weight: 0,
  },
};

export const STOP_KINDS = Object.keys(STOPS) as StopKind[];

/** What a night in camp is spent on. */
export type RestId = "fire" | "drill" | "muster";

export const REST = {
  /** 圍爐: this much more of max HP for the rest of the march. */
  life: 0.15,
  /** 操練: so many drafts of a skill. */
  drafts: 4,
  /** 點兵: a star for one soldier, and so many recruited. */
  recruits: 2,
} as const;

export const RESTS: Readonly<Record<RestId, { name: string; text: string }>> = {
  fire: {
    name: "圍爐夜話",
    text: `生命回滿，上限 +${Math.round(REST.life * 100)}%；倒下的士兵全數歸隊`,
  },
  drill: { name: "挑燈操練", text: `連選 ${REST.drafts} 次技能` },
  muster: { name: "校場點兵", text: `一名兵種升一星，再招募 ${REST.recruits} 次` },
};

export const REST_IDS = Object.keys(RESTS) as RestId[];

/** What the places on each battlefield are called; a map takes every name once. */
export const PLACES: Readonly<Record<StageId, readonly string[]>> = {
  graveyard: [
    "斷碑坡",
    "枯骨溪",
    "無名塚",
    "寒鴉林",
    "霧橋",
    "白骨關",
    "老墓道",
    "守陵村",
    "殘燭亭",
    "望鄉丘",
  ],
  abyss: [
    "灰燼渡",
    "熔岩裂谷",
    "焦土原",
    "硫磺井",
    "火門關",
    "黑曜階",
    "餘燼村",
    "鎔爐口",
    "赤練坡",
    "煙柱林",
  ],
  swamp: ["爛泥灣", "圖騰林", "毒霧渡", "鱷背洲", "蘆葦蕩", "蛇藤橋", "羽冠寨", "蝕日潭", "腐木坪", "蛙鳴澤"],
  heaven: ["雲階", "光羽台", "斷翼崖", "白石殿", "聖泉", "天秤橋", "鐘樓", "晨星庭", "風廊", "銀霜原"],
  citadel: [
    "鐵橋鎮",
    "斷旗坡",
    "舊城門",
    "叛軍營",
    "磨坊道",
    "石牆街",
    "瘟疫巷",
    "王城外郭",
    "斷頭台",
    "糧倉口",
  ],
  forest: FOREST_PLACES,
  frost: FROST_PLACES,
};
