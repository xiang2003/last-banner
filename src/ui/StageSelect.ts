import { ENEMIES } from "../content/enemies";
import { HEROES } from "../content/heroes";
import { HUD_ICONS } from "../content/icons";
import { PASSIVE_ICONS } from "../content/loadoutIcons";
import { BLACK_FLAG, MENU_ICONS } from "../content/menuIcons";
import { blackShare, MAX_RANK, PLAIN_RANKS, RANKS, RANK_MERIT } from "../content/ranks";
import { STAGE_IDS, stageDef, type StageId } from "../content/stages";
import { TOWER } from "../content/tower";
import type { SoundSink } from "../feel/Feel";
import type { Progress, StageMode } from "../meta/Progress";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip, portrait } from "./art";
import type { BountyBoard } from "./BountyBoard";
import { button, el, keyLabel } from "./dom";
import { bannerWaiting } from "./legacyUi";
import { needed, type Mode } from "./modes";
import { rivalWaiting } from "./rivalUi";
import { RIVAL_ICON } from "../content/rivals";

/** What can be picked: a battlefield, or another way to play. */
type Field = StageId | Mode;

/** The digit that picks a tile; there are only ten of them, and the arrows reach the rest. */
function keyTag(tile: HTMLElement, index: number): void {
  if (index < 10) el(tile, "span", "pick-key key", String((index + 1) % 10));
}

/**
 * Pick the battlefield, after the hero. Each is the likeness of the boss at its end, a silhouette while it
 * is locked; only the chosen one is described, and lies behind the menu. ←/→ (or A/D, or 1–9, 0) move the
 * choice, E toggles endless mode and R steps through the banner ranks (on a stage already won; the two go
 * together), Enter sets out, Esc goes back to the heroes. The picks are remembered.
 */
