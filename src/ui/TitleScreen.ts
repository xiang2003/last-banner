import { CURSE_ICONS } from "../content/cardIcons";
import { dailyFor, dayKey, type Daily } from "../content/daily";
import { CURSES } from "../content/endless";
import { heroDef } from "../content/heroes";
import { MENU_ICONS } from "../content/menuIcons";
import { stageDef } from "../content/stages";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import { onInstallable } from "../offline";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip, portrait } from "./art";
import { button, clock, el } from "./dom";
import type { BountyBoard } from "./BountyBoard";
import { LETTER_ICON } from "../content/letterIcons";
import type { Letter } from "../meta/letter";
import type { Letterbox } from "../meta/Letterbox";
import { LetterSheet } from "./LetterSheet";
import { LETTER_NAME } from "./letterUi";
import { UpdateLog } from "./UpdateLog";

/**
 * The first screen: the name, set out on a run (Enter), visit the camp (C) or fight the daily challenge (D).
 * 更新日誌 opens over it after an update, and from its corner at any time.
 */
export class TitleScreen {
  private readonly root: HTMLDivElement;
  private readonly merit: HTMLDivElement;
  private readonly dailyButton: HTMLButtonElement;
  private readonly updates: UpdateLog;
  private readonly letters: LetterSheet;
  /** 戰書: only while one waits for an answer. */
  private readonly letterButton: HTMLButtonElement;
  private installer?: HTMLButtonElement;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly portraits: PortraitSource,
    private readonly actions: {
      start: () => void;
      camp: () => void;
      daily: (d: Daily) => void;
      answer: (letter: Letter) => void;
    },
    private readonly board: BountyBoard,
    private readonly letterbox: Letterbox,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "menu menu-title");
    el(this.root, "div", "title-logo", "殘旗：萬軍突圍");
    el(this.root, "div", "title-sub", "LAST BANNER");
    const buttons = el(this.root, "div", "title-buttons");
    const main = button(buttons, "menu-button primary big", "出征", () => this.start(), "Enter");
    main.prepend(artImage(MENU_ICONS.flag, "title-icon"));
    const camp = button(buttons, "menu-button big", "營地", () => this.camp(), "C");
    camp.prepend(artImage(MENU_ICONS.tent, "title-icon"));
    this.dailyButton = button(this.root, "menu-button title-daily", "", () => this.daily());
    this.merit = el(this.root, "div", "title-merit");
    // (Before the log: a letter that comes while that is open lies on top of it, and has the keys.)
    this.letters = new LetterSheet(parent, letterbox, portraits, actions.answer, sound);
    this.updates = new UpdateLog(parent, progress, sound);
    const corner = el(this.root, "div", "title-corner");
    this.letterButton = button(corner, "menu-button small", LETTER_NAME, () => this.letters.open());
    this.letterButton.prepend(artImage(LETTER_ICON, "chip-icon"));
    const log = button(corner, "menu-button small", "更新日誌", () => {
      sound?.play("uiMove");
      this.updates.open();
    });
    log.prepend(artImage(MENU_ICONS.scroll, "chip-icon"));
    board.opener(corner);
    // 安裝: only while the browser would do it.
    onInstallable((install) => {
      this.installer?.remove();
      this.installer = undefined;
      if (!install) return;
      const b = button(corner, "menu-button small", "安裝", () => {
        const how = install();
        if (how) b.lastChild!.textContent = how;
      });
      this.installer = b;
      this.installer.title = "加到主畫面：全螢幕，沒有網路也能玩";
      this.installer.prepend(artImage(MENU_ICONS.install, "chip-icon"));
    });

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
    this.merit.replaceChildren();
    if (this.progress.readOnly) this.merit.textContent = "存檔來自較新的版本：本次進度不會儲存";
    else if (records.runs > 0) {
      chip(this.merit, MENU_ICONS.medal, String(merit), "戰功");
      chip(this.merit, MENU_ICONS.flag, String(records.runs), "出征次數");
      chip(this.merit, MENU_ICONS.trophy, String(records.wins), "通關次數");
    }
    this.showDaily();
    this.board.refresh();
    this.root.style.display = "flex";
    if (!this.mail()) this.updates.offer();
  }

  /** A letter has come, or is still waiting: unfold a new one if somebody is here to read it. */
  mail(): boolean {
    this.letterButton.style.display = this.letterbox.waiting ? "" : "none";
    return this.visible && this.letters.offer();
  }

  hide(): void {
    this.updates.hide();
    this.root.style.display = "none";
  }

  /** Today's challenge in pictures: who sets out, against whom, and under which curse. */
  private showDaily(): void {
    const box = this.dailyButton;
    const open = this.progress.dailyOpen;
    box.disabled = !open;
    box.replaceChildren();
    if (!open) {
      box.append(artImage(MENU_ICONS.lock, "chip-icon", "未開啟"));
      el(box, "span", "title-daily-line", "每日挑戰：贏得第一場勝利後開啟");
      return;
    }
    const today = dailyFor(dayKey(new Date()));
    const { name: hero, emblem } = heroDef(today.hero);
    const { name: stage, finalBoss } = stageDef(today.stage);
    const { name: curse, text } = CURSES[today.curse];
    box.title = "所有人的英雄、戰場與亂數都相同，營地一律全滿、不帶裝備";
    const faces = el(box, "span", "title-daily-faces");
    const face = (look: string, title: string) => {
      const slot = el(faces, "span", `title-daily-face ${look}`);
      slot.title = title;
      return slot;
    };
    const champion = face("", hero);
    champion.dataset.faction = emblem;
    portrait(champion, this.portraits, { kind: "hero", id: today.hero });
    portrait(face(`stage-${today.stage}`, stage), this.portraits, { kind: "enemy", id: finalBoss });
    face("curse", curse).append(artImage(CURSE_ICONS[today.curse], "title-daily-curse"));

    const words = el(box, "span", "title-daily-words");
    const head = el(words, "span", "title-daily-name", "每日挑戰");
    el(head, "span", "key", "D");
    el(words, "span", "title-daily-line", `${hero}・${stage}`);
    el(words, "span", "title-daily-line curse", text);

    const best = this.progress.data.daily;
    if (best.date !== today.date) return;
    const result = `今日最佳：${best.won ? "獲勝，" : ""}擊殺 ${best.kills}`;
    chip(
      box,
      best.won ? MENU_ICONS.trophy : MENU_ICONS.flag,
      clock(best.seconds),
      result,
      "title-daily-best",
    );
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
