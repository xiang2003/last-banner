import { boostsFor, type RunBoosts } from "./armory";
import type { EnemyId } from "./enemies";
import { HEROES, HERO_IDS, type HeroDef, type HeroId } from "./heroes";
import type { StageId } from "./stages";
import { HOSTS, type RoleId } from "./throne";
import type { PassiveId } from "./upgrades";

/**
 * 沙盤推演: the war table in the commander's tent. One buys soldiers, sets them on the squares round the hero, and
 * sees how they stand up to the ten great formations of the old storytellers. Every number of it lives here.
 */
export const SAND_NAME = "沙盤推演";

export const SAND = {
  /** So many battlefields won before the table is set up. */
  opensAfter: 1,
  /** The squares: so many across and deep, each so wide (m), and half the table. */
  cols: 7,
  rows: 5,
  cell: 1.35,
  half: 9,
  /** Who is bought and has no square waits here. */
  bench: 7,
  /** How many soldiers may stand on the table at each level of the tent, and what the next level costs. */
  places: [3, 4, 5, 6, 7, 8, 9, 10],
  grows: [4, 6, 8, 10, 12, 14, 16],
  /** The market: so many at a time, what one costs, what one is worth sold, and what another look costs. */
  shop: 5,
  price: 3,
  worth: 2,
  again: 1,
  /** In the purse at first; after the first formation so much, and so much more after each. */
  purse: 10,
  pay: 7,
  more: 1,
  /** …and to try one again: an army that has lost has to look different the next time. */
  comfort: 8,
  /** So many peoples come to the market in a run (the hero's own among them). */
  peoples: 4,
  /** Whoever one has already comes so much more often. */
  known: 2.4,
  /** A formation broken: the hero gets back so much of their life. (To try one again they are whole.) */
  mends: 0.5,
  /** Formations to break, and after which of them a stratagem is to be had. */
  waves: 10,
  drafts: [2, 4, 6, 8],
  choices: 3,
  /** The life of a common enemy in each of them (everybody else's goes by it). */
  life: [46, 24, 60, 50, 18, 110, 36, 145, 205, 60],
  /** The level of the hero's weapons at each level of the tent; from `shaped` on they change their shape as well. */
  arms: [1, 1, 2, 2, 3, 4, 5, 5],
  shaped: 7,
  /** What their blows are worth: it is the army's battle. */
  might: 0.6,
  /** What a touch is worth on the hero, and a blow or a shot: whoever stands still can step aside from nothing. */
  hurt: 0.5,
  blows: 0.4,
  /** …and on the soldiers, and by how much that grows with every formation. */
  harm: 2,
  harder: 0.07,
  /** No single attack takes more of a soldier's life than this: nobody steps aside on the table. */
  most: 0.35,
  /** They go for whoever stands this near, before the hero (m); a shield is seen from so much farther off. */
  sees: 4.2,
  shield: 1.5,
  /** After so many seconds the provisions are gone: then everybody of ours loses this share of their life a second. */
  starves: 75,
  hunger: 0.05,
} as const;

/** 擺上沙盤: how hard the table plays. */
export interface SandGrade {
  name: string;
  text: string;
  /** The enemies' life and blows. */
  hp: number;
  hurt: number;
  /** How often a formation may be fought again. */
  retries: number;
  /** 戰功 for the ten of them, the first time of a day. */
  merit: number;
}

export const SAND_GRADES: readonly SandGrade[] = [
  { name: "副將的沙盤", text: "敵人照常，擋不住時可以重擺三次", hp: 1, hurt: 1, retries: 3, merit: 20 },
  { name: "老將的沙盤", text: "敵人更硬也更痛，可以重擺兩次", hp: 1.45, hurt: 1.2, retries: 2, merit: 35 },
  {
    name: "軍神的沙盤",
    text: "每一陣都是硬仗，只能重擺一次",
    hp: 1.8,
    hurt: 1.4,
    retries: 1,
    merit: 60,
  },
];

/** What a table is set up with. */
export interface SandCard {
  grade: number;
  /** Whose people the formations are made of: the first three, the next three and the last four. */
  lands: readonly [StageId, StageId, StageId];
}

/**
 * Evens the lands out at the table: the life and the blows of its people, and how much more life their master has
 * and what comes of his arts on a hero who cannot step aside.
 */
