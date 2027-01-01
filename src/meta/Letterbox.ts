import { openLetter, sealLetter, type Letter } from "./letter";

const KEY = "lastBanner.letter";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The link a letter is sent as, seen from the page at `base`. */
export const letterLink = (letter: Letter, base: string): string => `${base}#d=${sealLetter(letter)}`;

/** 戰書 that came in: the last one, until it has been beaten, in this browser and outside of the save. */
export class Letterbox {
  waiting: Letter | null = null;
  /** It has not been looked at yet. */
  fresh = false;
  /** A link came that cannot be read: cut short on its way, or from a later version of the game. */
  torn = false;

  constructor(private readonly store: Store | undefined) {
    try {
      this.waiting = openLetter(store?.getItem(KEY) ?? "");
    } catch {
      // (Without a store it waits as long as the page is open.)
    }
  }

  /** What stands behind the # of the address: true if it was a letter, whole or torn. */
  take(hash: string): boolean {
    const code = /^#d=([\w-]*)/.exec(hash)?.[1];
    if (code === undefined) return false;
    const letter = openLetter(code);
    this.fresh = letter !== null;
    this.torn = letter === null;
    if (letter) this.keep(letter);
    return true;
  }

  /** Nobody waits for an answer to `letter` any more. */
  settle(letter: Letter): void {
    if (this.waiting && sealLetter(this.waiting) === sealLetter(letter)) this.keep(null);
  }

  private keep(letter: Letter | null): void {
    this.waiting = letter;
    try {
      if (letter) this.store?.setItem(KEY, sealLetter(letter));
      else this.store?.removeItem(KEY);
    } catch {
      // (Full, or forbidden.)
    }
  }
}
