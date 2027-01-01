import { CAMERA_ICON } from "../../content/photoIcons";
import { REPLAY_ICONS } from "../../content/replayIcons";
import type { PixelArt } from "../../content/icons";
import type { SoundSink } from "../../feel/Feel";
import { artImage } from "../art";
import { button, clock, el } from "../dom";
import type { Stop, Theatre } from "./Theatre";

/** An arrow key goes so far (s). */
const LEAP = 10;
/** How long the keys are told (s). */
const TOLD = 7;
/** A press that moves no further than this (px) is a tap. */
const TAP = 8;
/** So near to a moment on the time line (px) it is meant. */
const NEAR = 9;
/** Keys that are somebody else's here, too: mute, and the frame counter. */
const OTHERS: ReadonlySet<string> = new Set(["KeyM", "KeyH", "F5", "F11", "F12"]);

const rateText = (rate: number) => (rate === 0.5 ? "½×" : `${rate}×`);

/**
 * 重演: the time line with the run's great moments on it, and what one does with it. It lies over the whole
 * picture: a tap stops it, a drag looks around, and nothing below gets any of that.
 */
export class ReplayBar {
  private readonly root: HTMLDivElement;
  private readonly name: HTMLDivElement;
  private readonly sign: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly play: HTMLButtonElement;
  private readonly rate: HTMLButtonElement;
  private readonly film: HTMLButtonElement;
  private readonly line: HTMLDivElement;
  private readonly fill: HTMLDivElement;
  private readonly needle: HTMLDivElement;
  private readonly flag: HTMLDivElement;
  private readonly marks: HTMLDivElement;
  private readonly clock: HTMLSpanElement;
  private readonly now: HTMLSpanElement;
  private readonly of: HTMLSpanElement;
  private readonly shown = new Map<string, string>();
  private ticks: { stop: Stop; mark: HTMLElement }[] = [];
  /** Where a finger on the time line points at (share of it). */
  private aim: number | null = null;
  private since = 0;

  constructor(
    parent: HTMLElement,
    private readonly theatre: Theatre,
    private readonly host: {
      leave: () => void;
      /** 存成影片: begin with it, or that was all (undefined: this browser cannot). */
      film: (() => void) | undefined;
      /** Take a picture of this moment. */
      photo: () => void;
      /** How long the film is so far (s; null: none is being made). */
      filmed: () => number | null;
      /** How many metres of the field a pixel of the window is, across and down it. */
      scale: () => { x: number; z: number };
    },
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "reel");
    this.name = el(this.root, "div", "reel-name");
    this.sign = el(this.root, "div", "reel-sign");
    this.hint = el(this.root, "div", "reel-hint");
    el(this.hint, "span", "key", "空白鍵 暫停　←→ 十秒　↑↓ 快慢　N 下一刻　V 錄影　Esc 離開");
    el(this.hint, "span", "touch-only", "點畫面暫停　拖曳畫面四處看");
    const bar = el(this.root, "div", "reel-bar");
    const act = (does: () => void) => () => {
      this.sound?.play("uiMove");
      does();
    };
    const tool = (art: PixelArt, title: string, name: string, does: () => void) => {
      const b = button(bar, `reel-button ${name}`, "", act(does));
      b.append(artImage(art, "reel-icon"));
      b.title = title;
      b.setAttribute("aria-label", title);
      return b;
    };
    tool(REPLAY_ICONS.back, "上一刻", "back", () => theatre.leap(-1));
    this.play = tool(REPLAY_ICONS.pause, "暫停", "play", () => theatre.toggle());
    tool(REPLAY_ICONS.next, "下一刻", "next", () => theatre.leap(1));
    this.line = el(bar, "div", "reel-line");
    const track = el(this.line, "div", "reel-track");
    this.fill = el(track, "div", "reel-fill");
    this.marks = el(track, "div", "reel-marks");
    this.needle = el(track, "div", "reel-needle");
    this.flag = el(track, "div", "reel-flag");
    this.clock = el(bar, "span", "reel-clock");
    this.now = el(this.clock, "span", "");
    this.of = el(this.clock, "span", "reel-of");
    this.rate = button(
      bar,
      "reel-button rate",
      "1×",
      act(() => theatre.hurry(1, true)),
    );
    this.rate.title = "快慢";
    this.film = button(
      bar,
      "reel-button film",
      "",
      act(() => this.host.film?.()),
    );
    this.film.append(el(this.film, "span", "reel-dot"));
    this.film.title = "存成影片";
    this.film.setAttribute("aria-label", "存成影片");
    if (!this.host.film) this.film.style.display = "none";
    tool(CAMERA_ICON, "留影", "snap", () => this.host.photo());
    tool(REPLAY_ICONS.leave, "離開", "leave", () => this.host.leave());
    this.listen();
    this.close();
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  open(): void {
    this.root.style.display = "";
    this.since = 0;
    this.aim = null;
    this.shown.clear();
    this.marks.replaceChildren();
    const { stops, length } = this.theatre;
    this.ticks = stops.map((stop) => {
      const mark = el(this.marks, "span", `reel-mark ${stop.kind}`);
      mark.style.left = `${(stop.at / length) * 100}%`;
      return { stop, mark };
    });
  }

  close(): void {
    this.root.style.display = "none";
  }

