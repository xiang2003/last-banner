import type { Session } from "../game/Session";
import type { Letter } from "../meta/letter";
import { el } from "./dom";
import { deed, letterCloth, LETTER_NAME } from "./letterUi";

/**
 * 戰書 while it is being answered: how far ahead of its writer one was at the last full minute, in slain
 * enemies; in a story, what has to be done better. It also keeps the minutes of this run for the next letter.
 */
export class LetterHud {
  private readonly root: HTMLDivElement;
  private readonly cloth: HTMLSpanElement;
  private readonly words: HTMLSpanElement;
  private letter: Letter | null = null;
  private slain: number[] = [];

  constructor(parent: HTMLElement) {
    this.root = el(parent, "div", "ui-letter");
    this.cloth = el(this.root, "span", "ui-letter-cloth");
    this.words = el(this.root, "span", "");
    this.begin(null);
  }

  /** Enemies slain by the end of every full minute so far. */
  get pace(): readonly number[] {
    return this.slain;
  }

  /** A new run: the answer to `letter`, if it is one. */
  begin(letter: Letter | null): void {
    this.letter = letter;
    this.slain = [];
    this.cloth.replaceChildren();
    this.root.style.display = letter ? "" : "none";
    if (!letter) return;
    letterCloth(this.cloth, letter, 1);
    this.root.title = `${LETTER_NAME}：${deed(letter)}`;
    this.say(letter.tale ? `對方 ${deed(letter)}` : "", "");
  }

  update({ elapsed, kills, state }: Session): void {
    const { letter, slain } = this;
    while (slain.length < Math.floor(elapsed / 60)) slain.push(kills);
    if (!letter || letter.tale || state !== "playing") return;
    const at = Math.min(slain.length, letter.pace.length);
    if (elapsed > letter.score)
      this.say(letter.won ? "他已打贏" : "比他久了", letter.won ? "behind" : "ahead");
    else if (at > 0) {
      const ahead = slain[at - 1] - letter.pace[at - 1];
      this.say(`${ahead < 0 ? "−" : "+"}${Math.abs(ahead)}`, ahead < 0 ? "behind" : "ahead");
    }
  }

  private say(text: string, tone: string): void {
    if (this.words.textContent === text) return;
    this.words.textContent = text;
    this.words.className = tone;
  }
}
