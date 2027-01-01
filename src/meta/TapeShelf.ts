import type { Tape } from "../game/replay/tape";
import { database, Shelf, type Chest } from "./Shelf";

/** So many are kept; the oldest makes room for a new one. */
export const REELS = 12;

/**
 * The same rules by other marks: what 2.14.0 called today's (since then there is the yard, which no run of
 * before knows of), and 2.13.0 (when the camp was still reckoned in).
 */
export const ONCE: Readonly<Record<string, readonly string[]>> = {
  "66c6662fcaae": ["45656f8f9c6c", "1d3536d27587"],
};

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
    const marks = new Set([rules, ...(ONCE[rules] ?? [])]);
    const plays = ({ begin }: KeptTape) => marks.has(begin.rules);
    try {
      await this.clear(all.filter((tape) => !plays(tape)));
    } catch {
      // They stay, and nobody sees them.
    }
    return all.filter(plays);
  }
}
