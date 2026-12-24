import { MENU_ICONS } from "../content/menuIcons";
import type { SoundSink } from "../feel/Feel";
import { SCROLL_HEIGHT } from "../render/scrollPaint";
import { artImage } from "./art";
import { button, el } from "./dom";

/** Left alone it is unrolled by itself, so many of its heights a second, after it has opened (s). */
const PACE = 0.26;
const OPENS = 1.5;
/** An arrow key moves it this share of what is seen of it. */
const LEAP = 0.6;

/**
 * The painted scroll of a run, laid out over the results: it opens from the right, as such a scroll is read,
 * and goes on to the left by itself until somebody takes hold of it.
 */
export class ScrollView {
  private readonly root: HTMLDivElement;
  private readonly paper: HTMLDivElement;
  private canvas: HTMLCanvasElement | null = null;
  private name = "";
  /** It is unrolled by itself; or on its way to where an arrow key sent it. */
  private rolling = false;
  private goal: number | null = null;
  private last = 0;
  private wait = 0;
  private at = 0;

  constructor(
    parent: HTMLElement,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "scroll-view");
    const laid = el(this.root, "div", "scroll-laid");
    el(laid, "div", "scroll-rod");
    this.paper = el(laid, "div", "scroll-paper");
    el(laid, "div", "scroll-rod");
    const buttons = el(this.root, "div", "scroll-buttons");
    const save = button(buttons, "menu-button", "存成圖片", () => void this.save());
    save.prepend(artImage(MENU_ICONS.install, "chip-icon"));
    button(buttons, "menu-button primary", "收起", () => this.close(), "Esc");
    this.root.addEventListener("click", (e) => e.target === this.root && this.close());
    // Whoever takes hold of it unrolls it themselves.
    const take = () => {
      this.rolling = false;
      this.goal = null;
    };
    for (const type of ["pointerdown", "wheel"]) this.paper.addEventListener(type, take, { passive: true });
    this.paper.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" && e.buttons === 1) this.paper.scrollLeft -= e.movementX;
    });
    this.paper.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.paper.scrollLeft -= e.deltaY;
      },
      { passive: true },
    );
    // Ahead of everyone else: the keys of the screen behind it wait.
    window.addEventListener(
      "keydown",
      (e) => {
        if (!this.visible) return;
        e.stopImmediatePropagation();
        if (e.code === "Escape" || e.code === "Enter") this.close();
        else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
          this.rolling = false;
          const by = this.paper.clientWidth * LEAP * (e.code === "ArrowLeft" ? -1 : 1);
          const end = this.paper.scrollWidth - this.paper.clientWidth;
          this.at = this.paper.scrollLeft;
          this.goal = Math.min(end, Math.max(0, (this.goal ?? this.at) + by));
        }
      },
      true,
    );
    this.root.style.display = "none";
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** Lay out what `paint` paints, as large as this screen can show it; `name` is what it is kept under. */
  open(paint: (scale: number) => HTMLCanvasElement, name: string): void {
    this.name = name;
    this.root.classList.remove("open");
    this.root.style.display = "";
    const dots = (this.paper.clientHeight * devicePixelRatio) / SCROLL_HEIGHT;
    this.canvas = paint(Math.min(2, Math.max(1, Math.round(dots * 2) / 2)));
    this.paper.replaceChildren(this.canvas);
    this.sound?.play("uiMove");
    this.paper.scrollLeft = this.at = this.canvas.width;
    this.goal = null;
    this.rolling = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.wait = OPENS;
    this.last = performance.now();
    requestAnimationFrame(() => {
      this.root.classList.add("open");
      this.roll();
    });
  }

  close(): void {
    this.root.style.display = "none";
    this.paper.replaceChildren();
    this.canvas = null;
  }

  private readonly roll = (): void => {
    if (!this.canvas) return;
    requestAnimationFrame(this.roll);
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.wait -= dt;
    if (this.goal !== null) {
      this.at += (this.goal - this.at) * (1 - Math.exp(-9 * dt));
      if (Math.abs(this.goal - this.at) < 1) this.goal = null;
    } else if (this.rolling) {
      // While it opens it stays at its beginning, on the right.
      const end = this.paper.scrollWidth - this.paper.clientWidth;
      this.at =
        this.wait > 0 ? end : Math.max(0, Math.min(end, this.at) - PACE * this.paper.clientHeight * dt);
    } else return;
    this.paper.scrollLeft = this.at;
  };

  /** Keep it as a picture: a phone asks where to send it, a computer puts it with the downloads. */
  private async save(): Promise<void> {
    const { canvas, name } = this;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92));
    if (!blob) return;
    const file = new File([blob], `${name}.jpg`, { type: blob.type });
    if (document.documentElement.classList.contains("touch") && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => undefined);
      return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }
}
