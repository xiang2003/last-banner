import { LEGACY, TORN_FLAG, whoFell, type FallenBanner } from "../content/legacy";
import { bequest, describeHeirloom, type Bequest } from "../game/inheritance";
import type { Session } from "../game/Session";
import { drawPixelArt } from "../render/markers";
import { el } from "./dom";
import { iconImage } from "./LoadoutBar";
import { towerLines } from "./TowerHud";

/** Where 殘旗遺志 is told in words: over its cards, on each of them, on the battlefields, after a defeat. */

let flagUrl = "";

/** The torn flag as a small picture. */
export function tornFlag(parent: HTMLElement, className: string): void {
  flagUrl ||= drawPixelArt(TORN_FLAG).toDataURL();
  const img = el(parent, "img", className);
  img.src = flagUrl;
  img.alt = "殘旗";
}

/** The title over what is inherited, or null over any other draft. */
export function legacyTitle(s: Session): string | null {
  if (s.draft !== "inherit") return null;
  const { banner, picksLeft } = s.legacy;
  if (!banner || banner.generation < LEGACY.twoFrom) return "繼承遺志！選擇一項";
  return picksLeft > 1 ? "薪火相傳！選擇兩項" : "薪火相傳！再選一項";
}

/** The rest of an inheritance's card, under its text: what comes with it, and at the foot whose it was. */
export function legacyCard(card: HTMLElement, d: ReturnType<typeof describeHeirloom>): void {
  if (d.lines) towerLines(card, d.lines);
  const line = el(card, "span", "ui-card-from");
  tornFlag(line, "ui-card-from-flag");
  el(line, "span", "", d.note);
}

function gift(parent: HTMLElement, { what, id, name }: Bequest): void {
  const chip = el(parent, "span", "ui-legacy-gift");
  if (what !== "soldier") chip.append(iconImage(`${what[0]}:${id}`, "ui-legacy-icon", ""));
  el(chip, "span", "", name);
}

/** On a battlefield's card: the banner that still stands there, and what it holds. */
export function bannerWaiting(card: HTMLElement, banner: FallenBanner | undefined): void {
  if (!banner) return;
  const box = el(card, "div", "stage-legacy");
  tornFlag(box, "stage-legacy-flag");
  const words = el(box, "div", "stage-legacy-words");
  el(words, "span", "", `殘旗：${whoFell(banner)}`);
  const holds = bequest(banner).map((b) => b.name);
  el(words, "span", "stage-legacy-holds", `可繼承：${holds.join("、")}`);
}

/** After a defeat: the banner that stays behind, and what the next army can take from it. */
export function bannerLeft(parent: HTMLElement, banner: FallenBanner | null, stage: string): void {
  parent.classList.toggle("legacy", banner !== null);
  if (!banner) return;
  const box = el(parent, "div", "ui-legacy");
  const head = el(box, "div", "ui-legacy-head");
  tornFlag(head, "ui-legacy-flag");
  const line = banner.generation > 1 ? `（薪火第 ${banner.generation} 代）` : "";
  el(head, "span", "", `你的殘旗留在了${stage}……${line}`);
  const picks = banner.generation >= LEGACY.twoFrom ? "兩項" : "一項";
  el(box, "div", "ui-legacy-text", `下次在這裡出征，找到它、升起它，就能繼承其中${picks}：`);
  const gifts = el(box, "div", "ui-legacy-gifts");
  for (const g of bequest(banner)) gift(gifts, g);
}