export const SAND_LANDS: Readonly<
  Record<StageId, { hp: number; hurt: number; master: number; wrath: number }>
> = {
  graveyard: { hp: 1, hurt: 0.97, master: 1.35, wrath: 1 },
  abyss: { hp: 1, hurt: 0.95, master: 1.05, wrath: 1 },
  swamp: { hp: 1, hurt: 1, master: 1.7, wrath: 1.15 },
  heaven: { hp: 1, hurt: 0.81, master: 0.9, wrath: 0.95 },
  citadel: { hp: 1, hurt: 1.02, master: 1.9, wrath: 1.1 },
  forest: { hp: 0.72, hurt: 0.85, master: 1.5, wrath: 1 },
  frost: { hp: 1, hurt: 1.04, master: 1.55, wrath: 1 },
};

/** What a hero is at the table: nobody walks there, so that some traits come to something else. */
export interface Seat {
  /** For the hero's card. */
  text: string;
  /** What is different from the hero on a battlefield. */
  def?: Partial<HeroDef>;
  /** So many more soldiers may stand on the table. */
  places?: number;
  /** No more than so many of the fallen fight on the hero's side at once. */
  risen?: number;
}

export const SEATS: Readonly<Record<HeroId, Seat>> = {
  commander: { text: "沙盤上多站 1 名兵，市集多 1 名兵可選；開局帶 1 名步兵", places: 1 },
  paladin: {
    text: "整張沙盤上的兵受到傷害 −25%；每破一陣，自己回復得更多",
    def: { guard: { radius: 13, damageTakenMul: 0.75, healMul: 1.3 } },
  },
  blademaster: {
    text: "每打倒 12 名敵人狂暴 5 秒：武器冷卻 −40%",
    def: { frenzy: { every: 12, seconds: 5, cooldownMul: 0.6, speedMul: 1 } },
  },
  thane: { text: "生命最高，每次受到的傷害 −2" },
  banner: { text: "兵的傷害 +35%，身邊 5 公尺內的兵攻擊速度 +15%；自己的武器傷害 −25%" },
  lich: {
    text: "每倒下 6 名敵人就有 1 名站起來為你作戰 10 秒，同時最多 4 名；自己的武器傷害 −40%",
    risen: 4,
  },
  gambler: { text: "每一陣前，市集可以免費換一批兵" },
  dancer: { text: "敵人倒下的地方開出花印，開滿 5 朵就有一道劍光沿著花印斬過去" },
  sapper: { text: "身邊每倒下幾名敵人就留下一桶火藥，碰到你的爆炸就會引爆，一桶接一桶" },
  harpist: {
    text: "每把武器是一根弦，全都響過就奏成和弦，離她越近越痛；三根弦能吹散敵箭、讓兵出手更快。自己的武器傷害減半",
  },
};

/** …and altogether. */
export const SEAT_DEFS = Object.fromEntries(
  HERO_IDS.map((id): [HeroId, HeroDef] => [id, { ...HEROES[id], ...SEATS[id].def }]),
) as Record<HeroId, HeroDef>;

/** What one sits down with: whoever the lands `cleared` have sent, and nothing of the camp's. */
export const tableBoosts = (cleared: readonly StageId[]): RunBoosts => boostsFor({}, new Set(), cleared);

/** Everybody who may be set up against one at this table. */
export const foesAt = ({ lands }: SandCard): EnemyId[] => [
  ...new Set(lands.flatMap((land) => [...Object.values(HOSTS[land].roles), HOSTS[land].master])),
];

/** Which of the card's lands formation `wave` (from 1) is made of. */
export const landOf = ({ lands }: SandCard, wave: number): StageId =>
  lands[wave <= 3 ? 0 : wave <= 6 ? 1 : 2];

export type ArrayId =
  "snake" | "dragons" | "three" | "gates" | "tigers" | "twelve" | "dipper" | "locks" | "chain" | "ambush";

