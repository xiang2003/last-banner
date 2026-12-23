import type { Progress } from "../../meta/Progress";
import { button, el } from "../dom";

/** Seconds the reset button waits for its second press. */
const RESET_CONFIRM = 3;

/** The save itself: carry it to another browser, or begin again. */
export class SaveBox {
  readonly root: HTMLDivElement;
  private readonly box: HTMLDivElement;
  private readonly text: HTMLTextAreaElement;
  private readonly confirm: HTMLButtonElement;
  private readonly message: HTMLSpanElement;
  private readonly resetButton: HTMLButtonElement;
  private mode: "export" | "import" | null = null;
  private resetArmedUntil = 0;

  /** `changed` is told when another save has taken the place of this one. */
  constructor(
    private readonly progress: Progress,
    private readonly changed: () => void,
  ) {
    this.root = document.createElement("div");
    this.root.className = "camp-saves";
    const row = el(this.root, "div", "camp-save-row");
    el(row, "span", "camp-save-label", "存檔");
    button(row, "menu-button small", "匯出", () => this.open("export"));
    button(row, "menu-button small", "匯入", () => this.open("import"));
    el(row, "span", "ui-spacer");
    this.resetButton = button(row, "menu-button small danger", "重置", () => this.reset());
    this.box = el(this.root, "div", "camp-save");
    this.text = el(this.box, "textarea", "camp-save-text");
    this.text.spellcheck = false;
    const under = el(this.box, "div", "camp-save-row");
    this.message = el(under, "span", "camp-save-message");
    el(under, "span", "ui-spacer");
    this.confirm = button(under, "menu-button small", "", () => this.act());
    button(under, "menu-button small", "關閉", () => this.open(null));
    this.open(null);
  }

  /** Whether a key pressed on `target` is typed into the box. */
  typing(target: EventTarget | null): boolean {
    return target === this.text;
  }

  open(mode: "export" | "import" | null): void {
    this.mode = mode;
    this.box.style.display = mode ? "flex" : "none";
    this.message.textContent = "";
    if (!mode) this.text.blur();
    if (mode === "export") {
      this.text.value = this.progress.exportCode();
      this.text.readOnly = true;
      this.confirm.textContent = "複製";
      this.text.select();
    } else if (mode === "import") {
      this.text.value = "";
      this.text.readOnly = false;
      this.confirm.textContent = "匯入（覆蓋目前存檔）";
      this.text.focus();
    }
    if (mode) this.box.scrollIntoView({ block: "nearest" });
  }

  private act(): void {
    if (this.mode === "export") {
      this.text.select();
      navigator.clipboard?.writeText(this.text.value).then(
        () => (this.message.textContent = "已複製"),
        () => (this.message.textContent = "請手動複製"),
      );
    } else if (this.mode === "import") {
      const taken = this.progress.importCode(this.text.value);
      if (taken) this.changed();
      this.message.textContent = taken ? "已匯入" : "存檔碼無效，存檔沒有改變";
    }
  }

  /** Reset needs a second press within a few seconds. */
  private reset(): void {
    const now = performance.now() / 1000;
    if (now > this.resetArmedUntil) {
      this.resetArmedUntil = now + RESET_CONFIRM;
      this.resetButton.textContent = "再按一次確認重置";
      setTimeout(() => {
        if (performance.now() / 1000 >= this.resetArmedUntil) this.resetButton.textContent = "重置";
      }, RESET_CONFIRM * 1000);
      return;
    }
    this.resetArmedUntil = 0;
    this.resetButton.textContent = "重置";
    this.progress.reset();
    this.open(null);
    this.changed();
  }
}
