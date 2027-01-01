import type { Tape } from "../game/replay/tape";
import { database, Shelf, type Chest } from "./Shelf";

/** So many are kept; the oldest makes room for a new one. */
export const REELS = 12;

/** What was written down of a run, and when it was over (as on 戰史牆). */
export type KeptTape = Tape & { id: number };

/** 重演: the tapes of the last runs. */
export class TapeShelf extends Shelf<KeptTape> {
  constructor(chest: Chest<KeptTape> = database("lastBanner.tapes", "tapes")) {
    super(chest, REELS);
  }

  /** Those that `rules` can play. The others never will be again: they go. */
  async fit(rules: string): Promise<KeptTape[]> {
    const all = await this.list();
    try {
      await this.clear(all.filter(({ begin }) => begin.rules !== rules));
    } catch {
      // They stay, and nobody sees them.
    }
    return all.filter(({ begin }) => begin.rules === rules);
  }
}
