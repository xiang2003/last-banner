import { TABLE_NAMES, TABLES } from "../../content/den";
import { CHEST_ICONS, DEN_ICON, TABLE_ICONS } from "../../content/denIcons";
import { HERO_IDS, heroDef } from "../../content/heroes";
import { HUD_ICONS, type PixelArt } from "../../content/icons";
import { PASSIVE_ICONS } from "../../content/loadoutIcons";
import { MENU_ICONS, recoloured } from "../../content/menuIcons";
import { MAX_RANK, rankName } from "../../content/ranks";
import { RIFT_ICON, RIFT_ICONS } from "../../content/riftIcons";
import { countText, RIFT_IDS, RIFTS } from "../../content/rifts";
import { RAID_NAME } from "../../content/raid";
import { SAND_NAME } from "../../content/sand";
import { STAGE_IDS, stageDef } from "../../content/stages";
import { THRONE_NAME } from "../../content/throne";
import type { DenBook } from "../../meta/den";
import { endlessKey, type Progress } from "../../meta/Progress";
import type { PortraitSource } from "../../render/Portraits";
import { shortNumber } from "../../util/format";
import { artImage, chip, portrait } from "../art";
import { ringBests } from "../arenaUi";
import { raidBests } from "../raidUi";
import { sandBests } from "../sandUi";
import { nightBests } from "../throneUi";
import { clock, el } from "../dom";

const RED_SKULL = recoloured(HUD_ICONS.skull, { w: 0xf0685a });

/**
 * 戰績: the whole save in numbers, the last runs' scrolls (`scrolls` puts them in their row, if there are any),
 * then the best of 鏡中擂台, what became of the 戰功 in 賭坊, the best of 通天塔 and of endless mode.
 */
export function records(
  body: HTMLElement,
  { data }: Progress,
  portraits: PortraitSource,
  scrolls: (row: HTMLElement) => Promise<boolean>,
): void {
  const { records: r, daily, tower } = data;
  const grid = el(body, "div", "camp-stats");
  const stat = (art: PixelArt, value: string, label: string) => {
    const box = el(grid, "div", "camp-stat");
    box.append(artImage(art, "camp-stat-icon"));
    el(box, "span", "camp-stat-value", value);
    el(box, "span", "camp-stat-label", label);
  };
  stat(MENU_ICONS.flag, String(r.runs), "出征");
  stat(MENU_ICONS.trophy, String(r.wins), "通關");
  stat(PASSIVE_ICONS.haste, clock(r.bestSeconds), "最長存活");
  stat(PASSIVE_ICONS.learning, String(r.bestLevel), "最高等級");
  stat(HUD_ICONS.skull, r.bestKills.toLocaleString("en-US"), "單局擊殺");
  stat(RED_SKULL, shortNumber(r.totalKills), "累計擊殺");
  stat(MENU_ICONS.medal, shortNumber(r.meritEarned), "累計戰功");
  stat(MENU_ICONS.calendar, `${daily.wins} / ${daily.days}`, "每日獲勝");

  const kept = shelf(body, "藏卷");
  kept.style.display = "none";
  void scrolls(el(kept, "div", "camp-scrolls")).then((any) => (kept.style.display = any ? "" : "none"));

  // 異界: each world with the stars won there; one not seen yet is only the rift to it.
  if (RIFT_IDS.some((id) => data.rifts[id])) {
    const worlds = el(shelf(body, "異界"), "div", "camp-worlds");
    for (const id of RIFT_IDS) {
      const best = data.rifts[id];
      const box = el(worlds, "div", best ? "camp-world" : "camp-world unseen");
      box.append(artImage(best ? RIFT_ICONS[id] : RIFT_ICON, "camp-world-icon"));
      el(box, "span", "camp-world-name", best ? RIFTS[id].name : "？？？");
      const stars = el(box, "span", "camp-world-stars");
      for (let k = 0; k < 3; k++) el(stars, "span", best && k < best.stars ? "won" : "", "★");
      if (best) box.title = countText(id, best.score);
    }
  }

  if (data.arena.runs > 0) ringBests(section(body, "鏡中擂台"), data.arena, portraits);
  if (data.throne.wins > 0) nightBests(section(body, THRONE_NAME), data.throne, portraits);
  if (Object.keys(data.sand.far).length > 0) sandBests(section(body, SAND_NAME), data.sand, portraits);
  if (data.raid.runs > 0) raidBests(section(body, RAID_NAME), data.raid);
  if (data.den.staked > 0) denBests(section(body, "賭坊"), data.den);

  const floors = HERO_IDS.flatMap((hero) => {
    const best = tower.best[hero];
    return best ? [{ hero, best }] : [];
  });
  if (floors.length > 0) {
    const list = section(body, "通天塔");
    for (const { hero, best } of floors) {
      const row = el(list, "div", "camp-best");
      portrait(row, portraits, { kind: "hero", id: hero });
      el(row, "span", "camp-best-name", heroDef(hero).name);
      chip(row, MENU_ICONS.tower, `${best} 層`);
    }
  }

  const ranks = Array.from({ length: MAX_RANK + 1 }, (_, rank) => rank);
  const runs = STAGE_IDS.flatMap((stage) =>
    HERO_IDS.flatMap((hero) =>
      ranks.flatMap((rank) => {
        const best = data.endlessBest[endlessKey(hero, stage, rank)];
        return best ? [{ hero, stage, rank, ...best }] : [];
      }),
    ),
  );
  if (runs.length === 0) return;
  const list = section(body, "無盡紀錄");
  for (const { hero, stage, rank, seconds, kills } of runs) {
    const row = el(list, "div", `camp-best stage-${stage}`);
    row.title = heroDef(hero).name;
    portrait(row, portraits, { kind: "hero", id: hero });
    el(row, "span", "camp-best-name", stageDef(stage).name);
    if (rank > 0) chip(row, MENU_ICONS.flag, String(rank), rankName(rank));
    chip(row, PASSIVE_ICONS.haste, clock(seconds), "最長存活");
    chip(row, HUD_ICONS.skull, shortNumber(kills), "最多擊殺");
  }
}

/** 賭坊: how often one sat down at each of the tables, and what all of it came to. */
function denBests(list: HTMLElement, { played, wins, best, staked, won }: DenBook): void {
  const line = (art: PixelArt, name: string) => {
    const row = el(list, "div", "camp-best camp-best-den");
    row.append(artImage(art, "camp-best-art"));
    el(row, "span", "camp-best-name", name);
    return row;
  };
  const sum = line(DEN_ICON, "押出／贏回");
  chip(sum, MENU_ICONS.medal, `${shortNumber(staked)}／${shortNumber(won)}`);
  const top = line(CHEST_ICONS[3], "最大一把");
  chip(top, MENU_ICONS.medal, shortNumber(best));
  chip(top, MENU_ICONS.trophy, String(wins), "贏的次數");
  for (const id of TABLES) el(line(TABLE_ICONS[id], TABLE_NAMES[id]), "span", "", `${played[id] ?? 0} 把`);
}

function shelf(body: HTMLElement, title: string): HTMLDivElement {
  const box = el(body, "div", "camp-shelf");
  el(box, "div", "camp-shelf-title", title);
  return box;
}

const section = (body: HTMLElement, title: string): HTMLDivElement =>
  el(shelf(body, title), "div", "camp-bests");
