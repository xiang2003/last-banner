import { dayKey } from "../content/daily";
import { HEROES, type HeroId } from "../content/heroes";
import { MENU_ICONS } from "../content/menuIcons";
import { ARRAYS, SAND, SAND_GRADES, SAND_NAME, type SandCard } from "../content/sand";
import { SAND_ICON } from "../content/sandIcons";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import { gradesOpen, worthOf } from "../meta/sand";
import { artImage, chip } from "./art";
import { button, el } from "./dom";
import { needed, type Mode } from "./modes";
import { arrayArt } from "./sand/arrayArt";

/** 沙盤推演 on the stage select: what it is, whose table it is played at, and how far one has come. */
export function sandMode(
  progress: Progress,
  menu: { hero(): HeroId; start(card: SandCard): void },
  sound?: SoundSink,
): Mode {
  const book = () => progress.data.sand;

  const chips = (row: HTMLElement) => {
    row.replaceChildren();
    const { grade, day, paid, far } = book();
    const { retries, merit } = SAND_GRADES[grade];
    chip(row, SAND_ICON, `${SAND.waves} 陣`, "十座名陣，一座接一座");
    chip(row, MENU_ICONS.flag, `重擺 ${retries}`, "英雄倒下時，同一陣可以重擺這麼多次");
    const had = day === dayKey(new Date()) ? paid[grade] : 0;
    if (had >= SAND.waves)
      chip(row, MENU_ICONS.tick, "今日已領", "同一張沙盤，一天只有比先前走得更遠才有戰功");
    else
      chip(
        row,
        MENU_ICONS.medal,
        `+${merit - worthOf(grade, had)}`,
        "今天在這張沙盤上破盡十陣，還能得到的戰功",
      );
    const record = far[menu.hero()]?.[grade] ?? 0;
    if (record > 0)
      chip(row, MENU_ICONS.trophy, `${record} 陣`, `${HEROES[menu.hero()].name}在這張沙盤上最遠破過幾陣`);
  };

  /** The ten of them in a row: those one has broken at this table are lit. */
  const arrays = (row: HTMLElement) => {
    row.replaceChildren();
    const { far, grade } = book();
    const broken = far[menu.hero()]?.[grade] ?? 0;
    ARRAYS.forEach(({ id, name, hint }, k) => {
      const one = el(row, "span", k < broken ? "sand-array won" : "sand-array");
      one.append(artImage(arrayArt(id), "sand-array-art", name));
      one.title = `${name}：${hint}`;
    });
  };

  return {
    id: "sand",
    name: SAND_NAME,
    icon: SAND_ICON,
    go: "入帳",
    open: () => progress.sandOpen,
    wins: () => book().wins,
    start: () => menu.start(progress.nextTable()),
    describe: (who, side) => {
      el(who, "div", "pick-line", "募兵、布陣，看他們自己打");
      const row = el(who, "div", "pick-chips");
      if (!progress.sandOpen) {
        chips(row);
        needed(side, `攻下 ${SAND.opensAfter} 個戰場，帳裡就會擺出沙盤`);
        return;
      }
      const ten = el(side, "div", "sand-arrays");
      const text = el(side, "div", "pick-text");
      const open = gradesOpen(book());
      const grades = el(side, "div", "pick-ranks sand-grades");
      const buttons = SAND_GRADES.map(({ name, text: what }, k) => {
        const b = button(grades, "pick-rank", "", () => {
          if (k === book().grade) return;
          sound?.play("uiMove");
          progress.pickTable(k);
          again();
        });
        const shut = k >= open;
        b.disabled = shut;
        if (shut) b.append(artImage(MENU_ICONS.lock, "pick-flag"));
        else for (let n = 0; n <= k; n++) b.append(artImage(MENU_ICONS.flag, "pick-flag"));
        b.title = shut ? `${name}：先破盡「${SAND_GRADES[k - 1].name}」的十陣` : `${name}：${what}`;
        b.setAttribute("aria-label", b.title);
        return b;
      });
      const again = () => {
        chips(row);
        arrays(ten);
        const { name, text: what } = SAND_GRADES[book().grade];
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
