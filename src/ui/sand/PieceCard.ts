import { SOLDIERS, STAR_TRAITS, synergyDef, type SoldierDef, type SoldierId } from "../../content/army";
import { HEROES } from "../../content/heroes";
import { WEAPON_ICONS } from "../../content/loadoutIcons";
import { SAND, SEATS } from "../../content/sand";
import { COIN_ICON } from "../../content/sandIcons";
import { WEAPONS } from "../../content/upgrades";
import { HERO } from "../../game/sand/Board";
import { describeOffer } from "../../game/progression";
import type { Session } from "../../game/Session";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, portrait } from "../art";
import { button, el } from "../dom";
import { synergyIcon } from "../SynergyPanel";

/** Who is looked at: one's own (their uid, or HERO), or somebody at the market. */
export type Looked = { uid: number } | { type: SoldierId };

/** Whoever is looked at while one plans: who it is, what it does, and what it is worth at the market. */
export class PieceCard {
  private readonly root: HTMLDivElement;

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
    private readonly portraits: PortraitSource,
    private readonly sell: () => void,
  ) {
    this.root = el(parent, "div", "sand-card");
  }

  show(who: Looked | null): void {
    const { root, session, portraits } = this;
    root.replaceChildren();
    root.classList.toggle("shown", who !== null);
    if (who === null) return;
    if ("uid" in who && who.uid === HERO) {
      const { heroId } = session;
      delete root.dataset.faction;
      portrait(el(root, "div", "sand-card-face"), portraits, { kind: "hero", id: heroId });
      const words = el(root, "div", "sand-card-words");
      el(words, "b", "", HEROES[heroId].name);
      const trait = el(words, "span", "sand-card-text");
      el(trait, "i", "", `${HEROES[heroId].trait.name}　`);
      trait.append(SEATS[heroId].text);
      const arms = el(words, "div", "sand-card-arms");
      for (const [id, level] of session.weaponLevels()) {
        const one = el(arms, "span", "");
        one.append(artImage(WEAPON_ICONS[id], "sand-card-arm", WEAPONS[id].name));
        one.title = WEAPONS[id].name;
        el(one, "span", "", `Lv ${level}`);
      }
      return;
    }
    const own = "uid" in who ? session.sand.board.get(who.uid) : undefined;
    const type = "type" in who ? who.type : own?.type;
    if (!type) return;
    const star = own?.star ?? 1;
    const def: SoldierDef = SOLDIERS[type];
    root.dataset.faction = def.faction;
    portrait(el(root, "div", "sand-card-face"), portraits, { kind: "soldier", id: type, star });
    const words = el(root, "div", "sand-card-words");
    el(words, "b", "", def.name);
    el(words, "span", "sand-card-stars", "★".repeat(star));
    const bonds = el(words, "div", "sand-card-bonds");
    for (const id of [def.faction, def.class] as const) {
      const one = el(bonds, "span", "");
      one.append(synergyIcon(id, "sand-bond"));
      el(one, "span", "", synergyDef(id).name);
    }
    const { text } = describeOffer({ kind: "recruit", id: type, star: 1, isNew: false });
    el(words, "span", "sand-card-text", text);
    STAR_TRAITS[type].forEach((trait, k) => {
      const line = el(words, "span", star >= k + 2 ? "sand-card-trait on" : "sand-card-trait");
      el(line, "i", "", "★".repeat(k + 2));
      line.append(`${trait.name}：${trait.text}`);
    });
    if (!own) return;
    const b = button(root, "sand-sell", "賣掉 ", () => this.sell());
    b.append(artImage(COIN_ICON, "sand-coin"), String(session.sand.board.worthOf(own)));
    b.title = `賣掉（E）；也可以把他拖到市集上。一名 ★1 賣 ${SAND.worth} 枚`;
  }
}
