import type { Tale } from "../render/scrollPaint";
import { database, Shelf, type Chest } from "./Shelf";

/** So many are kept; the oldest makes room for a new one. */
export const SHELF = 12;

/** A scroll put away: its pictures as files. */
export type KeptScroll = Tale<ArrayBuffer> & { id: number };

/** 藏卷: the scrolls of the last runs. */
export class ScrollShelf extends Shelf<KeptScroll> {
  constructor(chest: Chest<KeptScroll> = database("lastBanner.scrolls", "scrolls")) {
    super(chest, SHELF);
  }
}
