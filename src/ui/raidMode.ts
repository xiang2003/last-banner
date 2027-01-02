import { SPOTS } from "../content/campGround";
import { dayKey } from "../content/daily";
import type { HeroId } from "../content/heroes";
import { MENU_ICONS, recoloured } from "../content/menuIcons";
import { POST_IDS, POSTS, RAID, RAID_GRADES, RAID_NAME, WATCH_NAMES, type RaidCard } from "../content/raid";
import { RAID_ICON } from "../content/raidIcons";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import { nightsOpen, nightWorth, postsOf, STARS } from "../meta/raid";
import { artImage, chip, pips } from "./art";
import { button, el } from "./dom";
import { needed, type Mode } from "./modes";
import { GRADE_MOONS, starRow } from "./raidUi";

const GUARDS = recoloured(MENU_ICONS.figure, { f: 0xf0c060 });

/** 夜襲營地 on the stage select: what it is, what stands in the camp by now, and how hard a night it is to be. */
export function raidMode(
  progress: Progress,
  menu: { hero(): HeroId; start(card: RaidCard): void },
  sound?: SoundSink,
): Mode {
  const book = () => progress.data.raid;

  const chips = (row: HTMLElement) => {
    row.replaceChildren();
    const { grade, day, paid, best } = book();
    const guards = progress.nextRaid(menu.hero()).guards.length;
    chip(row, RAID_ICON, `${RAID.watches} 更`, `從${WATCH_NAMES[0]}守到${WATCH_NAMES[4]}，營火還在就贏`);
    chip(row, GUARDS, `${guards} 位`, "營火旁的英雄都會一起上陣：解鎖越多人，幫手越多");
    const had = day === dayKey(new Date()) ? paid[grade] : 0;
    if (had >= STARS) chip(row, MENU_ICONS.tick, "今日已領", "同樣的夜，一天只有守得更好才有戰功");
    else
      chip(
        row,
        MENU_ICONS.medal,
        `+${nightWorth(grade, STARS) - nightWorth(grade, had)}`,
        "今天這樣的夜一處也沒倒下，還能得到的戰功",
      );
    if (best[grade] > 0) chip(row, MENU_ICONS.trophy, starRow(best[grade]), "這樣的夜守得最好的一次");
  };

  return {
    id: "raid",
    name: RAID_NAME,
    icon: RAID_ICON,
    go: "守夜",
    open: () => progress.raidOpen,
    wins: () => book().wins,
    start: () => menu.start(progress.nextRaid(menu.hero())),
    describe: (who, side) => {
      el(who, "div", "pick-line", "你一手養大的營地，今夜成了戰場");
      const row = el(who, "div", "pick-chips");
      if (!progress.raidOpen) {
        chips(row);
        needed(side, `攻下 ${RAID.opensAfter} 個戰場，他們就會找上門來`);
        return;
      }
      // Every place as it stands by now: what one has made of the camp is what helps.
      const camp = el(side, "div", "raid-camp");
      const posts = postsOf(progress.data);
      for (const id of POST_IDS) {
        const level = posts[id];
        if (!level) continue;
        const one = el(camp, "span", "raid-camp-one");
        one.append(artImage(SPOTS[id].art, "raid-camp-art", POSTS[id].place));
        pips(one, level, 3);
        const { place, name, does, text } = POSTS[id];
        one.title = `${place}　${name}・${does}：${text}`;
      }
      const text = el(side, "div", "pick-text");
      const open = nightsOpen(book());
      const grades = el(side, "div", "pick-ranks raid-grades");
      const buttons = RAID_GRADES.map(({ name, text: what }, k) => {
        const b = button(grades, "pick-rank", "", () => {
          if (k === book().grade) return;
          sound?.play("uiMove");
          progress.pickRaid(k);
          again();
        });
        const shut = k >= open;
        b.disabled = shut;
        b.append(artImage(shut ? MENU_ICONS.lock : GRADE_MOONS[k], "pick-flag"));
        b.title = shut ? `${name}：先守過「${RAID_GRADES[k - 1].name}」` : `${name}：${what}`;
        b.setAttribute("aria-label", b.title);
        return b;
      });
      const again = () => {
        chips(row);
        const { name, text: what } = RAID_GRADES[book().grade];
        text.textContent = `${name}：${what}。`;
        buttons.forEach((b, k) => {
          b.classList.toggle("on", k === book().grade);
          b.setAttribute("aria-pressed", String(k === book().grade));
        });
      };
      again();
    },
  };
}
