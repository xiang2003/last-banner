import type { Way } from "../game/Pad";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Something beside the way counts so much farther than something along it. */
const ASIDE = 1.6;
/** An element that is this near to where the last one was took its place (px): a page drawn anew. */
const SAME = 24;

/** How far apart two stretches are (0: they overlap). */
const gap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, b0 - a1, a0 - b1);

/** Which of `boxes` somebody at `from` means who pushes `way` (-1: there is none that way). */
export function nextBox(from: Box, boxes: readonly Box[], way: Way): number {
  const across = way === "left" || way === "right";
  const sign = way === "right" || way === "down" ? 1 : -1;
  let best = -1;
  let least = Infinity;
  boxes.forEach((b, i) => {
    const dx = (b.left + b.right - from.left - from.right) / 2;
    const dy = (b.top + b.bottom - from.top - from.bottom) / 2;
    // Its middle lies beyond this one's edge, or it is beside it, not that way.
    const half = across ? from.right - from.left : from.bottom - from.top;
    if (sign * (across ? dx : dy) <= half / 2) return;
    const wide = gap(from.left, from.right, b.left, b.right);
    const high = gap(from.top, from.bottom, b.top, b.bottom);
    const cost =
      (across ? wide + ASIDE * high : high + ASIDE * wide) +
      0.3 * Math.abs(across ? dy : dx) +
      0.01 * Math.abs(across ? dx : dy);
    if (cost < least) {
      least = cost;
      best = i;
    }
  });
  return best;
}

/** Which of `boxes` in the first row below `from` is nearest to it (-1: there is nothing below). */
export function firstBelow(from: Box, boxes: readonly Box[]): number {
  const below = boxes.map(({ top }) => (top >= from.bottom - 2 ? top : Infinity));
  const row = Math.min(...below) + SAME;
  let best = -1;
  let least = Infinity;
  boxes.forEach((b, i) => {
    const aside = Math.abs(b.left + b.right - from.left - from.right);
    if (below[i] >= row || aside >= least) return;
    least = aside;
    best = i;
  });
  return best;
}

/** What an element can be scrolled in: the nearest box around it that is longer than it shows. */
function scrollerOf(e: Element | null): HTMLElement | null {
  for (let p = e instanceof HTMLElement ? e : null; p; p = p.parentElement)
    if (p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  return null;
}

/** Whether the point in the middle of `e` shows `e`, and nothing lies over it. */
function shows(e: HTMLElement): boolean {
  const { left, top, right, bottom } = e.getBoundingClientRect();
  if (right - left < 2 || bottom - top < 2) return false;
  const over = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
  return over !== null && e.contains(over);
}

/**
 * Walking through the menus without a pointer: one of the buttons in sight is marked, a push goes on to the
 * next one that way. What lies under something else is not in reach, so every screen, page and dialog works
 * without knowing of it.
 */
export class PadNav {
  private at: HTMLElement | null = null;
  private last: Box | null = null;
  /** What it lies in, from the inside out. */
  private around: HTMLElement[] = [];

  constructor(private readonly root: HTMLElement) {}

  /** Every button in reach, those in a list that has to be scrolled to included. */
  private reach(): HTMLElement[] {
    const all = this.root.querySelectorAll<HTMLElement>("button:not(:disabled), input");
    const open = new Map<HTMLElement, boolean>();
    return [...all].filter((e) => {
      if (e.getClientRects().length === 0 || getComputedStyle(e).visibility === "hidden") return false;
      if (shows(e)) return true;
      const list = scrollerOf(e);
      if (!list) return false;
      if (!open.has(list)) open.set(list, shows(list));
      return open.get(list)!;
    });
  }

  /** Keep something marked: what took the marked one's place, a card to draw, or what one would press first. */
  keep(): void {
    if (this.at?.isConnected && shows(this.at)) return;
    const here = this.reach();
    const [near] = this.nearest(here);
    const same = near && this.far(near) < SAME ? near : null;
    this.mark(
      same ??
        this.nearest(this.rest(here))[0] ??
        here.find((e) => e.matches(".ui-card, .camp-tab.on")) ??
        here.find((e) => e.matches(".primary")) ??
        here[0] ??
        null,
    );
  }

  move(way: Way): void {
    this.keep();
    if (!this.at) return;
    const here = this.reach().filter((e) => e !== this.at);
    const boxes = here.map((e) => e.getBoundingClientRect());
    const from = this.at.getBoundingClientRect();
    // From a tab one comes to the beginning of its page, however far aside that is.
    const k =
      way === "down" && this.at.matches(".camp-tab") ? firstBelow(from, boxes) : nextBox(from, boxes, way);
    if (k >= 0) this.mark(here[k]);
  }

  press(): void {
    this.keep();
    this.at?.click();
  }

  /** Move the list that the marked button is in, or else the one in the middle of the screen. */
  scroll(by: number): void {
    const middle = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    (scrollerOf(this.at) ?? scrollerOf(middle))?.scrollBy(0, by);
    if (!this.at || !this.last || shows(this.at)) return;
    // It has gone out of sight: on to the one that is nearest to where it was.
    const [next] = this.nearest(this.reach().filter(shows));
    if (next) this.mark(next);
  }

  /** How far `e` is from where the marked one was. */
  private far(e: HTMLElement): number {
    if (!this.last) return Infinity;
    const { left, top } = e.getBoundingClientRect();
    return Math.abs(left - this.last.left) + Math.abs(top - this.last.top);
  }

  /** `these`, the nearest to where the marked one was first. */
  private nearest(these: readonly HTMLElement[]): HTMLElement[] {
    return this.last ? these.toSorted((a, b) => this.far(a) - this.far(b)) : [];
  }

  /**
   * What is in reach in the smallest part of the page that is still there around the marked one, now that
   * it is gone: something was paid for, and the words about it were written anew.
   */
  private rest(here: readonly HTMLElement[]): HTMLElement[] {
    // (It is there, but something lies over it: that is what one means now.)
    if (this.at?.isConnected) return [];
    for (const part of this.around) {
      const inside = part.isConnected ? here.filter((e) => part.contains(e)) : [];
      if (inside.length > 0) return inside;
    }
    return [];
  }

  /** Nothing is marked: the pad was put down, or the screen is another one. */
  clear(): void {
    this.mark(null);
    this.last = null;
    this.around = [];
  }

  private mark(e: HTMLElement | null): void {
    this.at?.classList.remove("pad-at");
    this.at = e;
    if (!e) return;
    e.classList.add("pad-at");
    e.scrollIntoView({ block: "nearest", inline: "nearest" });
    const { left, top, right, bottom } = e.getBoundingClientRect();
    this.last = { left, top, right, bottom };
    this.around = [];
    for (let p = e.parentElement; p && p !== this.root; p = p.parentElement) this.around.push(p);
  }
}
