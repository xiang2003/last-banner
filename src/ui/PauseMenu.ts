import type { Session } from "../game/Session";
import { CAMERA_ICON } from "../content/photoIcons";
import { artImage } from "./art";
import { button, el, keyLabel } from "./dom";
import type { Bounty } from "../content/bounties";
import type { PortraitSource } from "../render/Portraits";
import { gearLeaf, harpLeaf, recipeLeaf, schoolLeaf, wantedLeaf } from "./pauseLeaves";
import { PausePages, type Leaf } from "./PausePages";
import { raidLeaf } from "./raid/raidLeaf";
import { arraysLeaf, tacticsLeaf } from "./sand/sandLeaves";
import { deckLeaf, edictLeaf } from "./throne/nightLeaves";
import type { Settings, SettingsData } from "./Settings";
import { taleLeaf } from "./taleUi";

/**
 * Esc pauses a run in progress and shows the settings (volume, music, mute, camera shake) and a
 * retreat to the camp; M mutes at any time. The game loop reads `paused` and stops the world while it is true.
 */
export class PauseMenu {
  private readonly panel: HTMLDivElement;
  private readonly volume: HTMLSpanElement;
  private readonly music: HTMLSpanElement;
  private readonly effects: HTMLSpanElement;
  private readonly mute: HTMLButtonElement;
  private readonly shake: HTMLButtonElement;
  private readonly saver: HTMLButtonElement;
  private readonly tutorial: HTMLButtonElement;
  private readonly pages: PausePages;
  private readonly leave: HTMLButtonElement;
  private open = false;
  /** Only a run can be paused (not the title or the camp). */
  enabled = false;
  /** Leave the run for the camp (the run is booked as a loss). */
  onRetreat?: () => void;
  /** 留影: the panel makes room for a camera. */
  onPhoto?: () => void;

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
    this.panel = el(parent, "div", "ui-modal ui-pause");
    el(this.panel, "div", "ui-modal-title", "暫停");
    const columns = el(this.panel, "div", "ui-pause-columns");
    const rows = el(columns, "div", "ui-settings");

    this.volume = this.slider(rows, "音量", "volume");
    this.music = this.slider(rows, "音樂", "music");
    // Mutes everything, music included.
    this.mute = this.button(this.row(rows, "聲音", "M"), "", () => this.toggleMute());
    this.effects = this.slider(rows, "技能特效", "effects");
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

    // (A story has one page and the sand table two, and nothing of what a run gathers.)
    const ofRuns = (leaf: Leaf): Leaf => ({
      ...leaf,
      write: (page) => !session.tale.on && !session.sand.on && leaf.write(page),
    });
    this.pages = new PausePages(columns, [
      taleLeaf(session, portraits),
      arraysLeaf(session),
      tacticsLeaf(session),
      raidLeaf(session, portraits),
      ...[
        deckLeaf(session, portraits),
        edictLeaf(session),
        schoolLeaf(session),
        harpLeaf(session),
        wantedLeaf(session, portraits, wanted),
        gearLeaf(session),
        recipeLeaf(session),
      ].map(ofRuns),
    ]);

    const ways = el(this.panel, "div", "ui-pause-ways");
    button(ways, "menu-button primary", "繼續", () => this.close());
    const photo = button(ways, "menu-button", "留影", () => this.onPhoto?.(), "P");
    photo.prepend(artImage(CAMERA_ICON, "chip-icon"));
    this.leave = button(ways, "menu-button danger", "", () => {
      this.close();
      this.onRetreat?.();
    });
    el(this.panel, "div", "ui-modal-hint key", "Esc 也可以繼續");

    window.addEventListener("keydown", (e) => {
      // (Somebody is taking a picture: the keys are theirs.)
      if (this.parent.classList.contains("posing")) return;
      if (e.code === "Escape") this.toggle();
      else if (e.code === "KeyM") this.toggleMute();
      else if (e.code === "KeyP" && this.open) this.onPhoto?.();
    });
    this.render();
  }

  /** True while the world should stand still. */
  get paused(): boolean {
    return this.open;
  }

  toggle(): void {
    // Only a run in progress pauses; drafts and the end screen already stop the world. (One sits at the table of
    // 沙盤推演 for minutes: whoever wants to leave it must be able to.)
    const { state, draft } = this.session;
    const runs = state === "playing" || (state === "levelup" && draft === "plan");
    if (!this.open && (!this.enabled || !runs)) return;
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
    if (this.open) this.pages.render();
    const { throne, tale, yard, sand, raid } = this.session;
    this.leave.textContent = yard.on
      ? "離開練武場"
      : tale.on
        ? "闔上書頁，回營地"
        : throne.on
          ? "離座回營地（結算這一夜）"
          : sand.on
            ? "收盤回營地（結算本局）"
            : raid.on
              ? "離開營火（結算這一夜）"
              : "撤退回營地（結算本局）";
    const d = this.settings.data;
    this.volume.textContent = `${Math.round(d.volume * 100)}%`;
    this.music.textContent = `${Math.round(d.music * 100)}%`;
    this.effects.textContent = `${Math.round(d.effects * 100)}%`;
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

  /** A share to turn down and up by tenths; returns where it is written. */
  private slider(parent: HTMLElement, label: string, key: "volume" | "music" | "effects"): HTMLSpanElement {
    const row = this.row(parent, label);
    const by = (step: number) => () => this.change({ [key]: this.settings.data[key] + step }, key);
    this.button(row, "−", by(-0.1));
    const value = row.appendChild(document.createElement("span"));
    value.className = "ui-settings-value";
    this.button(row, "+", by(0.1));
    return value;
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
