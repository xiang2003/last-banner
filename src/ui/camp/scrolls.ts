import { EPILOGUES, NIGHT_EPILOGUES } from "../../content/chronicle";
import { heroDef } from "../../content/heroes";
import { STAGES } from "../../content/stages";
import { THRONE_NAME } from "../../content/throne";
import type { KeptScroll } from "../../meta/ScrollShelf";
import type { PortraitSource } from "../../render/Portraits";
import { NIGHT_SILK, RING_SILK, SILKS } from "../../render/scrollPaint";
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
    const { hero, stage, ending, seconds, kills, date, march, arena, throne } = scroll.facts;
    const kept = button(row, "kept-scroll", "", () => open(scroll));
    kept.title = `${heroDef(hero).name}・${clock(seconds)}・擊殺 ${kills.toLocaleString("en-US")}・${date.toLocaleDateString("zh-TW")}`;
    const roll = el(kept, "span", "kept-roll");
    roll.style.setProperty("--silk", (throne ? NIGHT_SILK : arena ? RING_SILK : SILKS[stage])[0]);
    const name = march ? "遠征" : arena ? "鏡中擂台" : throne ? THRONE_NAME : STAGES[stage].name;
    el(roll, "span", "kept-name", name);
    el(roll, "span", "kept-seal", (throne ? NIGHT_EPILOGUES : EPILOGUES)[ending].mark);
    portrait(kept, portraits, { kind: "hero", id: hero });
  }
}
