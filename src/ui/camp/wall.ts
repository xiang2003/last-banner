import { TALES_ICON } from "../../content/taleIcons";
import { TALES_NAME } from "../../content/tales";
import { ARENA_ICON } from "../../content/arenaIcons";
import { ENEMIES } from "../../content/enemies";
import { heroDef, type HeroId } from "../../content/heroes";
import { HUD_ICONS, type PixelArt } from "../../content/icons";
import { BANNER_CLOTH } from "../../content/legacy";
import { PASSIVE_ICONS } from "../../content/loadoutIcons";
import { MARCH_ICON } from "../../content/marchIcons";
import { MENU_ICONS, recoloured } from "../../content/menuIcons";
import { rankName } from "../../content/ranks";
import { RAID_NAME } from "../../content/raid";
import { RAID_ICON } from "../../content/raidIcons";
import { SAND_NAME } from "../../content/sand";
import { SAND_ICON } from "../../content/sandIcons";
import { BOOK_ICON } from "../../content/novelIcons";
import { REPLAY_ICONS } from "../../content/replayIcons";
import { stageDef } from "../../content/stages";
import { THRONE_ICON } from "../../content/throneIcons";
import { LEAVES, LIES, STANDS } from "../../content/wallArt";
import { epic, tally, type Fate, type History, type Line, type Way } from "../../meta/history";
import type { KeptTape } from "../../meta/TapeShelf";
import type { PortraitSource } from "../../render/Portraits";
import { shortNumber } from "../../util/format";
import { artImage, chip, portrait } from "../art";
import { button, clock, el } from "../dom";

/** Sitting on the throne one has no colours but black. */
const NIGHT = 0x4a3a62;
/** What the lines tell together is worth a picture from so many on. */
const TELLING = 3;
/** So many of those who struck the hero down are shown. */
const WORST = 6;

const FIGURES: Readonly<Record<Fate, PixelArt>> = { won: STANDS, lost: LIES, home: LEAVES };
const SEALS: Readonly<Record<Fate, string>> = { won: "勝", lost: "敗", home: "歸" };
const WAYS: Readonly<Record<Way, { name: string; art: PixelArt }>> = {
  field: { name: "戰場", art: MENU_ICONS.flag },
  endless: { name: "無盡", art: MENU_ICONS.infinity },
  daily: { name: "每日挑戰", art: MENU_ICONS.calendar },
  march: { name: "遠征", art: MARCH_ICON },
  arena: { name: "鏡中擂台", art: ARENA_ICON },
  throne: { name: "換你當魔王", art: THRONE_ICON },
  tale: { name: TALES_NAME, art: TALES_ICON },
  sand: { name: SAND_NAME, art: SAND_ICON },
  raid: { name: RAID_NAME, art: RAID_ICON },
};
/** Where these are fought is no battlefield. */
const APART: ReadonlySet<Way> = new Set(["march", "arena", "tale", "sand", "raid"]);

const clothOf = ({ way, hero }: Line) => (way === "throne" ? NIGHT : BANNER_CLOTH[hero]);

/** `color`, darker. */
const shade = (color: number) =>
  [16, 8, 0].reduce((sum, bits) => sum | (Math.floor(((color >> bits) & 255) * 0.62) << bits), 0);

const painted = new Map<string, PixelArt>();
function figureOf(line: Line): PixelArt {
  const cloth = clothOf(line);
  const key = `${line.fate}/${cloth}`;
  const art = painted.get(key) ?? recoloured(FIGURES[line.fate], { b: cloth, d: shade(cloth) });
  painted.set(key, art);
  return art;
}

const placeOf = ({ way, stage }: Line) => (APART.has(way) ? WAYS[way].name : stageDef(stage).name);

