import { SPOTS } from "../content/campGround";
import { HERO_IDS, HEROES } from "../content/heroes";
import { HUD_ICONS } from "../content/icons";
import { MENU_ICONS, recoloured } from "../content/menuIcons";
import { guardBooked, POST_IDS, POSTS, RAID_GRADES, WATCH_NAMES, type PostId } from "../content/raid";
import { FIRE_ICON, RAID_ICON } from "../content/raidIcons";
import { STAGES } from "../content/stages";
import type { RaidRecord } from "../game/raid/Raid";
import { starsOf, STARS, type RaidBook, type RaidOutcome } from "../meta/raid";
import { artImage, chip } from "./art";
import { clock, el } from "./dom";

/** Where 夜襲營地 is told of once the night is over: at its end, in the copied record, and in the camp. */

/** A moon for each of the nights: white, dim, violet. */
export const GRADE_MOONS = [
  RAID_ICON,
  recoloured(RAID_ICON, { m: 0x5a6484 }),
  recoloured(RAID_ICON, { m: 0xc890ff, f: 0x6426c4, F: 0xa464ff, y: 0xeed4ff }),
];

export const starRow = (stars: number, of = STARS): string => "★".repeat(stars) + "☆".repeat(of - stars);

/** What the end is called. */
export const raidTitle = (night: RaidRecord, left: boolean): string =>
  night.won
    ? night.stood.length >= night.posts
      ? "固守到天明！"
      : "天亮了！"
    : left
      ? "離開營火"
      : "營火熄滅";

/** The night in a line. */
export function raidLine(night: RaidRecord): string {
  const { grade, won, stood, posts, watch, seconds } = night;
  const how = won
    ? `${starRow(starsOf(night))}　守住 ${stood.length}/${posts} 處`
    : `撐到${WATCH_NAMES[watch - 1]}　${clock(seconds)}`;
  return `${RAID_GRADES[grade].name}　${how}`;
}

/** …and as plain text, for the copied record. */
export function raidText(night: RaidRecord): string[] {
  const { lands, fire, carried, guards } = night;
  const places = [...new Set(lands)].map((land) => STAGES[land].name);
  return [
    `${raidLine(night)}　來犯：${places.join("、")}`,
    `營火剩 ${Math.round(fire * 100)}%　被抬回 ${carried} 次　守夜的英雄 ${guards} 位`,
  ];
}

/** Whoever of the camp dealt the damage booked as `id`, and by what. */
export function keeperName(id: string): string {
  const post = POST_IDS.find((known) => known === id);
  if (post) return `${POSTS[post].name}・${POSTS[post].does}`;
  const guard = HERO_IDS.find((known) => guardBooked(known) === id);
  return guard ? `守夜・${HEROES[guard].name}` : id;
}

/** Every place of the camp, and whether it still stood. */
function stoodRow(box: HTMLElement, night: RaidRecord, there: readonly PostId[]): void {
  const row = el(box, "div", "raid-stood");
  for (const id of there) {
    const up = night.stood.includes(id);
    const one = el(row, "span", up ? "raid-stood-one" : "raid-stood-one lost");
    one.append(artImage(SPOTS[id].art, "raid-stood-art", POSTS[id].place));
    one.title = `${POSTS[id].place}：${up ? "還立著" : "倒下了"}`;
  }
  chip(row, FIRE_ICON, `${Math.round(night.fire * 100)}%`, "營火還剩多少");
  if (night.carried > 0) chip(row, HUD_ICONS.heart, `×${night.carried}`, "你被抬回營火的次數");
}

/** At the end: which of the places that were `there` still stood, and next to what had been done before. */
export function raidNews(
  parent: HTMLElement,
  { night, stars, before, opens, paid }: RaidOutcome,
  there: readonly PostId[],
): void {
  const line = (art: typeof RAID_ICON, head: string, text: string) => {
    const box = el(parent, "div", "ui-ring raid-news");
    box.append(artImage(art, "ui-ring-icon"));
    const words = el(box, "div", "");
    el(words, "b", "", head);
    el(words, "div", "", text);
  };
  const { name } = RAID_GRADES[night.grade];
  const was = before > 0 ? `先前在這樣的夜裡得過 ${starRow(before)}。` : "這是第一次守過這樣的夜。";
  if (night.won) line(GRADE_MOONS[night.grade], `守過「${name}」　${starRow(stars)}`, was);
  else
    line(
      FIRE_ICON,
      "營火是最後一道防線",
      "崗位倒下不要緊，火還在就還沒輸；站在火旁會慢慢回復，站在崗位旁，他們出手更快。",
    );
  stoodRow(parent, night, there);
  if (opens !== null)
    line(GRADE_MOONS[opens], `可以挑戰「${RAID_GRADES[opens].name}」了`, `${RAID_GRADES[opens].text}。`);
  if (paid) line(MENU_ICONS.tick, "今天這樣的夜已經領過戰功", "一天之內，只有守得更好才會再給。");
}

/** In the camp: the best of every night. */
export function raidBests(box: HTMLElement, { best, won, runs, wins }: RaidBook): void {
  const row = el(box, "div", "pick-chips");
  RAID_GRADES.forEach(({ name }, k) => {
    if (won[k] > 0) chip(row, GRADE_MOONS[k], `${name} ${starRow(best[k])}`, `守過 ${won[k]} 夜`);
  });
  chip(row, MENU_ICONS.flag, `${wins}/${runs} 夜`, "守到天亮的夜，與全部");
}
