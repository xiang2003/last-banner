import { THRONE, WATCH_NAMES, type CardId } from "../../content/throne";
import { POWER_ICON, THRONE_ICON } from "../../content/throneIcons";
import type { SoundSink } from "../../feel/Feel";
import type { Aim, Held } from "../../game/throne/Aim";
import type { Throne } from "../../game/throne/Throne";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, portrait } from "../art";
import { el } from "../dom";
import { cardFace, cardWords, masterWords } from "./cardFace";

/** What cannot be put down just now, and why, in a few words. */
const WHY = {
  gone: "",
  power: "魔氣還不夠",
  scheme: "一次只能用一條計",
  crowd: "場上擠不下了",
  snares: "陷坑最多四個",
} as const;

interface CardView {
  root: HTMLElement;
  face: HTMLElement;
  price: HTMLElement;
  short: HTMLElement;
  id: CardId | null | undefined;
  /** What stands on it now. */
  look: string;
}

/**
 * 換你當魔王, at the bottom: the vessel with the 魔氣, the hand, and at its end the master's own seat. A card
 * shows whom it sends and what it costs, nothing else; only the one that is held is told of.
 */
export class Court {
  readonly root: HTMLDivElement;
  /** Told of a press on a card (or the seat) and what the finger does after it. */
  onGrab: ((what: Held, e: PointerEvent) => void) | null = null;
  private readonly told: HTMLDivElement;
  private readonly vessel: HTMLDivElement;
  private readonly power: HTMLSpanElement;
  private readonly drops: HTMLElement[] = [];
  private readonly row: HTMLDivElement;
  private readonly cards: CardView[];
  private readonly seat: CardView;
  private readonly stays: HTMLElement;
  private readonly key = new Map<HTMLElement, string>();
  private refused = 0;
  /** The land whose people stand on the cards. */
  private realm: Throne["realm"] | null = null;
  /** Under the mouse, if something is. */
  private over: Held | null = null;

