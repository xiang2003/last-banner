import { SOLDIERS } from "../content/army";
import { HERO_IDS, HEROES } from "../content/heroes";
import { MENU_ICONS, recoloured } from "../content/menuIcons";
import { ARRAYS, SAND, SAND_GRADES, TACTICS } from "../content/sand";
import { LINEUP_ICON, SAND_ICON, TACTIC_ICONS } from "../content/sandIcons";
import { STAGES } from "../content/stages";
import type { SandRecord } from "../game/sand/SandTable";
import type { SandBook, SandOutcome } from "../meta/sand";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip, portrait } from "./art";
import { clock, el } from "./dom";

/** Where 沙盤推演 is told of once the table is cleared: at its end, in the copied record, and in the camp. */

/** A flag for each of the tables: blue, red, gold. */
export const GRADE_FLAGS = [
  [0x4a86d8, 0xe8f0ff],
  [0xd84038, 0xffd878],
  [0xffce50, 0xa83a1e],
].map(([r, y]) => recoloured(MENU_ICONS.flag, { r, y }));

const beaten = ({ broken }: SandRecord): boolean => broken >= SAND.waves;
const stars = (n: number) => "★".repeat(n);

/** What the end is called. */
export const sandTitle = (table: SandRecord, left: boolean): string =>
  beaten(table) ? "破盡十陣！" : left ? "離開沙盤" : `敗在${ARRAYS[table.broken].name}`;

/** The table in a line. */
export function sandLine(table: SandRecord): string {
  const again = table.retries > 0 ? `　重擺 ${table.retries} 次` : "";
  return `${SAND_GRADES[table.grade].name}　破 ${table.broken} 陣${again}　交戰 ${clock(table.seconds)}`;
}

/** …and as plain text, for the copied record. */
export function sandText(table: SandRecord): string[] {
  const { lands, lineup, tactics } = table;
  const places = [...new Set(lands)].map((land) => STAGES[land].name);
  return [
    `${sandLine(table)}　來犯：${places.join("、")}`,
    ...(lineup.length > 0
      ? [`陣容：${lineup.map(({ type, star }) => `${SOLDIERS[type].name}${stars(star)}`).join("、")}`]
      : []),
    ...(tactics.length > 0 ? [`計策：${tactics.map((id) => TACTICS[id].name).join("、")}`] : []),
  ];
}

/** At the end: who stood on the table, and the stratagems. */
export function lineupOf(box: HTMLElement, { lineup, tactics }: SandRecord, portraits: PortraitSource): void {
  if (lineup.length > 0) {
    const row = el(box, "div", "sand-lineup");
    for (const { type, star } of lineup) {
      const one = el(row, "span", `sand-lined star${star}`);
      one.dataset.faction = SOLDIERS[type].faction;
      one.title = `${SOLDIERS[type].name}${stars(star)}`;
      portrait(one, portraits, { kind: "soldier", id: type, star });
      el(one, "span", "sand-stars", stars(star));
    }
  }
  if (tactics.length === 0) return;
  const row = el(box, "div", "sand-lineup plans");
  for (const id of tactics) chip(row, TACTIC_ICONS[id], TACTICS[id].name, TACTICS[id].text, "sand-planned");
}

/** At the end, next to what had been done before. */
export function sandNews(parent: HTMLElement, { table, won, before, opens, paid }: SandOutcome): void {
  const line = (art: typeof SAND_ICON, head: string, text: string) => {
    const box = el(parent, "div", "ui-ring sand-news");
    box.append(artImage(art, "ui-ring-icon"));
    const words = el(box, "div", "");
    el(words, "b", "", head);
    el(words, "div", "", text);
  };
  const was = before > 0 ? `這位英雄先前在這張沙盤上破過 ${before} 陣。` : "這位英雄第一次坐上這張沙盤。";
  if (won) line(SAND_ICON, `破盡「${SAND_GRADES[table.grade].name}」的十陣`, was);
  else {
    const { name, hint } = ARRAYS[table.broken];
    line(LINEUP_ICON, `${name}：${hint}`, was);
  }
  if (opens !== null)
    line(MENU_ICONS.key, `開啟「${SAND_GRADES[opens].name}」`, `${SAND_GRADES[opens].text}。`);
  if (paid) line(MENU_ICONS.medal, "今天領過了", "同一張沙盤，一天只有比先前走得更遠才有戰功。");
}

/** In the camp's records: how far every hero has come at each of the tables. */
export function sandBests(list: HTMLElement, { far }: SandBook, portraits: PortraitSource): void {
  const all = (id: (typeof HERO_IDS)[number]) => far[id]!.reduce((sum, n, k) => sum + n * (k + 1), 0);
  for (const hero of HERO_IDS.filter((id) => far[id]).toSorted((a, b) => all(b) - all(a))) {
    const row = el(list, "div", "camp-best stage-sand");
    portrait(row, portraits, { kind: "hero", id: hero });
    el(row, "span", "camp-best-name", HEROES[hero].name);
    far[hero]!.forEach((broken, k) => {
      const { name } = SAND_GRADES[k];
      if (broken > 0) chip(row, GRADE_FLAGS[k], `${broken}/${SAND.waves}`, `${name}：破過 ${broken} 陣`);
    });
  }
}
