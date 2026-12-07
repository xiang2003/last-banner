import { ARMY, FACTIONS, FORMATIONS } from "../content/army";
import { WEAPONS } from "../content/upgrades";
import type { Soldier } from "../game/army/Soldier";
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
 * Input: 1/2/3 or click picks a card; Enter, Space or click restarts after death; the formation
 * button (or Space, handled by main) switches formation.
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
  private readonly armyList: HTMLDivElement;
  private readonly synergies: HTMLDivElement;
  private readonly formation: HTMLButtonElement;
  private armyRows: { soldier: Soldier; fill: HTMLDivElement; status: HTMLSpanElement }[] = [];
  private armyKey = "";
  private readonly levelUp: HTMLDivElement;
  private readonly cards: HTMLDivElement;
  private readonly levelUpTitle: HTMLDivElement;
  private readonly levelUpHint: HTMLDivElement;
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

    const army = el(this.root, "div", "ui-army");
    this.synergies = el(army, "div", "ui-synergies");
    this.armyList = el(army, "div", "ui-army-list");
    this.formation = el(this.root, "button", "ui-formation");
    this.formation.addEventListener("click", () => this.session.toggleFormation());
    // Never take focus: Space already switches formation, and a focused button would switch twice.
    this.formation.tabIndex = -1;
    this.formation.addEventListener("mousedown", (e) => e.preventDefault());

    this.levelUp = el(this.root, "div", "ui-modal ui-levelup");
    this.levelUpTitle = el(this.levelUp, "div", "ui-modal-title");
    this.cards = el(this.levelUp, "div", "ui-cards");
    this.levelUpHint = el(this.levelUp, "div", "ui-modal-hint");

    this.gameOver = el(this.root, "div", "ui-modal ui-gameover");
    el(this.gameOver, "div", "ui-modal-title", "陣亡");
    this.summary = el(this.gameOver, "div", "ui-summary");
    el(this.gameOver, "div", "ui-modal-hint", "按 Enter 或點擊重新開始");
    this.gameOver.addEventListener("click", () => this.restart());

    window.addEventListener("keydown", (e) => {
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (this.session.state === "levelup" && digit) {
        this.session.choose(Number(digit[1]) - 1);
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

    this.updateArmy();

    this.levelUp.style.display = s.state === "levelup" ? "flex" : "none";
    if (s.state === "levelup" && this.shownOffers !== s.offers) this.renderCards();

    const over = s.state === "dead" && s.deadFor >= GAME_OVER_DELAY;
    this.gameOver.style.display = over ? "flex" : "none";
    if (over) {
      this.set(this.summary, "summary", `存活 ${clock(s.elapsed)}　等級 ${s.xp.level}　擊殺 ${s.kills}`);
    }
  }

  private updateArmy(): void {
    const army = this.session.army;
    const key = army.list.map((x) => `${x.uid}:${x.star}`).join(",");
    if (key !== this.armyKey) {
      this.armyKey = key;
      this.armyList.replaceChildren();
      this.armyRows = army.list.map((soldier) => {
        const row = el(this.armyList, "div", "ui-soldier");
        el(row, "span", "ui-soldier-name", `${soldier.def.name}${"★".repeat(soldier.star)}`);
        const bar = el(row, "div", "ui-soldier-hp");
        const fill = el(bar, "div", "ui-soldier-hp-fill");
        const status = el(row, "span", "ui-soldier-status");
        return { soldier, fill, status };
      });
    }
    const now = this.session.time;
    for (const r of this.armyRows) {
      const { soldier } = r;
      r.fill.style.width = `${(soldier.hp / soldier.maxHp) * 100}%`;
      const left = Math.ceil(ARMY.bannerTime - (now - soldier.fallenAt));
      const status = soldier.fallen ? `殘旗 ${Math.max(0, left)}s` : soldier.shield > 0 ? "護盾" : "";
      if (r.status.textContent !== status) r.status.textContent = status;
      r.status.classList.toggle("fallen", soldier.fallen);
    }

    const synergy = army
      .synergies()
      .map(({ faction, count, tier }) => {
        const def = FACTIONS[faction];
        const next = def.tiers[tier]?.count ?? def.tiers.at(-1)!.count;
        return `${tier > 0 ? "◆" : "◇"} ${def.name} ${count}/${next}`;
      })
      .join("　");
    this.set(this.synergies, "synergies", army.list.length > 0 ? synergy : "");
    this.set(this.formation, "formation", `陣形：${FORMATIONS[army.formation].name}`);
    this.formation.classList.toggle("spread", army.formation === "spread");
  }

  private renderCards(): void {
    const s = this.session;
    this.shownOffers = s.offers;
    const recruit = s.draft === "recruit";
    this.levelUpTitle.textContent = recruit ? "招募！選擇一名兵種" : "升級！選擇一項";
    this.levelUp.classList.toggle("recruit", recruit);
    const keys = s.offers.map((_, i) => i + 1).join(" / ");
    this.levelUpHint.textContent = `按 ${keys} 或點擊`;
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