  constructor(
    parent: HTMLElement,
    private readonly throne: Throne,
    private readonly aim: Aim,
    private readonly portraits: PortraitSource,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "throne-court");
    this.told = el(this.root, "div", "throne-told");
    this.vessel = el(this.root, "div", "throne-vessel");
    this.vessel.title = "魔氣：會自己流進來，英雄受傷也會多得一些";
    this.vessel.append(artImage(POWER_ICON, "throne-drop", "魔氣"));
    this.power = el(this.vessel, "span", "throne-power");
    this.row = el(this.root, "div", "throne-hand");
    this.cards = Array.from({ length: THRONE.hand }, (_, k) => this.card(k, String(k + 1)));
    this.seat = this.card("master", "6");
    this.seat.root.classList.add("throne-seat");
    this.stays = el(this.seat.root, "span", "throne-stays");
  }

  private card(what: Held, key: string): CardView {
    const root = el(this.row, "div", "throne-card");
    root.setAttribute("role", "button");
    const face = el(root, "span", "throne-card-face");
    const short = el(root, "span", "throne-short");
    const price = el(root, "span", "throne-price");
    const label = el(root, "span", "throne-key key", key);
    if (what === "master") label.dataset.pad = "Y";
    root.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.onGrab?.(what, e);
    });
    root.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") this.over = what;
    });
    root.addEventListener("pointerleave", () => {
      if (this.over === what) this.over = null;
    });
    return { root, face, price, short, id: undefined, look: "" };
  }

  /** Whether (x, y) on the screen is on the hand, and not on the field. */
  covers(x: number, y: number): boolean {
    const box = this.row.getBoundingClientRect();
    return y >= box.top && x >= box.left && x <= box.right;
  }

  update(now: number): void {
    const { throne, aim } = this;
    if (this.realm !== throne.realm) {
      this.realm = throne.realm;
      for (const view of [...this.cards, this.seat]) view.id = undefined;
      this.key.clear();
    }
    this.fillVessel();
    this.cards.forEach((view, k) => this.show(view, k));
    this.showSeat(now);
    this.tell(aim.held ?? this.over);
    if (this.refused !== aim.refused) {
      this.refused = aim.refused;
      const { held } = aim;
      const view = held === "master" ? this.seat : held === null ? null : this.cards[held];
      if (view) restart(view.root, "refused");
      restart(this.vessel, "refused");
      this.sound?.play("uiPause");
    }
  }

  /** So many drops as the vessel holds, the last of them as full as it is. */
  private fillVessel(): void {
    const { power, vessel } = this.throne;
    if (this.drops.length !== vessel) {
      for (const drop of this.drops.splice(0)) drop.parentElement!.remove();
      for (let k = 0; k < vessel; k++) this.drops.push(el(el(this.vessel, "i", ""), "b", ""));
      this.vessel.append(this.power);
    }
    this.drops.forEach((drop, k) => {
      const share = Math.min(1, Math.max(0, power - k));
      drop.style.width = `${Math.round(share * 100)}%`;
      drop.classList.toggle("full", share >= 1);
    });
    this.set(this.power, String(Math.floor(power)));
    this.vessel.classList.toggle("brim", power >= vessel);
  }

  private show(view: CardView, slot: number): void {
    const { throne, aim } = this;
    const id = throne.hand.slots[slot] ?? null;
    if (view.id !== id) {
      view.id = id;
      view.face.replaceChildren();
      if (id) {
        cardFace(view.face, id, throne.realm, this.portraits);
        restart(view.face, "dealt");
      }
    }
    if (!id) {
      this.dress(view, "throne-card empty");
      view.root.style.setProperty("--comes", String(throne.hand.arrives(slot)));
      return;
    }
    const why = throne.barred(slot);
    const price = throne.price(id);
    this.set(view.price, String(price));
    const lacks = Math.max(0, 1 - throne.power / price);
    view.short.style.height = `${why === null ? 0 : why === "power" ? lacks * 100 : 100}%`;
    const held = aim.held === slot ? " held" : "";
    this.dress(view, `throne-card ${why === null ? "ready" : "barred"}${held}`);
  }

  private dress(view: CardView, look: string): void {
    if (view.look !== look) view.root.className = view.look = look;
  }

  /** The master's own: shut until his watch, and while he is out it runs down. */
  private showSeat(now: number): void {
    const { throne, aim, seat } = this;
    const { from, price, stays } = THRONE.master;
    if (seat.id === undefined) {
      seat.id = null;
      seat.face.replaceChildren();
      portrait(seat.face, this.portraits, { kind: "enemy", id: throne.realm.master });
      seat.root.append(artImage(THRONE_ICON, "throne-chair"));
    }
    const { master, called, watch } = throne;
    const early = watch < from;
    const state = master ? "out" : called ? "gone" : early ? "early" : throne.ready ? "ready" : "barred";
    const held = aim.held === "master" ? " held" : "";
    this.dress(seat, `throne-card throne-seat ${state}${held}`);
    this.set(seat.price, String(price));
    const lacks = state === "barred" ? Math.max(0, 1 - throne.power / price) : 0;
    seat.short.style.height = `${early ? 100 : lacks * 100}%`;
    this.set(this.stays, early ? WATCH_NAMES[from] : "");
    if (!master) return;
    const { swarm } = throne;
    const i = swarm.indexOf(master.uid);
    seat.root.style.setProperty("--stays", String(Math.max(0, (master.until - now) / stays)));
    seat.root.style.setProperty("--life", String(i < 0 ? 0 : swarm.hp[i] / swarm.maxHp[i]));
  }

  /** What the card in question does, in a line or two. */
  private tell(what: Held | null): void {
    const { throne } = this;
    let words = "";
    if (what === "master") words = masterWords(throne).join("|");
    else if (what !== null) {
      const id = throne.hand.slots[what];
      if (id) {
        const why = throne.barred(what);
        words = [...cardWords(throne, id), why && why !== "power" ? WHY[why] : ""].join("|");
      }
    }
    if (this.key.get(this.told) === words) return;
    this.key.set(this.told, words);
    this.told.replaceChildren();
    this.told.classList.toggle("shown", words !== "");
    const [title, line, why] = words.split("|");
    if (!title) return;
    el(this.told, "b", "", title);
    el(this.told, "span", "", line);
    if (why) el(this.told, "em", "", why);
  }

  private set(target: HTMLElement, text: string): void {
    if (this.key.get(target) === text) return;
    this.key.set(target, text);
    target.textContent = text;
  }
}

/** Play the animation of `className` from its beginning. */
function restart(e: HTMLElement, className: string): void {
  e.classList.remove(className);
  void e.offsetWidth;
  e.classList.add(className);
}
