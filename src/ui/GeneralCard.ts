import { GENERAL_ICONS } from "../content/generalIcons";
import { GENERAL, generalName, GENERALS, type GeneralId } from "../content/generals";
import type { Challenge } from "../game/generals/Challenge";
import type { Generals } from "../game/generals/Generals";
import type { PortraitSource } from "../render/Portraits";
import { artImage, portrait } from "./art";
import { el } from "./dom";

/** The card is there while the hero is this near to him (m). */
const NEAR = 5.5;

/**
 * 降將: who kneels there and what he would bring, while the hero is near enough to choose. A picture, a
 * name and two lines; whoever is far away sees only his flag.
 */
export class GeneralCard {
  readonly root: HTMLDivElement;
  private readonly face: HTMLSpanElement;
  private readonly words: HTMLDivElement;
  private readonly fill: HTMLDivElement;
  private shown = "";
  /** Out of sight: has the likeness of whoever comes next painted before it is needed. */
  private readonly next = document.createElement("img");

  constructor(
    parent: HTMLElement,
    private readonly portraits: PortraitSource,
  ) {
    this.root = el(parent, "div", "general-card");
    this.face = el(this.root, "span", "general-face");
    this.words = el(this.root, "div", "general-words");
    this.fill = el(el(this.root, "div", "general-pledge"), "div", "general-pledge-fill");
    this.root.style.display = "none";
  }

  update(generals: Generals, challenge: Challenge, playing: boolean): void {
    if (challenge.phase === "coming" && this.next.dataset.for !== challenge.id) {
      this.next.dataset.for = challenge.id;
      this.portraits.paint(this.next, { kind: "enemy", id: challenge.id });
    }
    const { offer, id, hero } = generals;
    const near =
      playing && offer !== null && Math.hypot(offer.x - hero.position.x, offer.z - hero.position.z) <= NEAR;
    const key = near ? `${offer.id}:${id}` : "";
    if (key !== this.shown) {
      this.shown = key;
      this.root.style.display = near ? "" : "none";
      if (near) this.fillIn(offer.id, id, generals.served.length);
    }
    if (near) this.fill.style.width = `${Math.min(1, offer.pledge) * 100}%`;
  }

  private fillIn(id: GeneralId, serving: GeneralId | null, served: number): void {
    const { creed, text, move, moveText } = GENERALS[id];
    this.face.replaceChildren();
    portrait(this.face, this.portraits, { kind: "enemy", id }, "ui-soldier-icon");
    this.words.replaceChildren();
    const title = el(this.words, "div", "general-name");
    el(title, "b", "", generalName(id));
    if (serving) {
      el(title, "span", "general-tag", serving === id ? "晉升" : `換下${generalName(serving)}`);
      // Whoever comes after others is worth more.
      el(title, "span", "general-rank", "◆".repeat(Math.min(GENERAL.ranks, served + 1)));
    }
    const line = el(this.words, "div", "general-creed");
    line.append(artImage(GENERAL_ICONS[id], "general-icon"));
    el(line, "b", "", creed);
    el(line, "span", "", text);
    const blow = el(this.words, "div", "general-move");
    el(blow, "b", "", move);
    el(blow, "span", "", moveText);
  }
}
