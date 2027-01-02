import { MENU_ICONS } from "../../content/menuIcons";
import { ARRAYS, TACTICS } from "../../content/sand";
import { LINEUP_ICON, TACTIC_ICONS } from "../../content/sandIcons";
import type { Session } from "../../game/Session";
import { artImage } from "../art";
import { button, el } from "../dom";
import type { Leaf } from "../PausePages";
import { arrayArt } from "./arrayArt";

/** 十陣圖: the ten of them from above, those one has broken lit; the one that is tapped is told of. */
export function arraysLeaf({ sand }: Session): Leaf {
  let at: number | null = null;
  const write = (page: HTMLElement): boolean => {
    if (!sand.on) return false;
    const now = at ?? sand.wave - 1;
    const words = el(page, "div", "throne-deck-words");
    el(words, "b", "", ARRAYS[now].name);
    el(words, "span", "", ARRAYS[now].hint);
    const row = el(page, "div", "sand-arrays");
    ARRAYS.forEach(({ id, name }, k) => {
      const state = k < sand.wave - 1 ? " won" : k === sand.wave - 1 ? " next" : "";
      const b = button(row, `sand-array${state}${k === now ? " on" : ""}`, "", () => {
        at = k;
        page.replaceChildren();
        write(page);
      });
      b.title = name;
      b.append(artImage(arrayArt(id), "sand-array-art", name));
    });
    return true;
  };
  return { name: "十陣圖", art: LINEUP_ICON, write };
}

/** 計策: what has been taken at this table. */
export function tacticsLeaf({ sand }: Session): Leaf {
  return {
    name: "計策",
    art: MENU_ICONS.scroll,
    write: (page) => {
      if (!sand.on) return false;
      for (const id of sand.tactics) {
        const row = el(page, "div", "throne-decreed");
        row.append(artImage(TACTIC_ICONS[id], "throne-decreed-icon"));
        el(row, "b", "", TACTICS[id].name);
        el(row, "span", "", TACTICS[id].text);
      }
      return sand.tactics.length > 0;
    },
  };
}
