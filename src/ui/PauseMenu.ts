import type { Session } from "../game/Session";
import { keyLabel } from "./dom";
import type { Bounty } from "../content/bounties";
import type { PortraitSource } from "../render/Portraits";
import { BountyList } from "./bountyUi";
import { RecipeList } from "./RecipeList";
import type { Settings, SettingsData } from "./Settings";

/**
 * Esc pauses a run in progress and shows the settings (volume, music, mute, camera shake) and a
 * retreat to the camp; M mutes at any time. The game loop reads `paused` and stops the world while it is true.
 */
export class PauseMenu {
  private readonly panel: HTMLDivElement;
  private readonly volume: HTMLSpanElement;
  private readonly music: HTMLSpanElement;
  private readonly mute: HTMLButtonElement;
  private readonly shake: HTMLButtonElement;
  private readonly saver: HTMLButtonElement;
  private readonly tutorial: HTMLButtonElement;
  private readonly recipes: RecipeList;
  private readonly wanted: BountyList;
  private open = false;
  /** Only a run can be paused (not the title or the camp). */
  enabled = false;
  /** Leave the run for the camp (the run is booked as a loss). */
  onRetreat?: () => void;

  constructor(
    private readonly parent: HTMLElement,
    private readonly session: Session,
    private readonly settings: Settings,
    private readonly apply: (data: SettingsData, changed: keyof SettingsData | "pause") => void,
    /** The first-run hints: whether any are left to show, and turning them on (again) or off. */
    private readonly hints: { active: () => boolean; toggle: () => void },
    portraits: PortraitSource,
    /** 懸賞 that this run can fulfil. */
    wanted: () => readonly Bounty[],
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
    const musicRow = this.row(rows, "音樂");
    this.button(musicRow, "−", () => this.change({ music: this.settings.data.music - 0.1 }, "music"));
    this.music = musicRow.appendChild(document.createElement("span"));
    this.music.className = "ui-settings-value";
    this.button(musicRow, "+", () => this.change({ music: this.settings.data.music + 0.1 }, "music"));
    // Mutes everything, music included.
    this.mute = this.button(this.row(rows, "聲音", "M"), "", () => this.toggleMute());
    this.shake = this.button(this.row(rows, "鏡頭震動"), "", () =>
      this.change({ shake: !this.settings.data.shake }, "shake"),
    );
    this.saver = this.button(this.row(rows, "省電模式"), "", () =>
      this.change({ saver: !this.settings.data.saver }, "saver"),
    );
    this.tutorial = this.button(this.row(rows, "新手教學"), "", () => {
      this.hints.toggle();
      this.render();
    });

    this.wanted = new BountyList(this.panel, session, portraits, wanted);
    this.recipes = new RecipeList(this.panel, session);

    const resume = this.panel.appendChild(document.createElement("button"));
    resume.className = "menu-button primary";
    resume.textContent = "繼續";
    resume.tabIndex = -1;
    resume.addEventListener("mousedown", (e) => e.preventDefault());
    resume.addEventListener("click", () => this.close());

    const retreat = this.panel.appendChild(document.createElement("button"));
    retreat.className = "menu-button danger";
    retreat.textContent = "撤退回營地（結算本局）";
    retreat.tabIndex = -1;
    retreat.addEventListener("mousedown", (e) => e.preventDefault());
    retreat.addEventListener("click", () => {
      this.close();
      this.onRetreat?.();
    });

    const hint = this.panel.appendChild(document.createElement("div"));
    hint.className = "ui-modal-hint key";
    hint.textContent = "Esc 也可以繼續";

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
    if (!this.open && (!this.enabled || this.session.state !== "playing")) return;
    this.open = !this.open;
    this.panel.style.display = this.open ? "flex" : "none";
    this.parent.classList.toggle("paused", this.open);
    this.render();
    this.apply(this.settings.data, "pause");
  }

  close(): void {
    if (this.open) this.toggle();
  }

  /** Pause a run in progress if it is not paused already (the page went to the background). */
  suspend(): void {
    if (!this.open) this.toggle();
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
    if (this.open) {
      this.wanted.render();
      this.recipes.render();
    }
    const d = this.settings.data;
    this.volume.textContent = `${Math.round(d.volume * 100)}%`;
    this.music.textContent = `${Math.round(d.music * 100)}%`;
    this.mute.textContent = d.muted ? "靜音" : "開";
    this.mute.classList.toggle("off", d.muted);
    this.shake.textContent = d.shake ? "開" : "關";
    this.shake.classList.toggle("off", !d.shake);
    this.saver.textContent = d.saver ? "開" : "關";
    this.saver.classList.toggle("off", !d.saver);
    const teaching = this.hints.active();
    this.tutorial.textContent = teaching ? "開" : "關";
    this.tutorial.classList.toggle("off", !teaching);
  }

  private row(parent: HTMLElement, label: string, key?: string): HTMLDivElement {
    const row = parent.appendChild(document.createElement("div"));
    row.className = "ui-settings-row";
    const name = row.appendChild(document.createElement("span"));
    name.className = "ui-settings-label";
    keyLabel(name, label, key);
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
