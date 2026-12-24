import { FESTIVAL_ICONS } from "../../content/festivalIcons";
import { FESTIVAL_IDS, FESTIVALS, type FestivalId } from "../../content/festivals";
import { daysUntil, today } from "../../game/camp/calendar";
import { artImage } from "../art";
import { button, el } from "../dom";
import { tally, unknown } from "./codex";
import { finished, heading } from "./parts";
import type { Shop } from "./shop";
import type { Exhibit, Shelf } from "./Showcase";

/** When it is kept, and how long until then. */
function when(id: FestivalId): string {
  const days = daysUntil(id, today());
  const { text } = FESTIVALS[id].when;
  return days === null ? text : days === 0 ? `${text}・就是現在` : `${text}・還有 ${days} 天`;
}

/** 時節: the festivals of the year. The camp can keep the dress of one that has been seen. */
export function seasonShelves(shop: Shop): Shelf[] {
  const { seen } = shop.progress.data.festivals;
  const exhibits = FESTIVAL_IDS.map((id) =>
    seen.includes(id) ? festival(shop, id) : unknown(`festival:${id}`, `${when(id)}，回營地看看`),
  );
  return [{ title: "時節", count: tally(exhibits), exhibits }];
}

function festival({ progress, buy }: Shop, id: FestivalId): Exhibit {
  const { name, text } = FESTIVALS[id];
  const kept = progress.data.festivals.dress === id;
  const picture = (face: HTMLElement) => face.append(artImage(FESTIVAL_ICONS[id], "camp-icon"));
  return {
    id: `festival:${id}`,
    name,
    look: kept ? "along" : "",
    picture,
    describe: (panel) => {
      heading(panel, name, when(id), picture);
      el(panel, "div", "camp-text", text);
      if (kept) finished(panel, "平常的日子也這樣佈置");
      const look = kept ? "menu-button camp-buy" : "menu-button primary camp-buy";
      button(panel, look, kept ? "收起佈置" : "平常也這樣佈置", () =>
        buy(() => progress.dressCamp(kept ? null : id)),
      );
    },
  };
}
