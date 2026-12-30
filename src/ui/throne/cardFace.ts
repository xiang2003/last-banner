import { ENEMIES } from "../../content/enemies";
import {
  CARDS,
  LAND_ARTS,
  THRONE,
  WATCH_NAMES,
  type CardId,
  type HostDef,
  type RoleId,
} from "../../content/throne";
import { ART_ICONS, CARD_ICONS } from "../../content/throneIcons";
import type { Throne } from "../../game/throne/Throne";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, portrait } from "../art";

/** Whom or what card `id` shows, in the land of `realm`. */
export function cardFace(face: HTMLElement, id: CardId, realm: HostDef, portraits: PortraitSource): void {
  if (CARDS[id].band) portrait(face, portraits, { kind: "enemy", id: realm.roles[id as RoleId] });
  else if (id === "art") face.append(artImage(ART_ICONS[realm.art], "throne-card-icon"));
  else face.append(artImage(CARD_ICONS[id as keyof typeof CARD_ICONS], "throne-card-icon"));
}

/** What card `id` is called now, and what it does. */
export function cardWords(throne: Throne, id: CardId): [name: string, text: string] {
  const { art, roles, words } = throne.realm;
  if (id === "art") return [LAND_ARTS[art].name, LAND_ARTS[art].text];
  const { name, text, band } = CARDS[id];
  if (!band) return [name, text];
  const role = id as RoleId;
  const n = throne.people(role);
  return [`${ENEMIES[roles[role]].name}${n > 1 ? ` ×${n}` : ""}`, `${name}。${words?.[role] ?? text}`];
}

/** The same for the master himself, who comes once a night. */
export function masterWords(throne: Throne): [name: string, text: string] {
  const { from, stays } = THRONE.master;
  const early = throne.watch < from ? `，${WATCH_NAMES[from]}起` : "";
  return [
    ENEMIES[throne.realm.master].name,
    throne.master
      ? "方向鍵或拖曳場面，帶他走"
      : throne.called
        ? "今晚已經出去過了"
        : `親自上場 ${stays} 秒，由你帶著走。一夜一次${early}`,
  ];
}
