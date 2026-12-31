import { SCENE_ICONS } from "../../content/fateIcons";
import { SCENE_IDS, sceneDef, type SceneId } from "../../content/fates";
import { MENU_ICONS } from "../../content/menuIcons";
import type { Progress } from "../../meta/Progress";
import { artImage } from "../art";
import { el } from "../dom";
import { wayRow } from "../fateCard";
import { heading } from "./parts";
import type { Exhibit } from "./Showcase";

/** The codex on 奇遇: whom one has met on a march, what one did about it, and what came of that. */
export function fateExhibits({ data }: Progress, unknown: (id: string, hint: string) => Exhibit): Exhibit[] {
  const taken = new Set(data.fates);
  return SCENE_IDS.map((id) => {
    const done = sceneDef(id).choices.filter((choice) => taken.has(`${id}/${choice.id}`));
    return done.length > 0 ? fateTile(id, done) : unknown(`fate:${id}`, "遠征的輿圖上有幾個問號，走過去看看");
  });
}

function fateTile(id: SceneId, done: ReturnType<typeof sceneDef>["choices"]): Exhibit {
  const { name, text, choices } = sceneDef(id);
  const left = choices.length - done.length;
  const picture = (face: HTMLElement) => face.append(artImage(SCENE_ICONS[id], "camp-icon"));
  return {
    id: `fate:${id}`,
    name,
    picture: (face) => {
      picture(face);
      if (left === 0) face.append(artImage(MENU_ICONS.tick, "camp-corner", "每一種做法都試過"));
    },
    describe: (panel) => {
      heading(panel, name, "路上奇遇", picture);
      el(panel, "div", "camp-text", text);
      for (const choice of done) wayRow(panel, id, choice);
      if (left > 0) el(panel, "div", "camp-text riddle", `還有 ${left} 種做法沒試過`);
    },
  };
}
