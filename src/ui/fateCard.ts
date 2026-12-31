import { PRIZE_ICONS } from "../content/arenaIcons";
import { BLESSING_ICONS } from "../content/cardIcons";
import { SCENE_ICONS, WAY_ICONS } from "../content/fateIcons";
import { sceneDef, vowDef, type Boon, type Choice, type End, type SceneId } from "../content/fates";
import { MATERIAL_ICONS } from "../content/gearIcons";
import { HUD_ICONS, type PixelArt } from "../content/icons";
import { MARCH_ICON, SWORDS_ICON } from "../content/marchIcons";
import { MENU_ICONS } from "../content/menuIcons";
import { OMEN_ICONS } from "../content/omenIcons";
import { BAG_ICONS } from "../content/ployIcons";
import type { Offer } from "../game/progression";
import { artImage, chip } from "./art";
import { el } from "./dom";

type Met = Extract<Offer, { kind: "fate" | "onward" }>;

interface Mark {
  art: PixelArt;
  text: string;
  title: string;
  /** It costs something. */
  bad?: boolean;
}

const percent = (share: number): string => `${share < 0 ? "−" : "+"}${Math.round(Math.abs(share) * 100)}%`;
/** 0.85: 15 % less. */
const change = (times: number): string => percent(times - 1);

/** What a choice brings, in a sign and a word. */
export function markOf(boon: Boon): Mark {
  switch (boon.kind) {
    case "skill":
      return { art: PRIZE_ICONS.skill, text: `×${boon.n}`, title: `選 ${boon.n} 次技能` };
    case "recruit":
      return { art: PRIZE_ICONS.recruit, text: `×${boon.n}`, title: `招募 ${boon.n} 次` };
    case "chest":
      return { art: PRIZE_ICONS.chest, text: `×${boon.n}`, title: `寶箱 ${boon.n} 口` };
    case "iron":
      return { art: MATERIAL_ICONS.iron, text: `×${boon.n}`, title: `天鐵 ${boon.n} 塊，帶回營地` };
    case "star":
      return { art: PRIZE_ICONS.star, text: "升星", title: "一名兵種直接升一星" };
    case "heal":
      return { art: HUD_ICONS.heart, text: "補滿", title: "生命補滿" };
    case "raise":
      return { art: BAG_ICONS.rise, text: "歸隊", title: "倒下的士兵全部歸隊" };
    case "blessing":
      return { art: BLESSING_ICONS.starCall, text: "塔之恩賜", title: "三樣塔之恩賜選一樣" };
    case "life":
      return {
        art: HUD_ICONS.heart,
        text: `上限 ${percent(boon.share)}`,
        title: "生命上限，直到遠征結束",
        bad: boon.share < 0,
      };
    case "hurt":
      return {
        art: HUD_ICONS.heart,
        text: percent(-boon.share),
        title: "馬上失去這麼多生命，但不會倒下",
        bad: true,
      };
    case "swap":
      return { art: OMEN_ICONS.twins, text: "生命對調", title: "剩下多少，就變成缺多少" };
    case "foes":
      return foesMark(boon);
    case "vow":
      return { art: MENU_ICONS.unknown, text: vowDef(boon.id).hint, title: "之後才會知道" };
    case "fight":
      return { art: SWORDS_ICON, text: "開打", title: "就在這裡打起來", bad: true };
  }
}

function foesMark({ hp, hurt, crowd, stops }: Extract<Boon, { kind: "foes" }>): Mark {
  const what = [
    ...(hp !== undefined && hp === hurt ? [`敵軍血量、傷害 ${change(hp)}`] : []),
    ...(hp !== undefined && hp !== hurt ? [`敵軍血量 ${change(hp)}`] : []),
    ...(hurt !== undefined && hp !== hurt ? [`敵軍傷害 ${change(hurt)}`] : []),
    ...(crowd !== undefined ? [`敵軍數量 ${change(crowd)}`] : []),
  ];
  const text = `${what.join("、")}・${stops} 站`;
  return { art: HUD_ICONS.skull, text, title: `接下來 ${stops} 站`, bad: (crowd ?? 0) > 1 };
}

const clashes = ({ boons }: End): boolean => boons.some((b) => b.kind === "fight");

/** The picture on the card. */
export function fateArt(offer: Met, scene: SceneId): PixelArt {
  if (offer.kind === "onward") return clashes(offer.end) ? SWORDS_ICON : MARCH_ICON;
  return WAY_ICONS[`${scene}/${offer.choice.id}`] ?? SCENE_ICONS[scene];
}

/** Everything `end` brings, side by side. */
function marks(parent: HTMLElement, { boons }: End): void {
  for (const boon of boons) {
    const { art, text, title, bad } = markOf(boon);
    chip(parent, art, text, title, `fate-mark${bad ? " bad" : ""}${boon.kind === "vow" ? " vow" : ""}`);
  }
}

/** What can be told of a choice before: what it brings, or how often it brings what. */
function prospects(words: HTMLElement, { ends, sealed }: Choice): void {
  if (sealed) return;
  for (const end of ends) {
    const row = el(words, "span", "fate-marks");
    if (ends.length > 1)
      el(row, "span", "fate-odds", `${Math.round(end.share * 100)}%`).title = "會是這樣的機會";
    marks(row, end);
  }
}

/** The words of a card of 奇遇. */
export function fateWords(words: HTMLElement, offer: Met): void {
  if (offer.kind === "onward") {
    marks(el(words, "span", "fate-marks"), offer.end);
    return;
  }
  el(words, "span", "ui-card-text", offer.choice.text);
  prospects(words, offer.choice);
}

/** One way through a scene, for whoever has gone it: what one did, and what can come of it. */
export function wayRow(parent: HTMLElement, scene: SceneId, choice: Choice): HTMLDivElement {
  const row = el(parent, "div", "fate-way");
  row.append(artImage(WAY_ICONS[`${scene}/${choice.id}`], "fate-way-icon"));
  const words = el(row, "span", "fate-way-words");
  el(words, "b", "", choice.name);
  const ends = choice.ends.length > 0 ? choice.ends : [];
  for (const { words: said } of ends) el(words, "span", "", said);
  if (ends.length === 0) el(words, "span", "", sceneDef(scene).text);
  return row;
}
