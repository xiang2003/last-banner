import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import { shortNumber } from "../util/format";
import { button, el } from "./dom";

/** The story's last lines. */
const LINES = [
  "王座空了。篡位者的紅旗，一面一面從城牆上落下。",
  "你從背上取下那面殘旗——它在墓園沾過土，在深淵燒過邊，在沼澤浸過水，也在天國的門前被風撕開。",
  "你把它插回城門上。它破得幾乎認不出來，可是城裡的每一個人，都認得它。",
  "殘旗回家了。跟著它走到最後的人，也回家了。",
];
/** Seconds between two lines fading in. */
const LINE_STEP = 0.7;
/** Keys and clicks are ignored for this long, so a press meant for the fight does not skip it (ms). */
const HOLD = 900;

/**
 * The ending, shown once after 淪陷王城 falls for the first time (before the run's results) and again
 * from the camp's codex: a few lines and the campaign's totals. Enter, Esc or the button closes it;
 * while it is up no key reaches the screen beneath.
 */
export class EndingScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private shownAt = 0;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "menu menu-ending");
    el(this.root, "div", "ending-flag");
    el(this.root, "div", "ending-title", "殘旗歸鄉");
    this.body = el(this.root, "div", "ending-body");
    button(this.root, "menu-button primary big", "繼續", () => this.close(), "Enter");
    // Capturing: heard before every other screen's listener.
    window.addEventListener(
      "keydown",
      (e) => {
        if (!this.visible) return;
        e.stopImmediatePropagation();
        if (!e.repeat && (e.code === "Enter" || e.code === "Escape")) this.close();
      },
      { capture: true },
    );
    this.hide();
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  show(): void {
    const { records: r, secrets } = this.progress.data;
    this.body.replaceChildren();
    LINES.forEach((text, k) => {
      el(this.body, "div", "ending-line", text).style.animationDelay = `${k * LINE_STEP}s`;
    });
    const totals = el(this.body, "div", "ending-totals");
    totals.style.animationDelay = `${LINES.length * LINE_STEP}s`;
    const rows: [string, string][] = [
      ["出征", `${r.runs} 次`],
      ["通關", `${r.wins} 次`],
      ["累計擊殺", shortNumber(r.totalKills)],
      ["累計戰功", shortNumber(r.meritEarned)],
      ["最高等級", String(r.bestLevel)],
      ["戰場秘密", `${secrets.length} 個`],
    ];
    for (const [label, value] of rows) {
      const cell = el(totals, "div", "ending-total");
      el(cell, "div", "ending-total-label", label);
      el(cell, "div", "ending-total-value", value);
    }
    this.root.style.display = "flex";
    this.root.scrollTop = 0;
    this.shownAt = performance.now();
    this.sound?.play("victory");
  }

  hide(): void {
    this.root.style.display = "none";
  }

  private close(): void {
    if (performance.now() - this.shownAt < HOLD) return;
    this.sound?.play("uiPick");
    this.hide();
  }
}
