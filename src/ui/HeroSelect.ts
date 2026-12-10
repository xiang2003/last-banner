import { FACTIONS } from "../content/army";
import { unlockDef } from "../content/armory";
import { HERO_IDS, heroDef, type HeroId } from "../content/heroes";
import { WEAPONS } from "../content/upgrades";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import { button, el } from "./dom";

/**
 * Pick the hero for the next run. Locked heroes are shown with what unlocks them. ←/→ (or A/D, or
 * 1–5) move the choice, Enter sets out, Esc goes back. The pick is remembered in the save.
 */
export class HeroSelect {
  private readonly root: HTMLDivElement;
  private readonly grid: HTMLDivElement;
  private readonly startButton: HTMLButtonElement;
  private choice: HeroId;
  /** When the screen opened: the key that opened it (Enter on the title) must not also set out. */
  private openedAt = 0;
  /** Called whenever the highlighted hero changes (main swaps the model behind the menu). */
  onChoice?: (id: HeroId) => void;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly actions: { start: (id: HeroId) => void; back: () => void },
    private readonly sound?: SoundSink,
  ) {
    this.choice = progress.data.hero;
    this.root = el(parent, "div", "menu menu-heroes");
    const panel = el(this.root, "div", "camp-panel heroes-panel");
    const head = el(panel, "div", "camp-head");
    el(head, "div", "camp-title", "選擇英雄");
    el(head, "span", "ui-spacer");
    button(head, "menu-button", "返回", () => this.back(), "Esc");
    this.startButton = button(head, "menu-button primary", "出征", () => this.start(), "Enter");
    this.grid = el(panel, "div", "heroes-grid");
    const hint = el(panel, "div", "ui-modal-hint");
    el(hint, "span", "key", `←／→ 或 1–${HERO_IDS.length} 選擇　`);
    el(hint, "span", "", "英雄只移動，武器與特性自動發動");

    window.addEventListener("keydown", (e) => {
      if (!this.visible || e.timeStamp <= this.openedAt) return;
      if (e.code === "Enter") this.start();
      else if (e.code === "Escape") this.back();
      else if (e.code === "ArrowLeft" || e.code === "KeyA") this.step(-1);
      else if (e.code === "ArrowRight" || e.code === "KeyD") this.step(1);
      else if (/^Digit[1-9]$/.test(e.code)) {
        const id = HERO_IDS[Number(e.code.slice(5)) - 1];
        if (id) this.pick(id);
      }
    });
    this.hide();
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  show(): void {
    this.choice = this.progress.heroOpen(this.progress.data.hero) ? this.progress.data.hero : HERO_IDS[0];
    this.root.style.display = "flex";
    this.openedAt = performance.now();
    this.render();
    this.onChoice?.(this.choice);
  }

  hide(): void {
    this.root.style.display = "none";
  }

  private step(delta: number): void {
    const n = HERO_IDS.length;
    this.pick(HERO_IDS[(HERO_IDS.indexOf(this.choice) + delta + n) % n]);
  }

  private pick(id: HeroId): void {
    if (id === this.choice) return;
    this.choice = id;
    this.sound?.play("uiMove");
    this.progress.pickHero(id);
    this.render();
    this.onChoice?.(id);
  }

  private start(): void {
    if (!this.progress.heroOpen(this.choice)) return;
    this.sound?.play("uiPick");
    this.actions.start(this.choice);
  }

  private back(): void {
    this.sound?.play("uiMove");
    this.actions.back();
  }

  private render(): void {
    this.grid.replaceChildren();
    HERO_IDS.forEach((id, k) => this.card(id, k));
    this.startButton.disabled = !this.progress.heroOpen(this.choice);
  }

  private card(id: HeroId, index: number): void {
    const def = heroDef(id);
    const open = this.progress.heroOpen(id);
    const card = el(this.grid, "div", "camp-card hero-card");
    card.classList.toggle("on", id === this.choice);
    card.classList.toggle("locked", !open);
    card.addEventListener("click", () => this.pick(id));

    const head = el(card, "div", "camp-card-head");
    el(head, "span", "camp-card-name", def.name);
    el(head, "span", "camp-card-level", String(index + 1));
    el(card, "div", "hero-role", def.role);

    const stats = el(card, "div", "hero-stats");
    const stat = (label: string, value: string) => {
      const row = el(stats, "div", "hero-stat");
      el(row, "span", "hero-stat-label", label);
      el(row, "span", "hero-stat-value", value);
    };
    stat("生命", String(def.maxHp));
    stat("速度", def.speed.toFixed(1));
    stat("起手", WEAPONS[def.weapon].name);
    stat("徽章", FACTIONS[def.emblem].name);

    const trait = el(card, "div", "hero-trait");
    el(trait, "div", "hero-trait-name", def.trait.name);
    el(trait, "div", "camp-card-text", def.trait.text);

    if (!open && def.unlock) {
      const u = unlockDef(def.unlock);
      const where = this.progress.unlockOpen(def.unlock)
        ? `在營地以 ${u.cost} 戰功解鎖`
        : `${u.condition!.text}，再以 ${u.cost} 戰功解鎖`;
      el(card, "div", "camp-card-note hero-lock", where);
    }
  }
}
