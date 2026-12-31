import type { PixelArt } from "../content/icons";
import { artImage } from "./art";
import { button, el } from "./dom";

/** A leaf of the pause menu: something to look up. */
export interface Leaf {
  name: string;
  art: PixelArt;
  /** Writes it on `page`; false if there is nothing to say. */
  write: (page: HTMLElement) => boolean;
  /** Its picture just now, for a leaf that has another in another run. */
  face?: () => PixelArt;
}

/** The pause menu's leaves, one of them open; the others are pictures in the row above it. */
export class PausePages {
  private readonly root: HTMLDivElement;
  private readonly leaves: readonly (Leaf & { tab: HTMLButtonElement; page: HTMLDivElement })[];
  private open: Leaf | undefined;

  constructor(parent: HTMLElement, leaves: readonly Leaf[]) {
    this.root = el(parent, "div", "ui-pages");
    const tabs = el(this.root, "div", "ui-pages-tabs");
    this.leaves = leaves.map((leaf) => {
      const tab = button(tabs, "ui-pages-tab", "", () => {
        this.open = leaf;
        this.render();
      });
      tab.title = leaf.name;
      tab.append(artImage(leaf.art, "ui-pages-icon"));
      el(tab, "span", "", leaf.name);
      return { ...leaf, tab, page: el(this.root, "div", "ui-page") };
    });
  }

  render(): void {
    const full = this.leaves.filter(({ write, page, tab, face }) => {
      page.replaceChildren();
      const any = write(page);
      tab.style.display = any ? "" : "none";
      if (any && face) tab.querySelector("img")?.replaceWith(artImage(face(), "ui-pages-icon"));
      return any;
    });
    const open = full.find(({ name }) => name === this.open?.name) ?? full[0];
    for (const leaf of this.leaves) {
      leaf.tab.classList.toggle("on", leaf === open);
      leaf.page.style.display = leaf === open ? "" : "none";
    }
    this.root.style.display = open ? "" : "none";
  }
}
