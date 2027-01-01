import { HEROES } from "../content/heroes";
import { LETTER_ICON } from "../content/letterIcons";
import { SCHOOLS } from "../content/schools";
import { stageDef } from "../content/stages";
import { TALE_ICONS } from "../content/taleIcons";
import type { SoundSink } from "../feel/Feel";
import type { Letter } from "../meta/letter";
import type { Letterbox } from "../meta/Letterbox";
import type { PortraitSource } from "../render/Portraits";
import { artImage, portrait } from "./art";
import { button, el, keyLabel } from "./dom";
import { deed, letterCloth, LETTER_NAME, place } from "./letterUi";

/** 戰書, unfolded over the title screen: who dares one to do what. Enter takes it up, Esc leaves it for later. */
export class LetterSheet {
  private readonly root: HTMLDivElement;
  private readonly page: HTMLDivElement;
  private readonly answerButton: HTMLButtonElement;
  private readonly laterButton: HTMLButtonElement;

  constructor(
    parent: HTMLElement,
    private readonly box: Letterbox,
    private readonly portraits: PortraitSource,
    private readonly answer: (letter: Letter) => void,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "news letter");
    this.root.addEventListener("click", (e) => {
      if (e.target === this.root) this.close();
    });
    const sheet = el(this.root, "div", "letter-sheet");
    this.page = el(sheet, "div", "letter-page");
    const foot = el(sheet, "div", "letter-foot");
    this.answerButton = button(foot, "menu-button primary", "應戰", () => this.accept(), "Enter");
    this.laterButton = button(foot, "menu-button", "", () => this.close(), "Esc");
    // Ahead of everyone else: Enter on the title screen behind it would set out.
    window.addEventListener(
      "keydown",
      (e) => {
        if (!this.visible) return;
        e.stopImmediatePropagation();
        const whole = this.answerButton.style.display !== "none";
        if (e.code === "Enter" && whole) this.accept();
        else if (e.code === "Enter" || e.code === "Escape") this.close();
      },
      true,
    );
    this.root.style.display = "none";
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** The title screen is up: unfold what has just come. */
  offer(): boolean {
    const { box } = this;
    if (!box.fresh && !box.torn) return false;
    this.unfold(box.torn ? null : box.waiting);
    return true;
  }

  /** Read the one that waits once more. */
  open(): void {
    if (this.box.waiting) this.unfold(this.box.waiting);
  }

  private unfold(letter: Letter | null): void {
    const { box, page } = this;
    box.fresh = false;
    box.torn = false;
    page.replaceChildren();
    const head = el(page, "div", "letter-head");
    head.append(artImage(LETTER_ICON, "letter-seal"));
    el(head, "span", "", LETTER_NAME);
    this.answerButton.style.display = letter ? "" : "none";
    keyLabel(this.laterButton, letter ? "改天" : "知道了", letter ? "Esc" : "Enter");
    if (letter) this.write(letter);
    else {
      el(page, "div", "letter-deed", "這封信在路上扯壞了");
      el(page, "div", "letter-terms", "連結少了一截，讀不出來。請對方再傳一次。");
    }
    this.root.style.display = "flex";
    this.sound?.play("scrollSeal");
  }

  private write(letter: Letter): void {
    const { hero, stage, tale, school } = letter;
    const { page } = this;
    const row = el(page, "div", "letter-row");
    letterCloth(row, letter, 2);
    portrait(el(row, "span", "letter-face"), this.portraits, { kind: "hero", id: hero });
    const goal = el(row, "span", "letter-face");
    if (tale) goal.append(artImage(TALE_ICONS[hero], "letter-sign"));
    else portrait(goal, this.portraits, { kind: "enemy", id: stageDef(stage).finalBoss });
    const way = school ? `（${SCHOOLS[school].name}）` : "";
    el(page, "div", "letter-place", `${HEROES[hero].name}${way}　${place(letter)}`);
    el(page, "div", "letter-deed", deed(letter));
    el(
      page,
      "div",
      "letter-terms",
      tale
        ? "同一段故事，同一個開頭。做得比對方更好！"
        : "同一個戰場，同一批敵人。英雄和全滿的營地都借你用。",
    );
  }

  private accept(): void {
    const letter = this.box.waiting;
    this.root.style.display = "none";
    if (letter) this.answer(letter);
  }

  private close(): void {
    this.root.style.display = "none";
    this.sound?.play("uiMove");
  }
}
