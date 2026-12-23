import { ENEMIES } from "../content/enemies";
import { RANKS, RANK_MERIT } from "../content/ranks";
import { HEROES } from "../content/heroes";
import { STAGE_IDS, stageDef, type StageId } from "../content/stages";
import { TOWER } from "../content/tower";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import { button, el, keyLabel } from "./dom";
import { bannerWaiting } from "./legacyUi";

/**
 * Pick the battlefield, after the hero. Locked stages are shown with what opens them. ←/→ (or A/D,
 * or 1–9) move the choice, E toggles endless mode and R the banner rank (on a stage already won), Enter sets out, Esc
 * goes back to the heroes. The picks are remembered.
 */
export class StageSelect {
  private readonly root: HTMLDivElement;
  private readonly grid: HTMLDivElement;
  private readonly startButton: HTMLButtonElement;
  private choice: StageId;
  private endless: boolean;
  private rank: number;
  /** When the screen opened: the Enter that opened it must not also set out. */
  private openedAt = 0;
  /** Called whenever the highlighted stage or mode changes (main starts loading its enemies). */
  onChoice?: (id: StageId, endless: boolean) => void;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly actions: {
      start: (id: StageId, endless: boolean, rank: number) => void;
      back: () => void;
    },
    private readonly sound?: SoundSink,
  ) {
    this.choice = progress.data.stage;
    this.endless = progress.data.endless;
    this.rank = progress.data.rank;
    this.root = el(parent, "div", "menu menu-stages");
    const panel = el(this.root, "div", "camp-panel stages-panel");
    const head = el(panel, "div", "camp-head");
    el(head, "div", "camp-title", "選擇戰場");
    el(head, "span", "ui-spacer");
    button(head, "menu-button", "返回", () => this.back(), "Esc");
    this.startButton = button(head, "menu-button primary", "出征", () => this.start(), "Enter");
    this.grid = el(panel, "div", "stages-grid");
    const hint = el(panel, "div", "ui-modal-hint");
    el(hint, "span", "key", "←／→ 或數字鍵選擇　E 無盡模式　R 戰旗階級　");
    el(hint, "span", "", "擊敗一個戰場的首領，開啟下一個戰場，以及它的無盡模式與戰旗階級");

    window.addEventListener("keydown", (e) => {
      if (!this.visible || e.timeStamp <= this.openedAt) return;
      if (e.code === "Enter") this.start();
      else if (e.code === "Escape") this.back();
      else if (e.code === "KeyE") this.toggleEndless();
      else if (e.code === "KeyR") this.nextRank();
      else if (e.code === "ArrowLeft" || e.code === "KeyA") this.step(-1);
      else if (e.code === "ArrowRight" || e.code === "KeyD") this.step(1);
      else if (/^Digit[1-9]$/.test(e.code)) {
        const id = STAGE_IDS[Number(e.code.slice(5)) - 1];
        if (id) this.pick(id);
      }
    });
    this.hide();
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  show(): void {
    const last = this.progress.data.stage;
    this.choice = this.progress.stageOpen(last) ? last : STAGE_IDS[0];
    this.endless = this.progress.data.endless;
    this.rank = this.progress.data.rank;
    this.root.style.display = "flex";
    this.openedAt = performance.now();
    this.render();
  }

  hide(): void {
    this.root.style.display = "none";
  }

  private step(delta: number): void {
    const n = STAGE_IDS.length;
    this.pick(STAGE_IDS[(STAGE_IDS.indexOf(this.choice) + delta + n) % n]);
  }

  private pick(id: StageId): void {
    if (id === this.choice) return;
    this.choice = id;
    this.sound?.play("uiMove");
    this.progress.pickStage(id);
    this.render();
  }

  /** Endless mode is on for the chosen stage (picked, and open there). */
  private get endlessOn(): boolean {
    return this.endless && this.progress.endlessOpen(this.choice);
  }

  /** The rank the chosen stage would be fought at (endless mode has none). */
  private get rankOn(): number {
    return this.endlessOn ? 0 : Math.min(this.rank, this.progress.rankOpen(this.choice));
  }

  /** Step to the next open rank, then back to none. Picking a rank leaves endless mode. */
  private nextRank(): void {
    const open = this.progress.rankOpen(this.choice);
    if (open === 0) return;
    const next = this.rankOn + 1;
    this.rank = next > open ? 0 : next;
    if (this.endlessOn) {
      this.endless = false;
      this.progress.pickEndless(false);
    }
    this.sound?.play("uiMove");
    this.progress.pickRank(this.rank);
    this.render();
  }

  private toggleEndless(): void {
    if (!this.progress.endlessOpen(this.choice)) return;
    this.endless = !this.endlessOn;
    this.sound?.play("uiMove");
    this.progress.pickEndless(this.endless);
    this.render();
  }

  private start(): void {
    if (!this.progress.stageOpen(this.choice)) return;
    this.sound?.play("uiPick");
    this.actions.start(this.choice, this.endlessOn, this.rankOn);
  }

  private back(): void {
    this.sound?.play("uiMove");
    this.actions.back();
  }

  private render(): void {
    this.grid.replaceChildren();
    STAGE_IDS.forEach((id, k) => this.card(id, k));
    this.startButton.disabled = !this.progress.stageOpen(this.choice);
    if (this.progress.stageOpen(this.choice)) this.onChoice?.(this.choice, this.endlessOn);
  }

  private rankControl(card: HTMLElement, id: StageId): void {
    const won = this.progress.data.ranks[id] ?? 0;
    const rank = id === this.choice ? this.rankOn : 0;
    const toggle = el(card, "button", `menu-button stage-rank${rank > 0 ? " on" : ""}`);
    toggle.type = "button";
    const best = won > 0 ? `（已通過${RANKS[won - 1].name}）` : "";
    keyLabel(toggle, `戰旗階級：${rank > 0 ? RANKS[rank - 1].name : "無"}${best}`, "R");
    toggle.addEventListener("click", (e) => {
      e.stopPropagation();
      this.pick(id);
      this.nextRank();
    });
    if (rank > 0) {
      const effects = RANKS.slice(0, rank).map((r) => r.text);
      const note = `${effects.join("；")}。戰功 +${Math.round(RANK_MERIT * rank * 100)}%`;
      el(card, "div", "camp-card-note stage-rank-note", note);
    }
  }

  private card(id: StageId, index: number): void {
    const def = stageDef(id);
    const open = this.progress.stageOpen(id);
    const card = el(this.grid, "div", `camp-card stage-card stage-${id}`);
    card.classList.toggle("on", id === this.choice);
    card.classList.toggle("locked", !open);
    card.addEventListener("click", () => this.pick(id));

    const head = el(card, "div", "camp-card-head");
    el(head, "span", "camp-card-name", def.name);
    el(head, "span", "camp-card-level", String(index + 1));
    el(card, "div", "camp-card-text", def.blurb);

    const stats = el(card, "div", "hero-stats");
    const stat = (label: string, value: string) => {
      const row = el(stats, "div", "hero-stat");
      el(row, "span", "hero-stat-label", label);
      el(row, "span", "hero-stat-value", value);
      return row;
    };
    stat("首領", ENEMIES[def.finalBoss].name);
    stat("敵人生命", `×${def.hpMul}`);
    stat("戰功", `×${def.meritMul}`);
    stat("狀態", this.progress.data.cleared.includes(id) ? "已通關" : open ? "未通關" : "未開啟");
    if (id === TOWER.stage && this.progress.data.cleared.includes(id)) {
      const { best, holder } = this.progress.data.tower;
      const text = holder ? `最高 ${best[holder]} 層（${HEROES[holder].name}）` : "在無盡模式中出現";
      stat("通天塔", text).classList.add("wide");
    }

    bannerWaiting(card, this.progress.data.legacies[id]);

    if (this.progress.rankOpen(id) > 0) this.rankControl(card, id);

    if (this.progress.endlessOpen(id)) {
      const on = id === this.choice && this.endlessOn;
      const toggle = el(card, "button", `menu-button stage-endless${on ? " on" : ""}`);
      toggle.type = "button";
      keyLabel(toggle, on ? "無盡模式：開" : "無盡模式：關", "E");
      toggle.addEventListener("click", (e) => {
        e.stopPropagation();
        this.pick(id);
        this.toggleEndless();
      });
      if (on)
        el(
          card,
          "div",
          "camp-card-note stage-endless-note",
          "沒有終點：首領倒下後敵潮繼續，每 5 分鐘一個首領，活越久戰功越多",
        );
    }

    if (!open && def.after) {
      const missing = def.after
        .filter((before) => !this.progress.data.cleared.includes(before))
        .map((before) => `在${stageDef(before).name}擊敗${ENEMIES[stageDef(before).finalBoss].name}`);
      el(card, "div", "camp-card-note hero-lock", `需要：${missing.join("、")}`);
    }
  }
}
