import { MENU_ICONS } from "../../content/menuIcons";
import { RIFT_ICONS } from "../../content/riftIcons";
import { countText, RIFT_IDS, RIFTS, type RiftId } from "../../content/rifts";
import { RIFT_TALES } from "../../content/riftTales";
import type { Progress, RiftBest } from "../../meta/Progress";
import { artImage, chip } from "../art";
import { el } from "../dom";
import { heading } from "./parts";
import type { Exhibit } from "./Showcase";

/** The codex on 異界裂縫: every world the hero has been to, what to do there, and what is told of it. */
export function riftExhibits({ data }: Progress, unknown: (id: string, hint: string) => Exhibit): Exhibit[] {
  return RIFT_IDS.map((id) => {
    const best = data.rifts[id];
    return best ? riftTile(id, best) : unknown(`rift:${id}`, "出征途中，身旁的空氣會裂開一次，走進去看看");
  });
}

function riftTile(id: RiftId, { stars, score }: RiftBest): Exhibit {
  const { name, goal } = RIFTS[id];
  const tale = RIFT_TALES[id];
  const picture = (face: HTMLElement) => face.append(artImage(RIFT_ICONS[id], "camp-icon"));
  return {
    id: `rift:${id}`,
    name,
    picture: (face) => {
      picture(face);
      if (stars === 3) face.append(artImage(MENU_ICONS.tick, "camp-corner", "三顆星"));
    },
    describe: (panel) => {
      heading(panel, name, `異界裂縫・${"★".repeat(stars)}${"☆".repeat(3 - stars)}`, picture);
      const chips = el(panel, "div", "camp-chips");
      chip(chips, RIFT_ICONS[id], countText(id, score), "最好的一次");
      el(panel, "div", "camp-text", goal);
      if (tale) el(panel, "div", "camp-text riddle", `「${tale}」`);
    },
  };
}