export class StageSelect {
  private readonly root: HTMLDivElement;
  private readonly fields: readonly Field[];
  private readonly tiles = new Map<Field, HTMLButtonElement>();
  private readonly row: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private readonly startButton: HTMLButtonElement;
  private choice: Field;
  /** When the screen opened: the Enter that opened it must not also set out. */
  private openedAt = 0;
  /** Called whenever the highlighted stage or mode changes (main dresses it and loads its enemies). Another way
   * to play looks like the battlefield picked before it. */
  onChoice?: (id: StageId, endless: boolean) => void;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly portraits: PortraitSource,
    private readonly actions: {
      start: (id: StageId, endless: boolean, rank: number) => void;
      back: () => void;
    },
    /** The other ways to play, each a tile behind the battlefields. */
    private readonly ways: readonly Mode[],
    private readonly board: BountyBoard,
    private readonly sound?: SoundSink,
  ) {
    this.fields = [...STAGE_IDS, ...ways];
    this.choice = progress.data.stage;
    this.root = el(parent, "div", "menu menu-pick menu-stages");
    const head = el(this.root, "div", "pick-head");
    button(head, "menu-button", "返回", () => this.back(), "Esc");
    el(head, "div", "pick-title", "選擇戰場");
    board.opener(head);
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
      else if (e.code === "KeyR") this.stepRank();
      else if (e.code === "ArrowLeft" || e.code === "KeyA") this.step(-1);
      else if (e.code === "ArrowRight" || e.code === "KeyD") this.step(1);
      else if (/^Digit\d$/.test(e.code)) {
        // (The tenth is 0.)
        const field = this.fields[(Number(e.code.slice(5)) + 9) % 10];
        if (field) this.pick(field);
      }
    });
    this.hide();
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** What is being looked at: a land, or a mode's name. */
  get place(): string {
    return typeof this.choice === "string" ? this.choice : this.choice.id;
  }

  show(): void {
    const { stage: last } = this.progress.data;
    const way = this.ways.find(({ id }) => id === this.progress.modePicked);
    this.choice = way?.open() ? way : this.progress.stageOpen(last) ? last : STAGE_IDS[0];
    this.board.refresh();
    this.root.style.display = "flex";
    this.openedAt = performance.now();
    this.row.replaceChildren();
    this.fields.forEach((field, k) => {
      this.tiles.set(field, typeof field === "string" ? this.tile(field, k) : this.wayTile(field, k));
    });
    this.render();
  }

  hide(): void {
    this.root.style.display = "none";
  }

  private step(delta: number): void {
    const n = this.fields.length;
    this.pick(this.fields[(this.fields.indexOf(this.choice) + delta + n) % n]);
  }

  private pick(field: Field): void {
    if (field === this.choice) return;
    this.choice = field;
    this.sound?.play("uiMove");
    if (typeof field === "string") this.progress.pickStage(field);
    else if (field.open()) this.progress.pickMode(field.id);
    this.render();
  }

  /** How the chosen stage would be fought (another way to play has neither flags nor an endless mode). */
  private get mode(): StageMode {
    const { choice } = this;
    return typeof choice === "string" ? this.progress.picked(choice) : { endless: false, rank: 0 };
  }

  private stepRank(): void {
    const { choice } = this;
    if (typeof choice === "string") this.setRank((this.mode.rank + 1) % (this.progress.rankOpen(choice) + 1));
  }

  /** Fight at `rank` (0: none). */
  private setRank(rank: number): void {
    const { choice } = this;
    if (typeof choice !== "string") return;
    if (rank === this.mode.rank || rank > this.progress.rankOpen(choice)) return;
    this.sound?.play("uiMove");
    this.progress.pickRank(rank);
    this.render();
  }

  private toggleEndless(): void {
    const { choice } = this;
    if (typeof choice !== "string" || !this.progress.endlessOpen(choice)) return;
    this.sound?.play("uiMove");
    this.progress.pickEndless(!this.mode.endless);
    this.render();
  }

  private start(): void {
    if (!this.open) return;
    const { choice } = this;
    this.sound?.play("uiPick");
    if (typeof choice === "string") {
      const { endless, rank } = this.mode;
      this.actions.start(choice, endless, rank);
    } else choice.start();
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
    keyTag(tile, index);
    const { cleared, ranks, legacies, rivals } = this.progress.data;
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
    if (rivals.on[id]) tile.append(artImage(RIVAL_ICON, "pick-rival", "宿敵"));
    return tile;
  }

  /** The tile of another way to play: a picture instead of a face. */
  private wayTile(way: Mode, index: number): HTMLButtonElement {
    const tile = button(this.row, `pick-tile pick-way stage-${way.id}`, "", () => this.pick(way));
    tile.title = way.name;
    tile.setAttribute("aria-label", way.name);
    el(tile, "span", "pick-face").append(artImage(way.icon, "pick-map"));
    keyTag(tile, index);
    const wins = way.wins();
    if (!way.open()) {
      tile.classList.add("locked");
      tile.append(artImage(MENU_ICONS.lock, "pick-lock", "未開啟"));
    } else if (wins > 0) {
      const won = el(tile, "span", "pick-won");
      won.append(artImage(MENU_ICONS.flag, "chip-icon", "已完成"));
      el(won, "span", "", String(wins));
    }
    return tile;
  }

  /** Whether what is picked can be set out for. */
  private get open(): boolean {
    const { choice } = this;
    return typeof choice === "string" ? this.progress.stageOpen(choice) : choice.open();
  }

  private render(): void {
    const { choice } = this;
    for (const [field, tile] of this.tiles) tile.classList.toggle("on", field === choice);
    this.startButton.disabled = !this.open;
    keyLabel(this.startButton, (typeof choice === "string" ? null : choice.go) ?? "出征", "Enter");
    if (typeof choice === "string") this.describe(choice);
    else {
      this.card.replaceChildren();
      const who = el(this.card, "div", "pick-who");
      el(who, "div", "pick-name", choice.name);
      choice.describe(who, el(this.card, "div", "pick-trait"));
    }
    const seen = typeof choice === "string" ? choice : (choice.land?.() ?? this.progress.data.stage);
    this.onChoice?.(seen, this.mode.endless);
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
    if (def.hurtMul !== 1) chip(chips, PASSIVE_ICONS.keen, `×${def.hurtMul}`, "敵人傷害");
    chip(chips, MENU_ICONS.medal, `×${def.meritMul}`, "戰功");
    if (id === TOWER.stage && data.cleared.includes(id)) {
      const { best, holder } = data.tower;
      if (holder)
        chip(chips, MENU_ICONS.tower, `${best[holder]} 層`, `通天塔最高紀錄：${HEROES[holder].name}`);
      else chip(chips, MENU_ICONS.tower, "通天塔", "在無盡模式中出現");
    }

    const side = el(this.card, "div", "pick-trait");
    rivalWaiting(side, data.rivals.on[id], this.portraits);
    bannerWaiting(side, data.legacies[id], this.portraits);
    if (!open && def.after) {
      const missing = def.after
        .filter((before) => !data.cleared.includes(before))
        .map((before) => `在${stageDef(before).name}擊敗${ENEMIES[stageDef(before).finalBoss].name}`);
      needed(side, missing.join("、"));
    } else this.modes(side, id);
  }

  /** The ways to fight it again: a row of flags for the ranks, and endless mode. */
  private modes(side: HTMLElement, id: StageId): void {
    const ranks = this.progress.rankOpen(id);
    const endlessOpen = this.progress.endlessOpen(id);
    if (ranks === 0 && !endlessOpen) {
      el(side, "div", "pick-text", firstWinText(id));
      return;
    }
    const { mode } = this;
    const row = el(side, "div", "pick-modes");
    const banners = el(row, "div", "pick-banners");
    let flags = el(banners, "div", "pick-ranks");
    // 黑旗 come into sight with the fifth rank passed.
    for (let k = 1; k <= (ranks > PLAIN_RANKS ? MAX_RANK : PLAIN_RANKS); k++) {
      if (k === PLAIN_RANKS + 1) flags = el(banners, "div", "pick-ranks");
      // Pressing the rank it already has lowers the flag again.
      const flag = button(flags, "pick-rank", "", () => this.setRank(k === mode.rank ? 0 : k));
      flag.append(artImage(k > PLAIN_RANKS ? BLACK_FLAG : MENU_ICONS.flag, "pick-flag"));
      flag.classList.toggle("on", k <= mode.rank);
      flag.disabled = k > ranks;
      flag.title = `戰旗${RANKS[k - 1].name}：${RANKS[k - 1].text}`;
      flag.setAttribute("aria-label", flag.title);
    }
    const loop = button(row, "menu-button small pick-endless", "無盡", () => this.toggleEndless());
    loop.prepend(artImage(MENU_ICONS.infinity, "chip-icon"));
    loop.classList.toggle("on", mode.endless);
    loop.disabled = !endlessOpen;
    for (const line of modeText(mode)) el(side, "div", "pick-text", line);
  }
}

