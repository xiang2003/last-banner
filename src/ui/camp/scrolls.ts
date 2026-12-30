import { EPILOGUES } from "../../content/chronicle";
import { heroDef } from "../../content/heroes";
import { STAGES } from "../../content/stages";
import type { KeptScroll } from "../../meta/ScrollShelf";
import type { PortraitSource } from "../../render/Portraits";
import { RING_SILK, SILKS } from "../../render/scrollPaint";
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
    const { hero, stage, ending, seconds, kills, date, march, arena } = scroll.facts;
    const kept = button(row, "kept-scroll", "", () => open(scroll));
    kept.title = `${heroDef(hero).name}・${clock(seconds)}・擊殺 ${kills.toLocaleString("en-US")}・${date.toLocaleDateString("zh-TW")}`;
    const roll = el(kept, "span", "kept-roll");
    roll.style.setProperty("--silk", (arena ? RING_SILK : SILKS[stage])[0]);
    el(roll, "span", "kept-name", march ? "遠征" : arena ? "鏡中擂台" : STAGES[stage].name);
    el(roll, "span", "kept-seal", EPILOGUES[ending].mark);
    portrait(kept, portraits, { kind: "hero", id: hero });
  }
}
