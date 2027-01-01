import { HEROES, type HeroId } from "../content/heroes";
import { MENU_ICONS } from "../content/menuIcons";
import { TALE_ICONS, TALES_ICON } from "../content/taleIcons";
import { medalMerit, TALES, TALES_NAME, type TaleDef } from "../content/tales";
import type { Progress } from "../meta/Progress";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip, portrait } from "./art";
import { el } from "./dom";
import { needed, type Mode } from "./modes";
import { taleCount } from "./TaleHud";

const MEDALS = 3;

/** So many medals of three, as stars. */
export function medalRow(parent: HTMLElement, medals: number, className = "tale-medals"): HTMLElement {
  const row = el(parent, "span", className);
  row.title = `${medals} / ${MEDALS} 枚勳章`;
  for (let k = 0; k < MEDALS; k++) el(row, "span", k < medals ? "ui-rift-star won" : "ui-rift-star", "★");
  return row;
}

/** What each medal asks for; those had already are lit. */
export function medalLadder(parent: HTMLElement, tale: TaleDef, medals: number): void {
  const { marks, fewer } = tale;
  const ladder = el(parent, "div", "tale-ladder");
  marks.forEach((mark, k) => {
    if (k > 0 && mark === marks[k - 1]) return;
    const step = el(ladder, "span", k < medals ? "tale-mark won" : "tale-mark");
    el(step, "span", "ui-rift-star won", "★".repeat(mark === marks.at(-1) ? MEDALS : k + 1));
    el(step, "span", "", `${taleCount(tale, mark)}${fewer ? "內" : ""}`);
  });
}

/** 英雄外傳 on the stage select: the story of whoever was picked on the hero select. */
export function taleMode(
  progress: Progress,
  portraits: PortraitSource,
  menu: { hero(): HeroId; start(): void },
): Mode {
  const best = () => progress.data.tales.best;
  return {
    id: "tale",
    name: TALES_NAME,
    icon: TALES_ICON,
    go: "翻開",
    open: () => progress.taleOpen(menu.hero()),
    wins: () => Object.keys(best()).length,
    land: () => TALES[menu.hero()].land,
    start: () => menu.start(),
    describe: (who, side) => {
      const id = menu.hero();
      const { name, goal, before, after, seconds } = TALES[id];
      const done = best()[id];
      const title = el(who, "div", "tale-title");
      title.append(artImage(TALE_ICONS[id], "tale-sign"));
      el(title, "span", "tale-name", name);
      medalRow(title, done?.medals ?? 0);
      const chips = el(who, "div", "pick-chips");
      chip(chips, MENU_ICONS.moon, `${Math.round(seconds / 30) / 2} 分鐘`, "最長多久");
      const next = done?.medals ?? 0;
      if (next < MEDALS)
        chip(chips, MENU_ICONS.medal, `+${medalMerit(next)}`, "下一枚勳章第一次拿到時的戰功");
      if (done) chip(chips, MENU_ICONS.tick, taleCount(TALES[id], done.score), "最佳紀錄");

      const page = el(side, "div", "tale-page");
      portrait(el(page, "span", "tale-face"), portraits, { kind: "hero", id });
      el(page, "div", "tale-words", done ? after : before);
      if (!progress.taleOpen(id)) {
        needed(side, `用${HEROES[id].name}贏過一局，才有人想聽這段故事`);
        return;
      }
      el(side, "div", "pick-text", `${goal}。`);
      medalLadder(side, TALES[id], next);
    },
  };
}
