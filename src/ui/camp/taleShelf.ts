import { HERO_IDS, HEROES, type HeroId } from "../../content/heroes";
import { MENU_ICONS } from "../../content/menuIcons";
import { TALE_ICONS } from "../../content/taleIcons";
import { TALES, TALES_NAME } from "../../content/tales";
import type { Progress } from "../../meta/Progress";
import type { TaleBest } from "../../meta/tales";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, chip, portrait } from "../art";
import { el } from "../dom";
import { taleCount } from "../TaleHud";
import { heading } from "./parts";
import type { Exhibit } from "./Showcase";

/** The codex on 英雄外傳: every story that has been brought to its end, how it begins and how it ends. */
export function taleExhibits(
  progress: Progress,
  portraits: PortraitSource,
  unknown: (id: string, hint: string) => Exhibit,
): Exhibit[] {
  return HERO_IDS.map((id) => {
    const best = progress.data.tales.best[id];
    const { name } = HEROES[id];
    const hint = progress.taleOpen(id)
      ? `出征時選${name}，翻開「${TALES_NAME}」`
      : `用${name}贏過一局，才有人想聽這段故事`;
    return best ? taleTile(id, best, portraits) : unknown(`tale:${id}`, hint);
  });
}

function taleTile(id: HeroId, { medals, score }: TaleBest, portraits: PortraitSource): Exhibit {
  const tale = TALES[id];
  const picture = (face: HTMLElement) => face.append(artImage(TALE_ICONS[id], "camp-icon"));
  return {
    id: `tale:${id}`,
    name: tale.name,
    picture: (face) => {
      picture(face);
      if (medals === 3) face.append(artImage(MENU_ICONS.tick, "camp-corner", "三枚勳章"));
    },
    describe: (panel) => {
      const stars = "★".repeat(medals) + "☆".repeat(3 - medals);
      heading(panel, tale.name, `${HEROES[id].name}的外傳・${stars}`, picture);
      chip(el(panel, "div", "camp-chips"), MENU_ICONS.tick, taleCount(tale, score), "最佳紀錄");
      const page = el(panel, "div", "tale-page");
      portrait(el(page, "span", "tale-face"), portraits, { kind: "hero", id });
      const words = el(page, "div", "tale-words");
      el(words, "div", "", tale.before);
      el(words, "div", "tale-after", tale.after);
    },
  };
}
