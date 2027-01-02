import { SPOTS } from "../../content/campGround";
import { HEROES } from "../../content/heroes";
import { POSTS } from "../../content/raid";
import { RAID_ICON } from "../../content/raidIcons";
import type { Session } from "../../game/Session";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, pips, portrait } from "../art";
import { button, el } from "../dom";
import type { Leaf } from "../PausePages";

/** 營地: every place, how it stands and how far it has come; the one that is tapped is told of. */
export function raidLeaf({ raid }: Session, portraits: PortraitSource): Leaf {
  let at = 0;
  const write = (page: HTMLElement): boolean => {
    if (!raid.on) return false;
    const there = raid.posts.filter((p) => p.there);
    const now = there[Math.min(at, there.length - 1)];
    const words = el(page, "div", "throne-deck-words");
    if (now) {
      const { place, name, does, text } = POSTS[now.id!];
      el(words, "b", "", `${place}　${name}・${does}`);
      el(words, "span", "", now.stands ? text : `倒下了：${text}`);
    }
    const row = el(page, "div", "raid-camp");
    there.forEach((p, k) => {
      const b = button(row, `raid-camp-one${p === now ? " on" : ""}${p.stands ? "" : " lost"}`, "", () => {
        at = k;
        page.replaceChildren();
        write(page);
      });
      b.title = POSTS[p.id!].place;
      b.append(artImage(SPOTS[p.id!].art, "raid-camp-art", POSTS[p.id!].place));
      pips(b, raid.card.posts[p.id!] ?? 1, 3);
    });
    const guards = el(page, "div", "raid-guards");
    for (const g of raid.guards.list) {
      const one = el(guards, "span", g.up ? "raid-guard" : "raid-guard down");
      one.title = HEROES[g.id].name;
      portrait(one, portraits, { kind: "hero", id: g.id });
      el(el(one, "span", "raid-bar"), "span", "raid-bar-fill").style.width = `${Math.round(g.hp * 100)}%`;
    }
    return true;
  };
  return { name: "營地", art: RAID_ICON, write };
}
