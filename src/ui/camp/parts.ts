import type { PixelArt } from "../../content/icons";
import { MATERIAL_ICONS } from "../../content/gearIcons";
import type { Cost } from "../../content/gear";
import { MENU_ICONS } from "../../content/menuIcons";
import type { Progress } from "../../meta/Progress";
import { artImage } from "../art";
import { button, el } from "../dom";

/** What the descriptions beside the camp's tiles are put together from. */

/** The picture once more, larger, with the name and a line under it. */
export function heading(
  panel: HTMLElement,
  name: string,
  sub: string,
  picture: (face: HTMLElement) => void,
): HTMLDivElement {
  const head = el(panel, "div", "camp-about");
  picture(el(head, "span", "camp-face"));
  const words = el(head, "div", "camp-about-words");
  el(words, "div", "camp-about-name", name);
  if (sub) el(words, "div", "camp-about-sub", sub);
  return words;
}

/** A lock, and what opens it. */
export function need(panel: HTMLElement, text: string): void {
  const row = el(panel, "div", "pick-need");
  row.append(artImage(MENU_ICONS.lock, "chip-icon", "未解鎖"));
  el(row, "span", "", text);
}

/** Nothing left to do for it. */
export function finished(panel: HTMLElement, text: string): void {
  const row = el(panel, "div", "camp-finished");
  row.append(artImage(MENU_ICONS.tick, "chip-icon"));
  el(row, "span", "", text);
}

/** A part of a price: of what, how much, and how much there is. */
export interface Due {
  art: PixelArt;
  name: string;
  cost: number;
  have: number;
}

/** A price in 戰功 alone. */
export const inMerit = (cost: number, have: number): Due[] => [
  { art: MENU_ICONS.medal, name: "戰功", cost, have },
];

/** A price in whatever the camp pays with. */
export function dues({ merit, iron, core }: Cost, { data }: Progress): Due[] {
  const all = [
    { art: MENU_ICONS.medal, name: "戰功", cost: merit, have: data.merit },
    { art: MATERIAL_ICONS.iron, name: "天鐵", cost: iron, have: data.forge.iron },
    { art: MATERIAL_ICONS.core, name: "塔心", cost: core, have: data.forge.core },
  ];
  return all.filter((due) => due.cost > 0);
}

/** The button that buys it; while something does not reach, it says how much is missing. */
export function price(panel: HTMLElement, verb: string, asked: readonly Due[], buy: () => void): void {
  const b = button(panel, "menu-button primary camp-buy", "", buy);
  el(b, "span", "", verb);
  for (const { art, name, cost } of asked) {
    b.append(artImage(art, "chip-icon", name));
    el(b, "span", "", String(cost));
  }
  const short = asked.filter(({ cost, have }) => cost > have);
  b.disabled = short.length > 0;
  if (b.disabled)
    el(panel, "div", "camp-short", `還差 ${short.map((d) => `${d.cost - d.have} ${d.name}`).join("、")}`);
}

/** How far along something is: a bar with the numbers on it. */
export function gauge(parent: HTMLElement, at: number, goal: number, words = true): void {
  const bar = el(parent, "span", "camp-gauge");
  el(bar, "span", "camp-gauge-fill").style.width = `${(Math.min(at, goal) / goal) * 100}%`;
  if (words) el(bar, "span", "camp-gauge-text", `${number(Math.min(at, goal))} / ${number(goal)}`);
}

const number = (n: number) => n.toLocaleString("en-US");
