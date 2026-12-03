import { WEAPONS } from "../content/upgrades";
import { describeOffer, type Offer } from "../game/progression";
import type { Session } from "../game/Session";

/** Seconds the death animation plays before the game-over panel appears. */
const GAME_OVER_DELAY = 1.4;

function clock(seconds: number): string {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function el<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  className: string,
  text = "",
): HTMLElementTagNameMap[K] {
  const e = parent.appendChild(document.createElement(tag));
  e.className = className;
  if (text) e.textContent = text;
  return e;
}

/**
 * The in-game overlay, drawn as DOM at full resolution over the pixel canvas so text stays sharp.
 * It reads the session every frame and only touches the DOM when a shown value changes.
 * Input: 1/2/3 or click picks a card; Enter, Space or click restarts after death.
 */
export class GameUi {
  private readonly root: HTMLDivElement;
  private readonly xpFill: HTMLDivElement;
  private readonly level: HTMLSpanElement;
  private readonly timer: HTMLSpanElement;
  private readonly kills: HTMLSpanElement;
  private readonly hpFill: HTMLDivElement;
  private readonly hpText: HTMLSpanElement;
  private readonly weapons: HTMLDivElement;
  private readonly levelUp: HTMLDivElement;
  private readonly cards: HTMLDivElement;
  private readonly gameOver: HTMLDivElement;
  private readonly summary: HTMLDivElement;
  private readonly shown = new Map<string, string>();
  private shownOffers: readonly Offer[] | null = null;

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
  ) {
    this.root = el(parent, "div", "ui");

    const top = el(this.root, "div", "ui-top");
    const xp = el(top, "div", "ui-xp");
    this.xpFill = el(xp, "div", "ui-xp-fill");
    this.level = el(xp, "span", "ui-xp-level");
    const row = el(top, "div", "ui-row");
    this.kills = el(row, "span", "ui-kills");
    this.timer = el(row, "span", "ui-timer");
    el(row, "span", "ui-spacer");

    const hp = el(this.root, "div", "ui-hp");
    this.hpFill = el(hp, "div", "ui-hp-fill");
    this.hpText = el(hp, "span", "ui-hp-text");
    this.weapons = el(this.root, "div", "ui-weapons");

    this.levelUp = el(this.root, "div", "ui-modal ui-levelup");
    el(this.levelUp, "div", "ui-modal-title", "升級！選擇一項");
    this.cards = el(this.levelUp, "div", "ui-cards");
    el(this.levelUp, "div", "ui-modal-hint", "按 1 / 2 / 3 或點擊");

    this.gameOver = el(this.root, "div", "ui-modal ui-gameover");
    el(this.gameOver, "div", "ui-modal-title", "陣亡");
    this.summary = el(this.gameOver, "div", "ui-summary");
    el(this.gameOver, "div", "ui-modal-hint", "按 Enter 或點擊重新開始");
    this.gameOver.addEventListener("click", () => this.restart());

    window.addEventListener("keydown", (e) => {
      if (this.session.state === "levelup" && ["Digit1", "Digit2", "Digit3"].includes(e.code)) {
        this.session.choose(Number(e.code.slice(-1)) - 1);
      } else if (this.session.state === "dead" && (e.code === "Enter" || e.code === "Space")) {
        this.restart();
      }
    });
  }

  update(): void {
    const s = this.session;
    this.xpFill.style.width = `${Math.min(1, s.xp.progress) * 100}%`;
    this.set(this.level, "level", `Lv ${s.xp.level}`);
    this.set(this.timer, "timer", clock(s.elapsed));
    this.set(this.kills, "kills", `擊殺 ${s.kills}`);

    const hero = s.hero;
    this.hpFill.style.width = `${(hero.hp / hero.maxHp) * 100}%`;
    this.set(this.hpText, "hp", `${Math.ceil(hero.hp)} / ${hero.maxHp}`);
    const weapons = [...s.weaponLevels()].map(([id, l]) => `${WEAPONS[id].name} ${l}`).join("　");
    this.set(this.weapons, "weapons", weapons);

    this.levelUp.style.display = s.state === "levelup" ? "flex" : "none";
    if (s.state === "levelup" && this.shownOffers !== s.offers) this.renderCards();

    const over = s.state === "dead" && s.deadFor >= GAME_OVER_DELAY;
    this.gameOver.style.display = over ? "flex" : "none";
    if (over) {
      this.set(this.summary, "summary", `存活 ${clock(s.elapsed)}　等級 ${s.xp.level}　擊殺 ${s.kills}`);
    }
  }

  private renderCards(): void {
    const s = this.session;
    this.shownOffers = s.offers;
    this.cards.replaceChildren();
    s.offers.forEach((offer, i) => {
      const d = describeOffer(offer);
      const card = el(this.cards, "button", "ui-card");
      el(card, "span", "ui-card-key", String(i + 1));
      el(card, "span", "ui-card-title", d.title);
      el(card, "span", "ui-card-tag", d.tag);
      el(card, "span", "ui-card-text", d.text);
      card.addEventListener("click", () => s.choose(i));
    });
  }

  private restart(): void {
    if (this.session.state === "dead" && this.session.deadFor >= GAME_OVER_DELAY) this.session.restart();
  }

  /** Write text only when it changed, to avoid needless layout work every frame. */
  private set(target: HTMLElement, key: string, text: string): void {
    if (this.shown.get(key) === text) return;
    this.shown.set(key, text);
    target.textContent = text;
  }
}
