import type { FactionId } from "../../content/army";
import type { Quality } from "../../content/gear";
import { button, el } from "../dom";

/** One thing on the shelves: a picture on a tile, and what there is to say about it. */
export interface Exhibit {
  id: string;
  /** The word on pointing at the tile; `label` also writes it under the picture. */
  name: string;
  label?: true;
  /** Extra classes of the tile. */
  look?: string;
  /** Whose colours the tile wears. */
  faction?: FactionId;
  /** How well it is made: the colour of its frame. */
  quality?: Quality;
  picture: (tile: HTMLElement) => void;
  describe: (panel: HTMLElement) => void;
}

/** Tiles that belong together. */
export interface Shelf {
  title?: string;
  /** Beside the title: how many of them have been found. */
  count?: string;
  /** An extra class (a battlefield's colours). */
  look?: string;
  exhibits: readonly Exhibit[];
}

/**
 * Tiles on shelves, and beside them the words about the one chosen. A picture is put on its tile when that
 * scrolls into view: a codex of portraits does not load every model to show its first row.
 */
export class Showcase {
  private readonly shelves: HTMLDivElement;
  private readonly panel: HTMLDivElement;
  private readonly pictures = new Map<Element, () => void>();
  private readonly watcher: IntersectionObserver;
  private readonly tiles = new Map<string, HTMLButtonElement>();
  /** Who is described. */
  private described = "";

  constructor(
    parent: HTMLElement,
    private readonly onPick: (id: string) => void,
  ) {
    this.shelves = el(parent, "div", "camp-shelves");
    this.panel = el(parent, "div", "camp-detail");
    this.watcher = new IntersectionObserver(
      (seen) => {
        for (const { target, isIntersecting } of seen) {
          if (!isIntersecting) continue;
          this.watcher.unobserve(target);
          this.pictures.get(target)?.();
          this.pictures.delete(target);
        }
      },
      { root: this.shelves, rootMargin: "80px" },
    );
  }

  /** Fill the shelves, with `chosen` described (or else the first of them). */
  show(shelves: readonly Shelf[], chosen?: string): void {
    this.watcher.disconnect();
    this.pictures.clear();
    this.tiles.clear();
    const { scrollTop } = this.shelves;
    this.shelves.replaceChildren();
    const all = shelves.flatMap((s) => s.exhibits);
    for (const shelf of shelves) {
      const box = el(this.shelves, "div", shelf.look ? `camp-shelf ${shelf.look}` : "camp-shelf");
      if (shelf.title) {
        const title = el(box, "div", "camp-shelf-title", shelf.title);
        if (shelf.count) el(title, "span", "camp-shelf-count", shelf.count);
      }
      const row = el(box, "div", "camp-tiles");
      for (const e of shelf.exhibits) this.tile(row, e);
    }
    // Bought something: the shelves are filled anew, and stay where they were.
    this.shelves.scrollTop = scrollTop;
    this.choose(all.find((e) => e.id === chosen) ?? all[0]);
  }

  /** Back to the first shelf (another set of things is about to be shown). */
  rewind(): void {
    this.shelves.scrollTop = 0;
  }

  /** Scroll until the chosen tile is in view. */
  reveal(): void {
    this.shelves.querySelector(".camp-tile.on")?.scrollIntoView({ block: "nearest" });
  }

  private tile(row: HTMLElement, exhibit: Exhibit): void {
    const { id, name, label, look, faction, quality } = exhibit;
    const tile = button(row, look ? `camp-tile ${look}` : "camp-tile", "", () => {
      this.choose(exhibit);
      this.onPick(id);
    });
    tile.title = name;
    tile.setAttribute("aria-label", name);
    if (faction) tile.dataset.faction = faction;
    if (quality !== undefined) tile.dataset.quality = String(quality);
    const face = el(tile, "span", "camp-face");
    if (label) el(tile, "span", "camp-tile-name", name);
    this.tiles.set(id, tile);
    this.pictures.set(tile, () => exhibit.picture(face));
    this.watcher.observe(tile);
  }

  private choose(exhibit: Exhibit | undefined): void {
    // Something was done to it: its description stays where it was read.
    const at = exhibit?.id === this.described ? this.panel.scrollTop : 0;
    this.described = exhibit?.id ?? "";
    this.panel.replaceChildren();
    delete this.panel.dataset.faction;
    delete this.panel.dataset.quality;
    if (!exhibit) return;
    if (exhibit.quality !== undefined) this.panel.dataset.quality = String(exhibit.quality);
    for (const [id, tile] of this.tiles) tile.classList.toggle("on", id === exhibit.id);
    exhibit.describe(this.panel);
    this.panel.scrollTop = at;
  }
}
