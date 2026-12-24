import { SWAP_MERIT } from "../content/bounties";
import { MENU_ICONS } from "../content/menuIcons";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import type { PortraitSource } from "../render/Portraits";
import { artImage, chip } from "./art";
import { poster } from "./bountyUi";
import { button, el } from "./dom";

/** Whether a click on `opener` would reach it: it is on the screen, and nothing lies over it. */
function onTop(opener: HTMLElement): boolean {
  const { x, y, width, height } = opener.getBoundingClientRect();
  return width > 0 && opener.contains(document.elementFromPoint(x + width / 2, y + height / 2));
}

/**
 * 懸賞榜, over the title and the selection screens: three posters on a board, each with a button to have another
 * put up instead. A button in the corner of those screens opens it (or B), once the first run is over.
 */
export class BountyBoard {
  private readonly root: HTMLDivElement;
  private readonly merit: HTMLSpanElement;
  private readonly row: HTMLDivElement;
  private readonly openers: HTMLButtonElement[] = [];

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly portraits: PortraitSource,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "news");
    this.root.addEventListener("click", (e) => {
      if (e.target === this.root) this.close();
    });
    const panel = el(this.root, "div", "bounty-board");
    const head = el(panel, "div", "bounty-head");
    el(head, "span", "bounty-title", "懸賞榜");
    this.merit = el(head, "span", "bounty-merit");
    this.row = el(panel, "div", "bounty-row");
    const foot = el(panel, "div", "bounty-foot");
    el(foot, "span", "", "在一局內做到，結算時就發賞金。");
    button(foot, "menu-button small primary", "知道了", () => this.close(), "Enter");
    // Ahead of everyone else: the keys of the screen behind it wait.
    window.addEventListener(
      "keydown",
      (e) => {
        if (this.visible) {
          e.stopImmediatePropagation();
          if (e.code === "Enter" || e.code === "Escape" || e.code === "KeyB") this.close();
        } else if (e.code === "KeyB" && this.openers.some(onTop)) this.open();
      },
      true,
    );
    this.root.style.display = "none";
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** The button that opens it, for a corner of one of the screens. */
  opener(parent: HTMLElement): void {
    const b = button(parent, "menu-button small bounty-open", "懸賞", () => this.open(), "B");
    b.prepend(artImage(MENU_ICONS.wanted, "chip-icon"));
    this.openers.push(b);
    this.refresh();
  }

  /** One of the screens is up. */
  refresh(): void {
    const { runs } = this.progress.data.records;
    for (const b of this.openers) b.style.display = runs > 0 ? "" : "none";
  }

  open(): void {
    this.sound?.play("uiMove");
    this.root.style.display = "flex";
    this.render();
  }

  private close(): void {
    this.root.style.display = "none";
    this.sound?.play("uiMove");
  }

  private render(): void {
    const { merit } = this.progress.data;
    this.merit.replaceChildren();
    chip(this.merit, MENU_ICONS.medal, merit.toLocaleString("en-US"), "戰功");
    this.row.replaceChildren();
    for (const bounty of this.progress.bounties) {
      const paper = poster(this.row, bounty, this.portraits);
      const swap = button(paper, "bounty-swap", "", () => {
        if (!this.progress.swapBounty(bounty.tier)) return;
        this.sound?.play("uiPick");
        this.render();
      });
      swap.title = `花 ${SWAP_MERIT} 戰功換一張`;
      swap.setAttribute("aria-label", swap.title);
      swap.append(artImage(MENU_ICONS.dice, "chip-icon"));
      chip(swap, MENU_ICONS.medal, String(SWAP_MERIT));
      swap.disabled = merit < SWAP_MERIT;
    }
  }
}
