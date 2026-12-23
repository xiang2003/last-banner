import { MENU_ICONS } from "../../content/menuIcons";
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

/** The button that buys it; while the merit does not reach, it says how much is missing. */
export function price(panel: HTMLElement, verb: string, cost: number, merit: number, buy: () => void): void {
  const b = button(panel, "menu-button primary camp-buy", "", buy);
  el(b, "span", "", verb);
  b.append(artImage(MENU_ICONS.medal, "chip-icon", "戰功"));
  el(b, "span", "", String(cost));
  b.disabled = cost > merit;
  if (b.disabled) el(panel, "div", "camp-short", `還差 ${cost - merit} 戰功`);
}

/** How far along something is: a bar with the numbers on it. */
export function gauge(parent: HTMLElement, at: number, goal: number, words = true): void {
  const bar = el(parent, "span", "camp-gauge");
  el(bar, "span", "camp-gauge-fill").style.width = `${(Math.min(at, goal) / goal) * 100}%`;
  if (words) el(bar, "span", "camp-gauge-text", `${number(Math.min(at, goal))} / ${number(goal)}`);
}

const number = (n: number) => n.toLocaleString("en-US");
