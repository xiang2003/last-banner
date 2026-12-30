import { ENEMIES } from "../content/enemies";
import { HERO_IDS, HEROES } from "../content/heroes";
import { HUD_ICONS } from "../content/icons";
import { PASSIVE_ICONS } from "../content/loadoutIcons";
import { LAND_GLYPHS } from "../content/marchIcons";
import { MENU_ICONS } from "../content/menuIcons";
import { STAGES, type StageId } from "../content/stages";
import {
  CARDS,
  EDICTS,
  GRADES,
  HOSTS,
  LAND_ARTS,
  THRONE,
  WATCH_NAMES,
  type CardId,
  type RoleId,
} from "../content/throne";
import { ART_ICONS, CARD_ICONS, EDICT_ICONS, SUN_ICON, THRONE_ICON } from "../content/throneIcons";
import type { Culprit, ThroneRecord } from "../game/throne/Throne";
import type { ThroneBook, ThroneOutcome } from "../meta/throne";
import type { PortraitSource } from "../render/Portraits";
import { shortNumber } from "../util/format";
import { artImage, chip, portrait } from "./art";
import { clock, el } from "./dom";

/** Where 換你當魔王 is told of once the night is over: at its end, in the copied record, and in the camp. */

/** What the night is called when it is over. */
export const nightTitle = ({ felled, dawn }: ThroneRecord): string =>
  felled ? "英雄殞落！" : dawn ? "天亮了" : "離座";

/** "身經百戰的領主指揮官" */
const known = ({ grade, hero }: Pick<ThroneRecord, "grade" | "hero">): string =>
  `${GRADES[grade].name}的${HEROES[hero].name}`;

/** The night in a line. */
export function nightLine(night: ThroneRecord): string {
  const alive = night.felled ? "" : `　他還剩 ${Math.ceil(night.left * 100)}% 生命`;
  return `${WATCH_NAMES[night.watch]}　用時 ${clock(night.seconds)}　出牌 ${night.cards} 張${alive}`;
}

/** Whose doing a wound was, in a land. */
export function culpritName(by: Culprit, land: StageId): string {
  const { roles, master, art } = HOSTS[land];
  if (by === "master") return ENEMIES[master].name;
  if (by === "burst") return EDICTS.burst.name;
  if (by === "land") return STAGES[land].name;
  if (by === "art") return LAND_ARTS[art].name;
  return CARDS[by].band ? ENEMIES[roles[by as RoleId]].name : CARDS[by].name;
}

/** The night as plain text, for the copied record. */
export function nightText(night: ThroneRecord): string[] {
  const total = night.harm.reduce((sum, { hp }) => sum + hp, 0);
  return [
    `獵物：${known(night)}（等級 ${night.level}）　戰場：${STAGES[night.land].name}`,
    `${nightLine(night)}　派出 ${night.sent}`,
    ...(total > 0 ? ["誰傷了他："] : []),
    ...night.harm.map(
      ({ by, hp }) =>
        `  ${culpritName(by, night.land)}　${shortNumber(hp)}（${Math.round((hp / total) * 100)}%）`,
    ),
  ];
}

/** Who has hurt the hero, and how much: the table in place of his own damage. */
export function harmTable(box: HTMLElement, night: ThroneRecord, portraits: PortraitSource): void {
  box.replaceChildren();
  const total = night.harm.reduce((sum, { hp }) => sum + hp, 0);
  if (total <= 0) return;
  const { roles, master, art } = HOSTS[night.land];
  const list = el(box, "div", "throne-harm");
  el(list, "div", "throne-harm-title", "誰傷了他");
  for (const { by, hp } of night.harm) {
    const row = el(list, "div", "throne-harm-row");
    row.style.setProperty("--share", `${(hp / night.harm[0].hp) * 100}%`);
    const face = el(row, "span", "throne-harm-face");
    const troop = by in CARDS && CARDS[by as CardId].band ? roles[by as RoleId] : null;
    const enemy = by === "master" ? master : troop;
    if (enemy) portrait(face, portraits, { kind: "enemy", id: enemy });
    else {
      const icon =
        by === "burst"
          ? EDICT_ICONS.burst
          : by === "land"
            ? LAND_GLYPHS[night.land][0]
            : by === "art"
              ? ART_ICONS[art]
              : CARD_ICONS[by as keyof typeof CARD_ICONS];
      face.append(artImage(icon, "throne-harm-icon"));
    }
    el(row, "span", "throne-harm-name", culpritName(by, night.land));
    el(row, "span", "throne-harm-hp", shortNumber(Math.round(hp)));
    el(row, "span", "throne-harm-share", `${Math.round((hp / total) * 100)}%`);
  }
}

/** At the end of a night: whom one has brought down (or not), next to what had been done before. */
export function nightNews(parent: HTMLElement, { night, before, paid }: ThroneOutcome): void {
  const line = (art: typeof THRONE_ICON, head: string, text: string) => {
    const box = el(parent, "div", "ui-ring throne-news");
    box.append(artImage(art, "ui-ring-icon"));
    const words = el(box, "div", "");
    el(words, "b", "", head);
    el(words, "div", "", text);
  };
  if (night.felled) {
    const { name } = GRADES[night.grade];
    const was = !before
      ? "第一次打倒他。"
      : before.grade < night.grade
        ? `先前打倒的，還是「${GRADES[before.grade].name}」的他。`
        : before.grade > night.grade
          ? `你打倒過更強的他：「${GRADES[before.grade].name}」。`
          : `先前最快 ${clock(before.seconds)}。`;
    line(THRONE_ICON, `打倒了${known(night)}`, was);
    if (paid) line(MENU_ICONS.medal, "今天領過了", `「${name}」的英雄，一天只有第一次有戰功。`);
    return;
  }
  const alive = Math.ceil(night.left * 100);
  if (!night.dawn) {
    line(THRONE_ICON, "你離開了寶座", `他還剩 ${alive}% 生命，天也還沒亮。`);
    return;
  }
  // What may help the next time, by what was left undone.
  const next = !night.called
    ? `${WATCH_NAMES[THRONE.master.from]}起，魔王可以親自出馬。`
    : night.cards < 40
      ? "魔氣滿了就不再流進來，別讓它閒著。"
      : "把部下放在他要去的地方，比放在他身後更痛。";
  line(SUN_ICON, "他撐到了天亮", next);
}

/** In the camp's records: every hero that was brought down, at his best. */
export function nightBests(list: HTMLElement, { best }: ThroneBook, portraits: PortraitSource): void {
  const heroes = HERO_IDS.filter((id) => best[id]).toSorted((a, b) => best[b]!.grade - best[a]!.grade);
  for (const hero of heroes) {
    const { grade, seconds } = best[hero]!;
    const row = el(list, "div", "camp-best stage-throne");
    portrait(row, portraits, { kind: "hero", id: hero });
    el(row, "span", "camp-best-name", HEROES[hero].name);
    chip(row, HUD_ICONS.skull, GRADES[grade].name, "打倒過的他，來頭最大的一次");
    chip(row, PASSIVE_ICONS.haste, clock(seconds), "最快打倒");
  }
}
