import { dailyCurseText, dailyFor, dayKey, type Daily } from "../content/daily";
import { heroDef } from "../content/heroes";
import { stageDef } from "../content/stages";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import { button, clock, el } from "./dom";

/** The first screen: the name, set out on a run (Enter), visit the camp (C) or fight the daily challenge (D). */
export class TitleScreen {
  private readonly root: HTMLDivElement;
  private readonly merit: HTMLDivElement;
  private readonly dailyButton: HTMLButtonElement;
  private readonly dailyText: HTMLDivElement;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly actions: { start: () => void; camp: () => void; daily: (d: Daily) => void },
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "menu menu-title");
    el(this.root, "div", "title-logo", "殘旗：萬軍突圍");
    el(this.root, "div", "title-sub", "LAST BANNER");
    const buttons = el(this.root, "div", "title-buttons");
    button(buttons, "menu-button primary big", "出征", () => this.start());
    button(buttons, "menu-button big", "營地", () => this.camp());
    this.dailyButton = button(buttons, "menu-button big", "每日挑戰", () => this.daily());
    this.dailyText = el(this.root, "div", "title-daily");
    this.merit = el(this.root, "div", "title-merit");
    el(this.root, "div", "ui-modal-hint key", "Enter 出征　C 營地　D 每日挑戰");

    window.addEventListener("keydown", (e) => {
      if (!this.visible) return;
      if (e.code === "Enter") this.start();
      else if (e.code === "KeyC") this.camp();
      else if (e.code === "KeyD") this.daily();
    });
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  show(): void {
    const { merit, records } = this.progress.data;
    this.merit.textContent =
      records.runs > 0 ? `戰功 ${merit}　出征 ${records.runs} 次　通關 ${records.wins} 次` : "";
    if (this.progress.readOnly) this.merit.textContent = "存檔來自較新的版本：本次進度不會儲存";
    this.showDaily();
    this.root.style.display = "flex";
  }

  hide(): void {
    this.root.style.display = "none";
  }

  private showDaily(): void {
    const open = this.progress.dailyOpen;
    this.dailyButton.disabled = !open;
    this.dailyText.replaceChildren();
    if (!open) {
      this.dailyText.textContent = "每日挑戰：贏得第一場勝利後開啟";
      return;
    }
    const today = dailyFor(dayKey(new Date()));
    const best = this.progress.data.daily;
    el(
      this.dailyText,
      "div",
      "",
      `今日：${heroDef(today.hero).name}・${stageDef(today.stage).name}・${dailyCurseText(today)}`,
    );
    const done =
      best.date === today.date
        ? `今日最佳 ${best.won ? "獲勝　" : ""}${clock(best.seconds)}・擊殺 ${best.kills}`
        : "今日尚未挑戰";
    el(this.dailyText, "div", "", `所有人的英雄、戰場與亂數都相同，營地一律全滿　${done}`);
  }

  private daily(): void {
    if (!this.progress.dailyOpen) return;
    this.sound?.play("uiPick");
    this.actions.daily(dailyFor(dayKey(new Date())));
  }

  private start(): void {
    this.sound?.play("uiPick");
    this.actions.start();
  }

  private camp(): void {
    this.sound?.play("uiMove");
    this.actions.camp();
  }
}
