import { ENEMIES } from "../content/enemies";
import { HEROES } from "../content/heroes";
import { HUD_ICONS } from "../content/icons";
import { PASSIVE_ICONS } from "../content/loadoutIcons";
import { MENU_ICONS } from "../content/menuIcons";
import { MAX_RANK, RANKS, RANK_MERIT } from "../content/ranks";
import { STAGE_IDS, stageDef, type StageId } from "../content/stages";
import { TOWER } from "../content/tower";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip, portrait } from "./art";
import { button, el } from "./dom";
import { bannerWaiting } from "./legacyUi";

/**
 * Pick the battlefield, after the hero. Each is the likeness of the boss at its end, a silhouette while it
 * is locked; only the chosen one is described, and lies behind the menu. ←/→ (or A/D, or 1–9) move the
 * choice, E toggles endless mode and R steps through the banner ranks (on a stage already won), Enter sets
 * out, Esc goes back to the heroes. The picks are remembered.
 */
export class StageSelect {
  private readonly root: HTMLDivElement;
  private readonly tiles = new Map<StageId, HTMLButtonElement>();
  private readonly row: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private readonly startButton: HTMLButtonElement;
  private choice: StageId;
  private endless: boolean;
  private rank: number;
  /** When the screen opened: the Enter that opened it must not also set out. */
  private openedAt = 0;
  /** Called whenever the highlighted stage or mode changes (main dresses it and loads its enemies). */
  onChoice?: (id: StageId, endless: boolean) => void;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly portraits: PortraitSource,
    private readonly actions: {
      start: (id: StageId, endless: boolean, rank: number) => void;
      back: () => void;
    },
    private readonly sound?: SoundSink,
  ) {
    this.choice = progress.data.stage;
    this.endless = progress.data.endless;
    this.rank = progress.data.rank;
    this.root = el(parent, "div", "menu menu-pick menu-stages");
    const head = el(this.root, "div", "pick-head");
    button(head, "menu-button", "返回", () => this.back(), "Esc");
    el(head, "div", "pick-title", "選擇戰場");
    const dock = el(this.root, "div", "pick-dock");
    this.row = el(dock, "div", "pick-row pick-path");
    const card = el(dock, "div", "pick-card");
    this.card = el(card, "div", "pick-body");
    this.startButton = button(card, "menu-button primary pick-go", "出征", () => this.start(), "Enter");

    window.addEventListener("keydown", (e) => {
      if (!this.visible || e.timeStamp <= this.openedAt) return;
      if (e.code === "Enter") this.start();
      else if (e.code === "Escape") this.back();
      else if (e.code === "KeyE") this.toggleEndless();
      else if (e.code === "KeyR") this.setRank((this.rankOn + 1) % (this.progress.rankOpen(this.choice) + 1));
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
    this.row.replaceChildren();
    STAGE_IDS.forEach((id, k) => this.tiles.set(id, this.tile(id, k)));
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

  /** Fight at `rank` (0: none). Picking one leaves endless mode. */
  private setRank(rank: number): void {
    if (rank === this.rankOn || rank > this.progress.rankOpen(this.choice)) return;
    this.rank = rank;
    if (this.endlessOn) {
      this.endless = false;
      this.progress.pickEndless(false);
    }
    this.sound?.play("uiMove");
    this.progress.pickRank(rank);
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

  private tile(id: StageId, index: number): HTMLButtonElement {
    const tile = button(this.row, `pick-tile stage-${id}`, "", () => this.pick(id));
    const { name, finalBoss } = stageDef(id);
    tile.title = name;
    tile.setAttribute("aria-label", name);
    portrait(el(tile, "span", "pick-face"), this.portraits, { kind: "enemy", id: finalBoss });
    el(tile, "span", "pick-key key", String(index + 1));
    const { cleared, ranks, legacies } = this.progress.data;
    if (!this.progress.stageOpen(id)) {
      tile.classList.add("locked");
      tile.append(artImage(MENU_ICONS.lock, "pick-lock", "未開啟"));
    } else if (cleared.includes(id)) {
      // Won: a flag, with the highest rank it was won at.
      const won = el(tile, "span", "pick-won");
      won.append(artImage(MENU_ICONS.flag, "chip-icon", "已通關"));
      if (ranks[id]) el(won, "span", "", String(ranks[id]));
    }
    if (legacies[id]) tile.classList.add("banner");
    return tile;
  }

  private render(): void {
    for (const [id, tile] of this.tiles) tile.classList.toggle("on", id === this.choice);
    this.startButton.disabled = !this.progress.stageOpen(this.choice);
    this.describe(this.choice);
    this.onChoice?.(this.choice, this.endlessOn);
  }

  /** The chosen battlefield in words. */
  private describe(id: StageId): void {
    const def = stageDef(id);
    const { data } = this.progress;
    const open = this.progress.stageOpen(id);
    this.card.replaceChildren();
    const who = el(this.card, "div", "pick-who");
    el(who, "div", "pick-name", def.name);
    el(who, "div", "pick-line", def.blurb);
    const chips = el(who, "div", "pick-chips");
    chip(chips, HUD_ICONS.crown, ENEMIES[def.finalBoss].name, "最後的首領");
    chip(chips, PASSIVE_ICONS.vigor, `敵人 ×${def.hpMul}`, "敵人生命");
    chip(chips, MENU_ICONS.medal, `×${def.meritMul}`, "戰功");
    if (id === TOWER.stage && data.cleared.includes(id)) {
      const { best, holder } = data.tower;
      if (holder)
        chip(chips, MENU_ICONS.tower, `${best[holder]} 層`, `通天塔最高紀錄：${HEROES[holder].name}`);
      else chip(chips, MENU_ICONS.tower, "通天塔", "在無盡模式中出現");
    }

    const side = el(this.card, "div", "pick-trait");
    bannerWaiting(side, data.legacies[id], this.portraits);
    if (!open && def.after) {
      const missing = def.after
        .filter((before) => !data.cleared.includes(before))
        .map((before) => `在${stageDef(before).name}擊敗${ENEMIES[stageDef(before).finalBoss].name}`);
      const need = el(side, "div", "pick-need");
      need.append(artImage(MENU_ICONS.lock, "chip-icon", "未開啟"));
      el(need, "span", "", missing.join("、"));
    } else this.modes(side, id);
  }

  /** The ways to fight it again: a row of flags for the ranks, and endless mode. */
  private modes(side: HTMLElement, id: StageId): void {
    const ranks = this.progress.rankOpen(id);
    const endless = this.progress.endlessOpen(id);
    if (ranks === 0 && !endless) {
      el(side, "div", "pick-text", "擊敗首領後，開啟下一個戰場，以及這裡的無盡模式與戰旗階級。");
      return;
    }
    const row = el(side, "div", "pick-modes");
    const flags = el(row, "div", "pick-ranks");
    for (let k = 1; k <= MAX_RANK; k++) {
      // Pressing the rank it already has lowers the flag again.
      const flag = button(flags, "pick-rank", "", () => this.setRank(k === this.rankOn ? 0 : k));
      flag.append(artImage(MENU_ICONS.flag, "pick-flag"));
      flag.classList.toggle("on", k <= this.rankOn);
      flag.disabled = k > ranks;
      flag.title = `戰旗${RANKS[k - 1].name}：${RANKS[k - 1].text}`;
      flag.setAttribute("aria-label", flag.title);
    }
    const loop = button(row, "menu-button small pick-endless", "無盡", () => this.toggleEndless());
    loop.prepend(artImage(MENU_ICONS.infinity, "chip-icon"));
    loop.classList.toggle("on", this.endlessOn);
    loop.disabled = !endless;

    const rank = this.rankOn;
    const effects = RANKS.slice(0, rank).map((r) => r.text);
    const text = this.endlessOn
      ? "沒有終點：首領倒下後敵潮繼續，每 5 分鐘一個首領，活越久戰功越多。"
      : rank > 0
        ? `${effects.join("；")}。戰功 +${Math.round(RANK_MERIT * rank * 100)}%`
        : "插上戰旗可提高難度，換取更多戰功。";
    el(side, "div", "pick-text", text);
  }
}
