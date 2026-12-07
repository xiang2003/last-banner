import type { Session } from "../game/Session";
import type { Settings, SettingsData } from "./Settings";

/**
 * Esc pauses a run in progress and shows the settings (volume, mute, camera shake); M mutes at any
 * time. The game loop reads `paused` and stops the world while it is true.
 */
export class PauseMenu {
  private readonly panel: HTMLDivElement;
  private readonly volume: HTMLSpanElement;
  private readonly mute: HTMLButtonElement;
  private readonly shake: HTMLButtonElement;
  private open = false;

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
    private readonly settings: Settings,
    private readonly apply: (data: SettingsData, changed: keyof SettingsData | "pause") => void,
  ) {
    this.panel = parent.appendChild(document.createElement("div"));
    this.panel.className = "ui-modal ui-pause";
    const title = this.panel.appendChild(document.createElement("div"));
    title.className = "ui-modal-title";
    title.textContent = "暫停";
    const rows = this.panel.appendChild(document.createElement("div"));
    rows.className = "ui-settings";

    const volumeRow = this.row(rows, "音量");
    this.button(volumeRow, "−", () => this.change({ volume: this.settings.data.volume - 0.1 }, "volume"));
    this.volume = volumeRow.appendChild(document.createElement("span"));
    this.volume.className = "ui-settings-value";
    this.button(volumeRow, "+", () => this.change({ volume: this.settings.data.volume + 0.1 }, "volume"));
    this.mute = this.button(this.row(rows, "音效（M）"), "", () => this.toggleMute());
    this.shake = this.button(this.row(rows, "鏡頭震動"), "", () =>
      this.change({ shake: !this.settings.data.shake }, "shake"),
    );

    const hint = this.panel.appendChild(document.createElement("div"));
    hint.className = "ui-modal-hint";
    hint.textContent = "按 Esc 繼續";

    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape") this.toggle();
      else if (e.code === "KeyM") this.toggleMute();
    });
    this.render();
  }

  /** True while the world should stand still. */
  get paused(): boolean {
    return this.open;
  }

  toggle(): void {
    // Only a run in progress pauses; drafts and the end screen already stop the world.
    if (!this.open && this.session.state !== "playing") return;
    this.open = !this.open;
    this.panel.style.display = this.open ? "flex" : "none";
    this.apply(this.settings.data, "pause");
  }

  private toggleMute(): void {
    this.change({ muted: !this.settings.data.muted }, "muted");
  }

  private change(patch: Partial<SettingsData>, key: keyof SettingsData): void {
    this.settings.update(patch);
    this.render();
    this.apply(this.settings.data, key);
  }

  private render(): void {
    const d = this.settings.data;
    this.volume.textContent = `${Math.round(d.volume * 100)}%`;
    this.mute.textContent = d.muted ? "靜音" : "開";
    this.mute.classList.toggle("off", d.muted);
    this.shake.textContent = d.shake ? "開" : "關";
    this.shake.classList.toggle("off", !d.shake);
  }

  private row(parent: HTMLElement, label: string): HTMLDivElement {
    const row = parent.appendChild(document.createElement("div"));
    row.className = "ui-settings-row";
    const name = row.appendChild(document.createElement("span"));
    name.className = "ui-settings-label";
    name.textContent = label;
    return row;
  }

  private button(parent: HTMLElement, text: string, onClick: () => void): HTMLButtonElement {
    const b = parent.appendChild(document.createElement("button"));
    b.className = "ui-settings-button";
    b.textContent = text;
    b.tabIndex = -1;
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", onClick);
    return b;
  }
}
