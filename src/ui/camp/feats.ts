import { ACHIEVEMENTS, type Achievement } from "../../content/achievements";
import { MENU_ICONS } from "../../content/menuIcons";
import type { Progress } from "../../meta/Progress";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, chip, portrait } from "../art";
import { el } from "../dom";
import { finished, gauge, heading } from "./parts";
import type { Exhibit, Shelf } from "./Showcase";

/** 成就: those reached stand in colour, the others in grey with how far along they are. */
export function achievementShelves(progress: Progress, portraits: PortraitSource): Shelf[] {
  const have = new Set(progress.data.achievements);
  const exhibits = ACHIEVEMENTS.map((a) => tile(a, have.has(a.id), progress, portraits));
  return [{ title: "已達成", count: `${have.size} / ${ACHIEVEMENTS.length}`, exhibits }];
}

function tile(a: Achievement, done: boolean, { data }: Progress, portraits: PortraitSource): Exhibit {
  const at = done ? a.goal : a.count(data, null);
  const { art } = a;
  const picture = (face: HTMLElement) => {
    if ("enemy" in art) portrait(face, portraits, { kind: "enemy", id: art.enemy });
    else face.append(artImage(art, "camp-icon"));
  };
  return {
    id: a.id,
    name: a.name,
    look: done ? "done" : "undone",
    picture: (face) => {
      picture(face);
      if (done) face.append(artImage(MENU_ICONS.tick, "camp-corner", "已達成"));
      else if (at > 0) gauge(face, at, a.goal, false);
    },
    describe: (panel) => {
      const words = heading(panel, a.name, "", picture);
      chip(words, MENU_ICONS.medal, `+${a.merit}`, "達成時得到的戰功");
      el(panel, "div", "camp-text", a.text);
      if (done) finished(panel, "已達成");
      else if (a.goal > 1) gauge(panel, at, a.goal);
    },
  };
}
