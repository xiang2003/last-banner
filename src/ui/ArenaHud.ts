import { FAVOUR, MASTERS, PRIZES, TIERS } from "../content/arena";
import { CROWD_ICON, PRIZE_ICONS, TIER_ICONS } from "../content/arenaIcons";
import { ENEMIES } from "../content/enemies";
import { WEAPONS } from "../content/upgrades";
import type { Gate } from "../game/arena/Arena";
import type { Session } from "../game/Session";
import { artImage } from "./art";
import { el } from "./dom";
import { iconImage } from "./LoadoutBar";

/** So long before one steps forward by himself the line under the gates' words begins to run out (s). */
const HURRY = 8;
/** What the shades did last is seen on their mask for so long (s). */
const SHOWS = 1.2;

/**
 * 鏡中擂台 on the HUD, in the place of the countdown: how much the shades like the hero, and a mark for
 * every round. While two wait at their gates, the one the hero walks up to is told of, and what they are for.
 */
export class ArenaHud {
  private readonly row: HTMLDivElement;
  private readonly favour: HTMLDivElement;
  private readonly marks: HTMLElement[];
  private readonly card: HTMLDivElement;
  private readonly words: HTMLDivElement;
  private readonly wait: HTMLDivElement;
  /** What the card tells of now. */
  private told: Gate | null | undefined;
  private shown = "";

  constructor(
    countdown: HTMLElement,
    private readonly session: Session,
  ) {
    const top = countdown.parentElement!;
    this.row = el(top, "div", "ring-row");
    this.favour = el(this.row, "div", "ring-favour");
    this.favour.title = "喝采：滿了，觀眾就會丟東西進來";
    this.favour.append(artImage(CROWD_ICON, "ring-mask", "喝采"));
    const rounds = el(this.row, "div", "ui-way ring-rounds");
    this.marks = TIERS.map((tier) => el(rounds, "i", tier === "self" ? "end" : tier));
    this.card = el(top, "div", "ring-gate");
    this.words = el(this.card, "div", "ring-gate-words");
    this.wait = el(this.card, "div", "ring-gate-wait");
    countdown.after(this.row, this.card);
  }

  update(): void {
    const { arena, time } = this.session;
    this.row.style.display = arena.inside ? "" : "none";
    const gates = arena.phase === "gates";
    this.card.style.display = gates ? "" : "none";
    if (!arena.inside) return;
    const { crowd } = arena;
    this.favour.style.setProperty("--share", `${Math.round((crowd.favour / FAVOUR.most) * 100)}%`);
    const mood = time - crowd.uproarAt < SHOWS ? crowd.uproar : "none";
    const bored = arena.fighting && crowd.favour <= 0 ? "bored" : "";
    const look = `ring-favour ${mood} ${bored}`;
    if (this.shown !== look) this.favour.className = this.shown = look;
    this.marks.forEach((mark, k) => {
      mark.classList.toggle("done", k < arena.won);
      mark.classList.toggle("on", k === arena.won && arena.phase !== "done");
    });
    if (!gates) {
      this.told = undefined;
      return;
    }
    const only = arena.gates.length === 1 ? arena.gates[0] : null;
    this.tell(only ?? arena.faced);
    this.wait.style.width = `${Math.min(1, arena.patience / HURRY) * 100}%`;
  }

  /** Who `gate` is, and what is to be won there (null: the hero has walked up to nobody yet). */
  private tell(gate: Gate | null): void {
    if (gate === this.told) return;
    this.told = gate;
    const { words } = this;
    words.replaceChildren();
    if (!gate) {
      el(words, "span", "ring-gate-hint", "走近一位對手，站上他面前的圓盤");
      return;
    }
    const who = el(words, "span", "ring-gate-who");
    if (gate.foes.length === 0) {
      const { holder, holderName } = this.session.arena;
      who.append(artImage(TIER_ICONS.self, "chip-icon"));
      el(who, "b", "", holderName);
      for (const id of holder.arms) who.append(iconImage(`w:${id}`, "rival-arm", WEAPONS[id].name));
      return;
    }
    gate.foes.forEach((id) => {
      const one = el(who, "span", "ring-gate-foe");
      one.append(artImage(TIER_ICONS[MASTERS.includes(id) ? "master" : "minor"], "chip-icon"));
      el(one, "b", "", ENEMIES[id].name);
    });
    if (!gate.prize) return;
    const { name, text } = PRIZES[gate.prize];
    const prize = el(words, "span", "ring-gate-prize");
    prize.append(artImage(PRIZE_ICONS[gate.prize], "chip-icon", name));
    el(prize, "b", "", name);
    el(prize, "span", "", text);
  }
}
