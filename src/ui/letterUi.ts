import { HEROES } from "../content/heroes";
import { rankName } from "../content/ranks";
import { STAGES } from "../content/stages";
import { TALES, TALES_NAME } from "../content/tales";
import type { RunReport } from "../game/Session";
import { against, LETTER_MERIT, type Letter } from "../meta/letter";
import { letterLink } from "../meta/Letterbox";
import { bannerCanvas } from "../render/bannerCloth";
import { clock, el } from "./dom";
import { taleCount } from "./TaleHud";

export const LETTER_NAME = "戰書";

/** (Two who compare want to know exactly.) */
const exact = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

/** Where it was fought, as one says it. */
export function place({ hero, tale, stage, endless, rank }: Letter): string {
  if (tale) return `${TALES_NAME}・${TALES[hero].name}`;
  return `${STAGES[stage].name}${rank > 0 ? `・${rankName(rank)}` : ""}${endless ? "・無盡" : ""}`;
}

/** What whoever wrote it did there. */
export function deed({ hero, tale, won, score, kills }: Letter): string {
  if (tale) return taleCount(TALES[hero], score);
  return `${won ? "打贏了，用了" : "撐了"} ${clock(score)}，擊倒 ${exact(kills)}`;
}

/** The message a letter is sent in. */
export const letterText = (letter: Letter, base: string): string =>
  `【殘旗：萬軍突圍】戰書：${HEROES[letter.hero].name}，${place(letter)}。我${letter.tale ? "的成績是 " : ""}${deed(letter)}，換你了 → ${letterLink(letter, base)}`;

/** The banner it was fought under; nothing for somebody who has sewn none. */
export function letterCloth(parent: HTMLElement, { banner }: Letter, scale: number): void {
  const cloth = bannerCanvas(banner, scale);
  if (!cloth) return;
  cloth.classList.add("letter-cloth");
  parent.append(cloth);
}

/** How the answer to `letter` went, on the end panel. */
export function letterNews(box: HTMLElement, letter: Letter, report: RunReport): void {
  const better = against(letter, report);
  const line = el(box, "div", better > 0 ? "ui-letter-news won" : "ui-letter-news");
  letterCloth(line, letter, 1);
  const words = better > 0 ? "你勝過了這封戰書" : better === 0 ? "和這封戰書打成平手" : "這封戰書還沒人勝過";
  el(line, "span", "", `${words}　對方：${deed(letter)}`);
  line.title = `第一次勝過得戰功 ${LETTER_MERIT}`;
}
