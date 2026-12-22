import { el } from "./dom";

/** How often the bar is redrawn (ms): by a timer, since the first load has no frames yet. */
const EVERY = 60;

/** The loading screen: what is loading and how far it has come. */
export class LoadingScreen {
  private readonly root: HTMLElement;
  private readonly label: HTMLElement;
  private readonly fill: HTMLElement;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(parent: HTMLElement) {
    // index.html draws the first loading screen before any script has arrived.
    document.getElementById("boot")?.remove();
    this.root = el(parent, "div", "loading");
    this.label = el(this.root, "div", "loading-label");
    this.fill = el(el(this.root, "div", "loading-track"), "div", "loading-fill");
    this.root.style.display = "none";
  }

  /** Show `text` over a bar that follows `progress` (0–1). */
  show(text: string, progress: () => number): void {
    this.hide();
    this.label.textContent = text;
    const draw = () => (this.fill.style.width = `${Math.min(1, progress()) * 100}%`);
    draw();
    this.timer = setInterval(draw, EVERY);
    this.root.style.display = "";
  }

  hide(): void {
    clearInterval(this.timer);
    this.root.style.display = "none";
  }
}
