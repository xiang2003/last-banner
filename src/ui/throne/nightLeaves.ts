import { CARD_IDS, CARDS, EDICT_IDS, EDICTS, THRONE, WATCH_NAMES, type CardId } from "../../content/throne";
import { EDICT_ICONS, THRONE_ICON } from "../../content/throneIcons";
import { MENU_ICONS } from "../../content/menuIcons";
import type { Session } from "../../game/Session";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, portrait } from "../art";
import { button, el } from "../dom";
import type { Leaf } from "../PausePages";
import { cardFace, cardWords, masterWords } from "./cardFace";

/** 牌組: what can come into the hand this night, and the master; the one that is tapped is told of. */
export function deckLeaf({ throne }: Session, portraits: PortraitSource): Leaf {
  let at: CardId | "master" = "mob";
  const write = (page: HTMLElement): boolean => {
    if (!throne.on) return false;
    const words = el(page, "div", "throne-deck-words");
    const row = el(page, "div", "throne-deck");
    const card = (id: CardId | "master", price: number, from: number) => {
      const early = throne.watch < from;
      const b = button(row, `throne-deck-card${id === at ? " on" : ""}${early ? " early" : ""}`, "", () => {
        at = id;
        page.replaceChildren();
        write(page);
      });
      const [name] = id === "master" ? masterWords(throne) : cardWords(throne, id);
      b.title = name;
      const face = el(b, "span", "throne-deck-face");
      if (id === "master") portrait(face, portraits, { kind: "enemy", id: throne.realm.master });
      else cardFace(face, id, throne.realm, portraits);
      el(b, "span", "throne-price", String(price));
    };
    const tonight = CARD_IDS.filter((id) => throne.hand.knows(id));
    if (at !== "master" && !tonight.includes(at)) at = tonight[0];
    for (const id of tonight) card(id, throne.price(id), CARDS[id].from);
    const { price, from } = THRONE.master;
    card("master", price, from);
    const [name, text] = at === "master" ? masterWords(throne) : cardWords(throne, at);
    el(words, "b", "", name);
    el(words, "span", "", text);
    if (at !== "master" && throne.watch < CARDS[at].from)
      el(words, "em", "", `${WATCH_NAMES[CARDS[at].from]}起才有`);
    return true;
  };
  return { name: "牌組", art: THRONE_ICON, write };
}

/** 魔令: what has been decreed this night. */
export function edictLeaf({ throne }: Session): Leaf {
  return {
    name: "魔令",
    art: MENU_ICONS.scroll,
    write: (page) => {
      const decreed = EDICT_IDS.filter((id) => throne.on && throne.edicts.has(id));
      for (const id of decreed) {
        const row = el(page, "div", "throne-decreed");
        row.append(artImage(EDICT_ICONS[id], "throne-decreed-icon"));
        el(row, "b", "", EDICTS[id].name);
        el(row, "span", "", EDICTS[id].text);
      }
      return decreed.length > 0;
    },
  };
}