/** 十陣: the ten formations, as the storytellers count them. */
export const ARRAYS: readonly { readonly id: ArrayId; readonly name: string; readonly hint: string }[] = [
  { id: "snake", name: "一字長蛇陣", hint: "一條長蛇，從頭開始一個接一個衝過來" },
  { id: "dragons", name: "二龍出水陣", hint: "兩條龍從兩邊夾過來，龍頭是騎兵" },
  { id: "three", name: "天地三才陣", hint: "弓手在天，盾兵在地，人從旁邊繞" },
  { id: "gates", name: "四門兜底陣", hint: "四面都有人，騎兵晚一步抄後路" },
  { id: "tigers", name: "五虎群羊陣", hint: "五隻猛虎混在羊群裡" },
  { id: "twelve", name: "六丁六甲陣", hint: "六名甲士擋在前面，六名術士躲在後面" },
  { id: "dipper", name: "七星北斗陣", hint: "七顆星一顆接一顆動身，紫微星壓陣" },
  { id: "locks", name: "八門金鎖陣", hint: "八扇門一起打開" },
  { id: "chain", name: "九字連環陣", hint: "九隊人繞著圈，一環扣一環" },
  { id: "ambush", name: "十面埋伏陣", hint: "四面八方都是人，他們的首領也來了" },
];

/** Who is in a formation: one of a land's people by their part in it, or its master. */
export type PartId = RoleId | "master";

export type TacticId =
  | "granary"
  | "scouts"
  | "bounty"
  | "tent"
  | "brace"
  | "drill"
  | "horn"
  | "rise"
  | "veterans"
  | "mixed"
  | "escort"
  | "lone"
  | "salve";

export interface Tactic {
  name: string;
  text: string;
  /** The passive it teaches to the full. */
  teaches?: PassiveId;
}

/** What the stratagems do, in numbers. */
export const TACTIC = {
  /** 屯田: so much more gold after every formation. */
  granary: 3,
  /** 斥候: so many looks at the market for nothing, before each formation. */
  scouts: 2,
  /** 首級賞: gold for each elite that falls. */
  bounty: 1,
  /** 中軍大帳: so many more places. */
  tent: 1,
  /** 殘旗不倒: once in every formation whoever falls gets up after so many seconds, with this much of their life. */
  rise: { after: 4, hp: 0.6 },
  /** 老兵: the chance that whoever is bought has two stars already. */
  veterans: 0.3,
  /** 混編營: so many more heads for every class. */
  mixed: 1,
  /** 貼身護衛: on the eight squares round the hero, so much more damage. */
  escort: 1.35,
  /** 孤膽: with nobody of ours on the eight squares round them, so much more damage and life. */
  lone: 1.5,
  /** 金創藥: the hero's life grows by this, and is full again. */
  salve: 0.5,
} as const;

const percent = (mul: number) => `${Math.round((mul - 1) * 100)}%`;

export const TACTICS: Readonly<Record<TacticId, Tactic>> = {
  granary: { name: "屯田", text: `每破一陣，多 ${TACTIC.granary} 枚軍餉` },
  scouts: { name: "斥候", text: `每一陣前 ${TACTIC.scouts} 次換一批兵不用錢` },
  bounty: { name: "首級賞", text: `每打倒一名精英或首領，得 ${TACTIC.bounty} 枚軍餉` },
  tent: { name: "中軍大帳", text: `沙盤上多站 ${TACTIC.tent} 名兵` },
  brace: {
    name: "鋼鐵方陣",
    text: "軍需鎧甲直接滿級並覺醒：兵更耐打，重傷時傷害減半",
    teaches: "armory",
  },
  drill: { name: "協同打擊", text: "操練直接滿級並覺醒：兵打得更痛，每幾下就有一下加倍", teaches: "drill" },
  horn: { name: "衝鋒號", text: "衝鋒號角直接滿級並覺醒：出手更快，還會定時吹號", teaches: "warhorn" },
  rise: { name: "殘旗不倒", text: `每一陣，倒下的兵 ${TACTIC.rise.after} 秒後會再站起來一次` },
  veterans: { name: "老兵歸隊", text: `買來的兵有 ${Math.round(TACTIC.veterans * 100)}% 機率直接是 ★2` },
  mixed: { name: "混編營", text: `每一種職業羈絆都多算 ${TACTIC.mixed} 名` },
  escort: { name: "貼身護衛", text: `站在英雄四周八格的兵，傷害 +${percent(TACTIC.escort)}` },
  lone: { name: "孤膽", text: `四周八格沒有自己人的兵，傷害與生命 +${percent(TACTIC.lone)}` },
  salve: { name: "金創藥", text: `英雄的生命上限 +${Math.round(TACTIC.salve * 100)}%，並且補滿` },
};

export const TACTIC_IDS = Object.keys(TACTICS) as TacticId[];
