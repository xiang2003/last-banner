import { LESSONS, type LessonId } from "../content/tutorial";
import { button, el } from "./dom";

/**
 * Draws the tutorial's current hint: over the battlefield, a small box low on the screen (below
 * the hero, above the loadout); on a draft, a line above the cards. The class `teach-<lesson>` on
 * the parent lights up the part of the UI the hint is about.
 */
export class TutorialView {
  private readonly field: HTMLDivElement;
  private readonly draft: HTMLDivElement;
  private shown: LessonId | null = null;

  /** `draftSlot`: the place for hints on the draft screen (GameUi.draftNote). */
  constructor(
    private readonly parent: HTMLElement,
    draftSlot: HTMLElement,
    private readonly onSkip: () => void,
  ) {
    this.field = el(parent, "div", "lesson lesson-field");
    this.draft = el(draftSlot, "div", "lesson lesson-draft");
    this.field.style.display = this.draft.style.display = "none";
  }

  show(id: LessonId | null): void {
    if (id === this.shown) return;
    if (this.shown) this.parent.classList.remove("teaching", `teach-${this.shown}`);
    this.shown = id;
    this.field.style.display = this.draft.style.display = "none";
    if (!id) return;
    this.parent.classList.add("teaching", `teach-${id}`);
    const lesson = LESSONS[id];
    const box = lesson.draft ? this.draft : this.field;
    box.replaceChildren();
    const body = el(box, "div", "lesson-body");
    el(body, "span", "lesson-title", lesson.title);
    // Every wording is there; the classes `touch` and `pad` on <html> pick one (watchTouch, PadControl).
    el(body, "span", "key", lesson.keys);
    el(body, "span", "touch-only", lesson.touch);
    el(body, "span", "pad-only", lesson.pad ?? lesson.keys);
    button(box, "lesson-skip", "跳過教學", this.onSkip);
    box.style.display = "";
  }
}