/** What the first win on battlefield `id` brings: the last of them opens no other. */
export function firstWinText(id: StageId): string {
  const onward = STAGE_IDS.some((next) => stageDef(next).after?.includes(id));
  return `擊敗首領後，開啟${onward ? "下一個戰場，以及" : ""}這裡的無盡模式與戰旗階級。`;
}

/** What the picked ways to fight a stage again mean, a line each. */
export function modeText({ endless, rank }: StageMode): string[] {
  const lines: string[] = [];
  if (rank > 0) {
    const { name, text } = RANKS[rank - 1];
    // The numbers all together; of the black ones only what this one adds.
    const what =
      rank > PLAIN_RANKS
        ? `${name}：${text}；敵人再強 ${Math.round((blackShare(rank) - 1) * 100)}%（含前${RANKS[rank - 2].name}）`
        : RANKS.slice(0, rank)
            .map((r) => r.text)
            .join("；");
    lines.push(`${what}。戰功 +${Math.round(RANK_MERIT * rank * 100)}%`);
  }
  if (endless && rank > 0) lines.push("首領倒下就算通過這一階，之後敵潮繼續，活越久戰功越多。");
  else if (endless) lines.push("沒有終點：首領倒下後敵潮繼續，每 5 分鐘一個首領，活越久戰功越多。");
  if (lines.length === 0) lines.push("戰旗提高難度、換取更多戰功；無盡沒有終點。兩者可以同時開。");
  return lines;
}
