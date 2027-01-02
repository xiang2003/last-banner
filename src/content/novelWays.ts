import type { Ending } from "./chronicle";
import type { NovelWay } from "./novel";

type Closing = (hero: string, time: string, kills: string) => string;

/** How a run is told that was fought over none of the battlefields. What is left out is told as of any other. */
export interface WayWords {
  /** 回目, the first half, in every length from four to seven beside the name. */
  firsts: readonly ((hero: string) => string)[];
  /** Who comes, in place of ENTRANCES. */
  enters?: (hero: string) => string;
  closings: Readonly<Record<Ending, Closing>>;
  couplets?: Readonly<Partial<Record<Ending, readonly [string, string]>>>;
  wonder?: string;
}

export const WAY_WORDS: Readonly<Record<NovelWay, WayWords>> = {
  march: {
    firsts: [
      (h) => `${h}扛旗遠征`,
      (h) => `${h}一路向天涯`,
      (h) => `${h}領著人馬遠征`,
      (h) => `${h}一程一程向前行`,
    ],
    closings: {
      won: (h, time, kills) =>
        `算來一路走了${time}，斬敵${kills}人，終於走到輿圖盡頭。${h}把旗插定，回頭看時，來路已沒在煙塵裡。`,
      lost: (h, time, kills) =>
        `走到此處，前後${time}，斬敵${kills}人，${h}終究倒在半路。那面旗斜插道旁，猶自指著前頭。`,
      home: (h, time, kills) => `${h}看看輿圖，道：「今日且歇在此處。」算來走了${time}，斬敵${kills}人。`,
    },
  },
  arena: {
    firsts: [
      (h) => `${h}獨上擂台`,
      (h) => `${h}登台會鏡影`,
      (h) => `${h}大鬧鏡中擂台`,
      (h) => `${h}擂台連戰鏡中人`,
    ],
    closings: {
      won: (h, time, kills) =>
        `${h}連勝到底，足足${time}，打倒${kills}個影子。四面看客齊齊起立，鏡子一面面暗了下去。`,
      lost: (h, time, kills) =>
        `${h}苦戰${time}，打倒${kills}個影子，到底輸了一招，教人抬下台來。看客兀自拍手不絕。`,
      home: (h, time, kills) =>
        `${h}抱一抱拳，道聲：「今日打夠了。」跳下台去。算來${time}，打倒${kills}個影子。`,
    },
    couplets: { won: ["勝盡天下無敵手", "回頭還有鏡中人"] },
  },
  throne: {
    firsts: [
      (h) => `${h}夜闖魔宮`,
      (h) => `${h}仗劍上階前`,
      (h) => `${h}單身夜闖魔宮`,
      (h) => `${h}一怒殺上魔王殿`,
    ],
    closings: {
      won: (h, time) =>
        `${h}連闖數重殿門，眼看寶座只在咫尺，終究氣力不濟，倒在階前。算來前後${time}，座上之人連衣角也不曾亂。`,
      lost: (h, time) =>
        `${h}苦苦撐到東方發白，曙光一照，滿殿妖氛散得乾乾淨淨。算來${time}，寶座還在，座上卻已無人。`,
      home: (h, time) => `${h}殺到階前，抬頭一看，寶座空空，燭火尚溫，也不知魔王幾時走的。算來不過${time}。`,
    },
    couplets: {
      won: ["高座從來看慣死", "階前又葬一英雄"],
      lost: ["一夜高燒終見淚", "東方白處夢成空"],
      home: ["座上客來人已去", "階前燭在淚初乾"],
    },
    wonder: "畢竟下一個敲門的又是誰",
  },
  tale: {
    firsts: [
      (h) => `${h}少年心事`,
      (h) => `${h}燈前憶少年`,
      (h) => `${h}說起許多年前`,
      (h) => `${h}從前的一樁舊事`,
    ],
    enters: (h) => `其時${h}年紀尚輕，手裡還沒有這面旗。`,
    closings: {
      won: (h, time) => `這一樁舊事，前後不過${time}，${h}卻記了半輩子。`,
      lost: (h) => `說到此處，${h}忽然住了口，只把酒一杯一杯地斟。`,
      home: (h) => `${h}擺擺手道：「不說了，不說了。」眾人也不好再問。`,
    },
    couplets: {
      won: ["人間多少少年事", "都付燈前一笑中"],
      lost: ["莫怪英雄言未盡", "從來舊事最傷神"],
    },
    wonder: "畢竟這人後來如何扛起那面旗",
  },
  sand: {
    firsts: [
      (h) => `${h}沙盤點將`,
      (h) => `${h}撥沙作山河`,
      (h) => `${h}一盤沙上用兵`,
      (h) => `${h}沙盤上大排兵馬`,
    ],
    enters: (h) => `${h}捲起衣袖，笑道：「有何不敢！」`,
    closings: {
      won: (_, time) =>
        `十陣破盡，先生把驚堂木一收，拱手道：「小將軍好手段！」算來${time}，滿盤黃沙尚未落定。`,
      lost: (_, time) => `到這一陣上，終究調度不及，滿盤皆輸。先生笑道：「勝敗兵家常事。」算來不過${time}。`,
      home: (h, time) => `${h}看了半晌，把沙一抹，道：「今日不下了。」先生也不強留。算來不過${time}。`,
    },
    couplets: {
      won: ["指上山河翻覆易", "胸中兵馬往來多"],
      lost: ["滿盤散作黃沙去", "留與他年再用兵"],
    },
    wonder: "畢竟先生下回又擺出什麼陣來",
  },
  raid: {
    firsts: [
      (h) => `${h}夜守營火`,
      (h) => `${h}一夜不卸甲`,
      (h) => `${h}營前夜戰群魔`,
      (h) => `${h}單臂護住一營人`,
    ],
    enters: (h) => `守夜的不是別人，正是${h}。眾人睡眼惺忪，抄起兵器，各自奔到崗位上去。`,
    closings: {
      won: (_, time, kills) =>
        `如此殺了${time}，斬敵${kills}人，東方漸漸發白。眾人回頭看時，那堆營火兀自燒得正旺，這才一齊坐倒在地，相顧大笑。`,
      lost: (h, time, kills) =>
        `苦守${time}，斬敵${kills}人，一陣風過，營火晃得幾晃，到底熄了。${h}在黑地裡摸著一塊餘炭，揣進懷中。`,
      home: (h, time, kills) =>
        `${h}看看勢頭不好，取了火種，領著眾人先走一步。算來不過${time}，斬敵${kills}人。營可再立，人在便好。`,
    },
    couplets: {
      won: ["莫道營中無好漢", "一堆火是一家人"],
      lost: ["火熄猶存心上暖", "天明再起舊爐灰"],
    },
    wonder: "畢竟明晚來的又是何人",
  },
};

/** 慣使: what the run was fought with; of it nothing is said where there was nothing of it. */
export function armsLine(hero: string, school: string, weapon: string, soldiers: readonly string[]): string {
  const way = school ? `走的是「${school}」一路，` : "";
  const company = soldiers.length > 0 ? `身邊又有${soldiers.join("、")}，個個爭先` : "單身一個，並無幫手";
  return `這${hero}${way}慣使「${weapon}」，${company}。`;
}
export const tableLine = (soldiers: readonly string[]): string => `盤上擺的是${soldiers.join("、")}。`;
export const levelLine = (level: string): string => `此時修為已到${level}級。`;
export const meritLine = (name: string, share: string): string =>
  `功勞簿上，頭一名乃是「${name}」，獨得${share}。`;
export const ENDLESS_LINE = "此番不設歸期，殺到哪裡，便是哪裡。";
/** A boss who goes by the hero's own name. */
export const falseName = (hero: string): string => `假${hero}`;
