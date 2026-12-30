import type { PixelArt } from "../content/icons";
import { MENU_ICONS } from "../content/menuIcons";
import type { StageId } from "../content/stages";
import { artImage } from "./art";
import { el } from "./dom";

/**
 * A way to play beside the battlefields: a tile of its own behind theirs on the stage select. A new one is
 * an object like this in a file of its own (marchMode.ts shows how) and a line where main.ts makes the screen.
 */
export interface Mode {
  /** Kept in the save as what was picked last, and the class of its tile (`stage-<id>`). */
  readonly id: string;
  readonly name: string;
  readonly icon: PixelArt;
  /** Whether it can be set out for. */
  open: () => boolean;
  /** How often it was won (a flag on its tile; 0: none). */
  wins: () => number;
  /** In words, beneath its name: `who` takes a line and the chips, `side` the rest (while it is locked: `needed`). */
  describe: (who: HTMLElement, side: HTMLElement) => void;
  /** What the button to set out says (default: 出征). */
  readonly go?: string;
  /** The battlefield the hero stands on while it is looked at (default: the one picked last). */
  land?: () => StageId;
  start: () => void;
}

/** What has to be done before a way to play opens. */
export function needed(side: HTMLElement, text: string): void {
  const need = el(side, "div", "pick-need");
  need.append(artImage(MENU_ICONS.lock, "chip-icon", "未開啟"));
  el(need, "span", "", text);
}
