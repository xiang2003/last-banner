import { bannerCanvas } from "../render/bannerCloth";
import { LEGACY, TORN_FLAG, whoFell, type FallenBanner } from "../content/legacy";
import { bequest, type Bequest } from "../game/inheritance";
import type { Session } from "../game/Session";
import { drawPixelArt } from "../render/markers";
import type { PortraitSource } from "../render/Portraits";
import { portrait } from "./art";
import { el } from "./dom";
import { iconImage } from "./LoadoutBar";

/** Where 殘旗遺志 is told in words: over its cards, on each of them, on the battlefields, after a defeat. */

let flagUrl = "";

/** The torn flag as a small picture: the one they carried, if it was sewn in the camp. */
export function tornFlag(parent: HTMLElement, className: string, cloth?: string): void {
  flagUrl ||= drawPixelArt(TORN_FLAG).toDataURL();
  const img = el(parent, "img", className);
  img.src = bannerCanvas(cloth, 1, true)?.toDataURL() ?? flagUrl;
  img.alt = "殘旗";
  if (cloth) img.style.objectFit = "contain";
}

/** The title over what is inherited, or null over any other draft. */
export function legacyTitle(s: Session): string | null {
  if (s.draft !== "inherit") return null;
  const { banner, picksLeft } = s.legacy;
  if (!banner || banner.generation < LEGACY.twoFrom) return "繼承遺志！選擇一項";
  return picksLeft > 1 ? "薪火相傳！選擇兩項" : "薪火相傳！再選一項";
}

/** At the foot of an inheritance's card: whose it was. */
export function legacyFoot(card: HTMLElement, whose = ""): void {
  const line = el(card, "span", "ui-card-from");
  tornFlag(line, "ui-card-from-flag");
  el(line, "span", "", whose);
}

/** One thing a banner holds: its picture and its name. */
function gift(parent: HTMLElement, { what, id, name }: Bequest, portraits: PortraitSource): void {
  const chip = el(parent, "span", "ui-legacy-gift");
  if (what === "soldier") portrait(chip, portraits, { kind: "soldier", id }, "ui-legacy-icon");
  else chip.append(iconImage(`${what[0]}:${id}`, "ui-legacy-icon", ""));
  el(chip, "span", "", name);
}

/** With a battlefield: the banner that still stands there, and what it holds. */
export function bannerWaiting(
  card: HTMLElement,
  banner: FallenBanner | undefined,
  portraits: PortraitSource,
): void {
  if (!banner) return;
  const box = el(card, "div", "stage-legacy");
  tornFlag(box, "stage-legacy-flag", banner.cloth);
  box.title = `${whoFell(banner)}的殘旗還插在這裡：找到它、升起它，就能繼承`;
  for (const g of bequest(banner)) gift(box, g, portraits);
}

/** After a defeat: the banner that stays behind, and what the next army can take from it. */
export function bannerLeft(
  parent: HTMLElement,
  banner: FallenBanner | null,
  stage: string,
  portraits: PortraitSource,
): void {
  parent.classList.toggle("legacy", banner !== null);
  if (!banner) return;
  const box = el(parent, "div", "ui-legacy");
  const head = el(box, "div", "ui-legacy-head");
  tornFlag(head, "ui-legacy-flag", banner.cloth);
  const line = banner.generation > 1 ? `（薪火第 ${banner.generation} 代）` : "";
  el(head, "span", "", `你的殘旗留在了${stage}……${line}`);
  const picks = banner.generation >= LEGACY.twoFrom ? "兩項" : "一項";
  el(box, "div", "ui-legacy-text", `下次在這裡出征，找到它、升起它，就能繼承其中${picks}：`);
  const gifts = el(box, "div", "ui-legacy-gifts");
  for (const g of bequest(banner)) gift(gifts, g, portraits);
}
