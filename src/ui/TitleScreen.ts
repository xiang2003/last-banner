import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import { button, el } from "./dom";

/** The first screen: the name, set out on a run (Enter) or visit the camp (C). */
export class TitleScreen {
  private readonly root: HTMLDivElement;
  private readonly merit: HTMLDivElement;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly actions: { start: () => void; camp: () => void },
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "menu menu-title");
    el(this.root, "div", "title-logo", "殘旗：萬軍突圍");
    el(this.root, "div", "title-sub", "LAST BANNER");
    const buttons = el(this.root, "div", "title-buttons");
    button(buttons, "menu-button primary big", "出征", () => this.start());
    button(buttons, "menu-button big", "營地", () => this.camp());
    this.merit = el(this.root, "div", "title-merit");
    el(this.root, "div", "ui-modal-hint key", "Enter 出征　C 營地");

    window.addEventListener("keydown", (e) => {
      if (!this.visible) return;
      if (e.code === "Enter") this.start();
      else if (e.code === "KeyC") this.camp();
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
    this.root.style.display = "flex";
  }

  hide(): void {
    this.root.style.display = "none";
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