function dayOf(at: number): string {
  const date = new Date(at);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

/**
 * 戰史牆: a painted figure for every run, in its hero's colours, standing if it was won and lying if it was
 * lost. One of them is told of below; under that, who went out and before whom they fell. The last ones can be
 * watched again.
 */
export function wall(
  body: HTMLElement,
  { lines, early }: History,
  portraits: PortraitSource,
  show: {
    tapes: () => Promise<KeptTape[]>;
    watch: (tape: KeptTape) => void;
    /** 殘旗演義: the runs that stand in the book (by their `at`), and to open it there. */
    chapters: () => Promise<number[]>;
    read: (at: number) => void;
  },
): void {
  if (lines.length === 0) return;
  const box = el(body, "div", "hall");
  el(box, "div", "hall-epic", epic(lines));
  const frieze = el(box, "div", "hall-frieze");
  if (early > 0)
    el(frieze, "span", "hall-faded", `更早的 ${early} 場`).title = "那時候還沒有這面牆，或是顏色已經掉光了";
  const told = el(box, "div", "hall-told");
  let day = "";
  const runs = lines.map((line, k) => {
    const date = dayOf(line.at);
    if (date !== day) el(frieze, "span", "hall-day", date);
    day = date;
    const run = el(frieze, "button", `hall-run ${line.fate}`);
    run.type = "button";
    run.append(artImage(figureOf(line), "hall-figure"));
    run.setAttribute(
      "aria-label",
      `${date}　${heroDef(line.hero).name}　${placeOf(line)}　${SEALS[line.fate]}`,
    );
    run.addEventListener("click", () => pick(k));
    return run;
  });

  const tapes = new Map<number, KeptTape>();
  const chapters = new Set<number>();
  let at = lines.length - 1;
  const pick = (k: number) => {
    at = k;
    runs.forEach((run, id) => {
      run.classList.toggle("on", id === k);
      run.tabIndex = id === k ? 0 : -1;
    });
    tellOf(told, lines[k], portraits);
    const { at: when } = lines[k];
    const tape = tapes.get(when);
    if (!tape && !chapters.has(when)) return;
    const more = el(told, "div", "hall-again");
    if (chapters.has(when))
      button(more, "menu-button small", "演義", () => show.read(when)).prepend(
        artImage(BOOK_ICON, "chip-icon"),
      );
    if (tape)
      button(more, "menu-button small", "重演", () => show.watch(tape)).prepend(
        artImage(REPLAY_ICONS.reel, "chip-icon"),
      );
  };
  frieze.addEventListener("keydown", (e) => {
    const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    const next = runs[at + by];
    if (by === 0 || !next) return;
    e.preventDefault();
    e.stopPropagation();
    pick(at + by);
    next.focus();
  });
  pick(at);
  void Promise.all([show.tapes(), show.chapters()]).then(([kept, written]) => {
    for (const tape of kept) tapes.set(tape.id, tape);
    for (const id of written) chapters.add(id);
    if (tapes.size + chapters.size > 0) pick(at);
  });
  // (The last one is at the end of the wall.)
  frieze.scrollLeft = frieze.scrollWidth;

  if (lines.length < TELLING) return;
  const { heroes, slayers } = tally(lines);
  const sums = el(box, "div", "hall-sums");
  if (heroes.length > 0) whoWent(el(sums, "div", "hall-heroes"), heroes, portraits);
  if (slayers.length === 0) return;
  const worst = el(sums, "div", "hall-slayers");
  for (const { id, times } of slayers.slice(0, WORST)) {
    const one = el(worst, "div", "hall-slayer");
    portrait(one, portraits, { kind: "enemy", id });
    el(one, "span", "hall-times", `×${times}`);
    one.title = `倒在${ENEMIES[id].name}面前 ${times} 次`;
  }
}

function tellOf(told: HTMLElement, line: Line, portraits: PortraitSource): void {
  const { way, fate, hero, rank, seconds, level, kills, merit, slayer } = line;
  told.replaceChildren();
  portrait(told, portraits, { kind: "hero", id: hero }, "hall-face");
  const words = el(told, "div", "hall-words");
  const title = el(words, "div", "hall-place", placeOf(line));
  el(title, "span", `hall-seal ${fate}`, SEALS[fate]);
  const chips = el(words, "div", "camp-chips");
  const how = rank > 0 && !APART.has(way) ? rankName(rank) : WAYS[way].name;
  if (how !== placeOf(line)) chip(chips, WAYS[way].art, how, WAYS[way].name);
  chip(chips, PASSIVE_ICONS.haste, clock(seconds), "打了多久");
  chip(chips, PASSIVE_ICONS.learning, String(level), "等級");
  chip(chips, HUD_ICONS.skull, shortNumber(kills), "擊殺");
  chip(chips, MENU_ICONS.medal, `+${merit}`, "戰功");
  if (slayer)
    portrait(told, portraits, { kind: "enemy", id: slayer }, "hall-by").title =
      `倒在${ENEMIES[slayer].name}面前`;
}

/** A bar for each hero, as long as they went out often; what they won of it is in their colours. */
function whoWent(
  list: HTMLElement,
  heroes: readonly { id: HeroId; runs: number; won: number }[],
  portraits: PortraitSource,
): void {
  const most = heroes[0].runs;
  for (const { id, runs, won } of heroes) {
    const row = el(list, "div", "hall-row");
    portrait(row, portraits, { kind: "hero", id }, "hall-small");
    const bar = el(el(row, "div", "hall-track"), "div", "hall-bar");
    bar.style.width = `${(runs / most) * 100}%`;
    const part = el(bar, "div", "hall-won");
    part.style.width = `${(won / runs) * 100}%`;
    part.style.background = `#${BANNER_CLOTH[id].toString(16).padStart(6, "0")}`;
    el(row, "span", "hall-count", `${won} / ${runs}`);
    row.title = `${heroDef(id).name}：出征 ${runs} 次，贏了 ${won} 次`;
  }
}
