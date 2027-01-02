import { heroDef } from "../../content/heroes";
import { RAID_NAME } from "../../content/raid";
import { SAND_NAME } from "../../content/sand";
import { STAGES } from "../../content/stages";
import { TALES } from "../../content/tales";
import { THRONE_NAME } from "../../content/throne";
import type { KeptScroll } from "../../meta/ScrollShelf";
import type { PortraitSource } from "../../render/Portraits";
import { epiloguesOf, silkOf } from "../../render/scrollPaint";
import { portrait } from "../art";
import { button, clock, el } from "../dom";

/** 藏卷: the last runs' scrolls standing in a row, rolled up, in the silk of their battlefield. */
export function scrollRow(
  row: HTMLElement,
  scrolls: readonly KeptScroll[],
  portraits: PortraitSource,
  open: (scroll: KeptScroll) => void,
): void {
  for (const scroll of scrolls) {
    const { hero, stage, ending, seconds, kills, date, march, arena, throne, tale, sand, raid } =
      scroll.facts;
    const kept = button(row, "kept-scroll", "", () => open(scroll));
    kept.title = `${heroDef(hero).name}・${clock(seconds)}・擊殺 ${kills.toLocaleString("en-US")}・${date.toLocaleDateString("zh-TW")}`;
    const roll = el(kept, "span", "kept-roll");
    roll.style.setProperty("--silk", silkOf(scroll.facts)[0]);
    const place = tale ? TALES[hero].name : sand ? SAND_NAME : raid ? RAID_NAME : STAGES[stage].name;
    const name = march ? "遠征" : arena ? "鏡中擂台" : throne ? THRONE_NAME : place;
    el(roll, "span", "kept-name", name);
    el(roll, "span", "kept-seal", epiloguesOf(scroll.facts)[ending].mark);
    portrait(kept, portraits, { kind: "hero", id: hero });
  }
}