  /** Once a frame, `dt` seconds after the last. */
  update(dt: number): void {
    const { theatre, aim } = this;
    this.since += dt;
    const { at, length } = theatre;
    const share = length > 0 ? at / length : 0;
    this.fill.style.width = this.needle.style.left = `${share * 100}%`;
    this.set(this.rate, "rate", rateText(theatre.rate));
    this.rate.classList.toggle("on", theatre.rate !== 1);
    const filmed = this.host.filmed();
    this.film.classList.toggle("on", filmed !== null);
    this.clock.classList.toggle("films", filmed !== null);
    this.set(this.now, "now", clock(filmed ?? at));
    this.set(this.of, "of", filmed === null ? ` / ${clock(length)}` : "　錄影中");
    const still = theatre.still && !theatre.rushing;
    this.draw(theatre.over ? "again" : still ? "play" : "pause");
    this.root.classList.toggle("still", still);
    const sign = theatre.rushing
      ? "快轉中…"
      : theatre.astray
        ? "從這裡起，和當時打的不一樣了"
        : theatre.over
          ? "播完了"
          : "";
    this.set(this.sign, "sign", sign);
    this.sign.classList.toggle("on", sign !== "");
    this.hint.classList.toggle("told", this.since > TOLD);
    // The moment one is at, or the one somebody points at.
    const pointed = aim === null ? undefined : this.near(aim);
    const { passing } = theatre;
    for (const { stop, mark } of this.ticks)
      mark.classList.toggle("on", stop === (pointed ? pointed.stop : passing));
    const name = aim === null ? (passing?.title ?? "") : "";
    if (name) this.set(this.name, "name", name);
    this.name.classList.toggle("on", name !== "");
    this.flag.classList.toggle("on", aim !== null);
    if (aim === null) return;
    const time = clock((pointed?.stop.at ?? aim * length) + 0.01);
    this.set(this.flag, "flag", pointed ? `${pointed.stop.title}　${time}` : time);
    this.flag.style.left = `${aim * 100}%`;
  }

  /** The moment whose mark is next to this share of the time line. */
  private near(share: number): { stop: Stop; mark: HTMLElement } | undefined {
    const { length } = this.theatre;
    const wide = this.line.clientWidth;
    const off = ({ stop }: { stop: Stop }) => Math.abs(stop.at / length - share) * wide;
    const best = this.ticks.toSorted((a, b) => off(a) - off(b))[0];
    return best && off(best) <= NEAR ? best : undefined;
  }

  private draw(icon: "play" | "pause" | "again"): void {
    if (this.shown.get("icon") === icon) return;
    this.shown.set("icon", icon);
    const title = { play: "播放", pause: "暫停", again: "重看一次" }[icon];
    this.play.replaceChildren(artImage(REPLAY_ICONS[icon], "reel-icon"));
    this.play.title = title;
    this.play.setAttribute("aria-label", title);
  }

  private set(target: HTMLElement, key: string, text: string): void {
    if (this.shown.get(key) === text) return;
    this.shown.set(key, text);
    target.textContent = text;
  }

  private listen(): void {
    const { theatre, line, root } = this;
    // The time line: wherever the finger is lifted one goes to.
    const shareAt = (e: PointerEvent) => {
      const { left, width } = line.getBoundingClientRect();
      return Math.min(1, Math.max(0, (e.clientX - left) / width));
    };
    let drags = false;
    line.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      drags = true;
      line.setPointerCapture(e.pointerId);
      this.aim = shareAt(e);
    });
    line.addEventListener("pointermove", (e) => {
      if (drags || e.pointerType === "mouse") this.aim = shareAt(e);
    });
    line.addEventListener("pointerleave", () => {
      if (!drags) this.aim = null;
    });
    line.addEventListener("pointercancel", () => {
      drags = false;
      this.aim = null;
    });
    line.addEventListener("pointerup", (e) => {
      if (!drags) return;
      drags = false;
      const share = shareAt(e);
      this.aim = e.pointerType === "mouse" ? share : null;
      theatre.go(this.near(share)?.stop.at ?? share * theatre.length);
    });
    // The picture: a tap stops it, and a drag looks around.
    let pull: { id: number; x: number; y: number; far: number } | null = null;
    root.addEventListener("pointerdown", (e) => {
      if (e.target === root) pull = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
    });
    root.addEventListener("pointermove", (e) => {
      if (pull?.id !== e.pointerId) return;
      const [dx, dy] = [e.clientX - pull.x, e.clientY - pull.y];
      pull = { id: pull.id, x: e.clientX, y: e.clientY, far: pull.far + Math.hypot(dx, dy) };
      if (pull.far <= TAP) return;
      const { x, z } = this.host.scale();
      theatre.stroll(-dx * x, -dy * z);
    });
    root.addEventListener("pointerup", (e) => {
      if (pull?.id === e.pointerId && pull.far <= TAP) theatre.toggle();
      pull = null;
    });
    root.addEventListener("pointercancel", () => (pull = null));
    // Ahead of everybody else: no key here means what it does in a run.
    window.addEventListener(
      "keydown",
      (e) => {
        if (!this.visible || OTHERS.has(e.code)) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        this.press(e.code);
      },
      { capture: true },
    );
  }

  private press(code: string): void {
    const { theatre } = this;
    if (code === "Escape") this.host.leave();
    else if (code === "Space" || code === "Enter") theatre.toggle();
    else if (code === "ArrowLeft" || code === "KeyA") theatre.skip(-LEAP);
    else if (code === "ArrowRight" || code === "KeyD") theatre.skip(LEAP);
    else if (code === "ArrowUp" || code === "KeyW") theatre.hurry(1);
    else if (code === "ArrowDown" || code === "KeyS") theatre.hurry(-1);
    else if (code === "KeyX") theatre.hurry(1, true);
    else if (code === "KeyV") this.host.film?.();
    else if (code === "KeyP") this.host.photo();
    else if (code === "KeyN") theatre.leap(1);
    else if (code === "KeyB") theatre.leap(-1);
    else if (code === "Home") theatre.go(0);
    else return;
    this.sound?.play("uiMove");
  }
}
