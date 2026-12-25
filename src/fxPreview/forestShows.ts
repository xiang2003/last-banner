import { ENEMIES } from "../content/enemies";
import type { Show } from "./shows";

/** 千年古森's crowd, besides the attacks everybody has a card for (shows.ts): what they do for one another. */
export const FOREST_CROWD_SHOWS: readonly Show[] = [
  {
    id: "foe-leafSeer-ward",
    name: `${ENEMIES.leafSeer.name}・護葉`,
    text: "三片葉子繞著同伴，每片替牠擋下一擊；先斬葉語者，葉子便落。",
    foe: "leafSeer",
    weapon: { id: "whirl" },
    crowd: 5,
  },
  {
    id: "foe-treeling-grows",
    name: `${ENEMIES.treeling.name}・扎根`,
    text: "放著不管二十秒，樹苗會扎根長成大樹；倒下的地方留下荊棘，誰踏進去都走不快。",
    foe: "treeling",
    crowd: 0,
  },
];
