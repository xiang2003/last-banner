import { ENEMIES } from "../content/enemies";
import { HEROES, type HeroId } from "../content/heroes";
import { HUD_ICONS } from "../content/icons";
import { PASSIVE_ICONS } from "../content/loadoutIcons";
import { MENU_ICONS } from "../content/menuIcons";
import { STAGE_IDS, STAGES, type StageId } from "../content/stages";
import { GRADES, HOSTS, THRONE, THRONE_NAME } from "../content/throne";
import { ART_ICONS, THRONE_ICON } from "../content/throneIcons";
import { dayKey } from "../content/daily";
import type { SoundSink } from "../feel/Feel";
import type { ThroneCard } from "../game/throne/Throne";
import type { Progress } from "../meta/Progress";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip, portrait } from "./art";
import { button, clock, el } from "./dom";
import { needed, type Mode } from "./modes";

interface ThroneMenu {
  /** Who was picked on the hero select: here he is the one who comes. */
  prey(): HeroId;
  start(card: ThroneCard, land: StageId): void;
  /** Another land's throne is looked at. */
  look(land: StageId): void;
}

/** 換你當魔王 on the stage select: whose throne, and how far the hero has come who rides toward it. */
export function throneMode(
  progress: Progress,
  portraits: PortraitSource,
  menu: ThroneMenu,
  sound?: SoundSink,
): Mode {
  const book = () => progress.data.throne;

  const chips = (row: HTMLElement) => {
    row.replaceChildren();
    const { grade, day, paid, best } = book();
    chip(row, MENU_ICONS.moon, `${THRONE.watches} 更`, "撐到天亮，就是英雄贏了");
    const got = day === dayKey(new Date()) && paid.includes(grade);
    if (got) chip(row, MENU_ICONS.tick, "今日已領", "同一種對手，一天只有第一次有戰功");
    else chip(row, MENU_ICONS.medal, `+${GRADES[grade].merit}`, "今天第一次打倒這樣的英雄，得到的戰功");
    const record = best[menu.prey()];
    if (record)
      chip(
        row,
        PASSIVE_ICONS.haste,
        clock(record.seconds),
        `打倒過「${GRADES[record.grade].name}」的${HEROES[menu.prey()].name}，最快`,
      );
  };

  /** The one on the throne, and the one who comes. */
  const versus = (side: HTMLElement) => {
    const box = el(side, "div", "throne-versus");
    const face = (sitter: Parameters<typeof portrait>[2], name: string, className: string) => {
      const one = el(box, "div", `throne-side ${className}`);
      portrait(one, portraits, sitter);
      el(one, "span", "throne-side-name", name);
    };
    const { master, art } = HOSTS[progress.throneLand];
    face({ kind: "enemy", id: master }, ENEMIES[master].name, "yours");
    const middle = el(box, "div", "throne-between");
    middle.append(
      artImage(THRONE_ICON, "throne-between-icon"),
      artImage(ART_ICONS[art], "throne-between-art"),
    );
    const prey = menu.prey();
    face({ kind: "hero", id: prey }, HEROES[prey].name, "theirs");
  };

  /** A row of what one can pick from, one of them lit. */
  const picks = <T>(
    side: HTMLElement,
    className: string,
    all: readonly T[],
    now: () => T,
    fill: (b: HTMLButtonElement, one: T) => string,
    pick: (one: T) => void,
  ) => {
    const row = el(side, "div", `pick-ranks ${className}`);
    const buttons = all.map((one) => {
      const b = button(row, "pick-rank", "", () => {
        if (one === now()) return;
        sound?.play("uiMove");
        pick(one);
      });
      b.title = fill(b, one);
      b.setAttribute("aria-label", b.title);
      return b;
    });
    return () =>
      buttons.forEach((b, k) => {
        b.classList.toggle("on", all[k] === now());
        b.setAttribute("aria-pressed", String(all[k] === now()));
      });
  };

  return {
    id: "throne",
    name: THRONE_NAME,
    icon: THRONE_ICON,
    go: "升座",
    open: () => progress.throneOpen,
    wins: () => book().wins,
    start: () => menu.start({ grade: book().grade }, progress.throneLand),
    describe: (who, side) => {
      el(who, "div", "pick-line", "這次，英雄騎馬過來，坐在寶座上的是你");
      const row = el(who, "div", "pick-chips");
      if (!progress.throneOpen) {
        chips(row);
        needed(side, `攻下 ${THRONE.opensAfter} 個戰場，坐上它的寶座`);
        return;
      }
      const top = el(side, "div", "throne-pair");
      const text = el(side, "div", "pick-text throne-grade-text");
      const again = () => {
        chips(row);
        top.replaceChildren();
        versus(top);
        const { name, text: what } = GRADES[book().grade];
        text.textContent = `${name}：${what}。`;
        for (const mark of marks) mark();
      };
      const marks = [
        picks(
          side,
          "throne-grades",
          GRADES.map((_, k) => k),
          () => book().grade,
          (b, k) => {
            for (let n = 0; n <= k; n++) b.append(artImage(HUD_ICONS.skull, "pick-flag"));
            return `${GRADES[k].name}：${GRADES[k].text}`;
          },
          (grade) => {
            progress.pickNight({ grade });
            again();
          },
        ),
        picks(
          side,
          "throne-lands",
          STAGE_IDS.filter((id) => progress.data.cleared.includes(id)),
          () => progress.throneLand,
          (b, id) => {
            const { master } = HOSTS[id];
            portrait(b, portraits, { kind: "enemy", id: master });
            return `${STAGES[id].name}：${ENEMIES[master].name}`;
          },
          (land) => {
            progress.pickNight({ land });
            menu.look(land);
            again();
          },
        ),
      ];
      again();
    },
    land: () => (progress.throneOpen ? progress.throneLand : progress.data.stage),
  };
}
