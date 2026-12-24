import { ENEMIES } from "../content/enemies";
import { rivalName, type Rival } from "../content/rivals";
import { WEAPONS, type WeaponId } from "../content/upgrades";
import type { RivalNews } from "../meta/rivals";
import type { PortraitSource } from "../render/Portraits";
import { portrait } from "./art";
import { el } from "./dom";
import { iconImage } from "./LoadoutBar";

/** Where 宿敵 is told of outside a run: with the battlefield where he waits, and at the end of a run. */

const weapon = (parent: HTMLElement, id: WeaponId) =>
  parent.append(iconImage(`w:${id}`, "rival-arm", WEAPONS[id].name));

/** With a battlefield: who waits there, and what he took. */
export function rivalWaiting(card: HTMLElement, rival: Rival | undefined, portraits: PortraitSource): void {
  if (!rival) return;
  const box = el(card, "div", "stage-legacy stage-rival");
  box.title = `打倒過你 ${rival.felled} 次。打倒他，就能拿到一件裝備`;
  portrait(box, portraits, { kind: "enemy", id: rival.enemy }, "rival-face");
  el(box, "span", "rival-name", rivalName(rival));
  el(box, "span", "rival-level", `Lv ${rival.level}`);
  for (const id of rival.arms) weapon(box, id);
}

/** At the end of a run: whom the hero beat, and who has made a name for himself, or a greater one. */
export function rivalNews(
  parent: HTMLElement,
  { beaten, next, rose, took }: RivalNews,
  portraits: PortraitSource,
): void {
  const line = (rival: Rival, head: string, text: string, arm: WeaponId | null = null) => {
    const box = el(parent, "div", "ui-rival");
    portrait(box, portraits, { kind: "enemy", id: rival.enemy }, "rival-face");
    const words = el(box, "div", "ui-rival-words");
    el(words, "div", "rival-name", head);
    const small = el(words, "div", "ui-rival-text", text);
    if (arm) weapon(small, arm);
    return box;
  };
  if (beaten) line(beaten, "雪恥！", `打倒了 ${rivalName(beaten)}`).classList.add("beaten");
  if (!next) return;
  if (!rose) {
    line(next, rivalName(next), `這個${ENEMIES[next.enemy].name}因你成名，搶走了`, took);
    return;
  }
  const head = `${rivalName(next)}　Lv ${next.level}`;
  // (Whoever carries all he can has taken nothing this time.)
  line(next, head, took ? "又贏了你一次，再搶走了" : "又贏了你一次，變得更強了", took);
}
