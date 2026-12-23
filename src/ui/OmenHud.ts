import { OMEN_ICONS } from "../content/omenIcons";
import { OMEN, OMENS, type OmenId } from "../content/omens";
import type { Session } from "../game/Session";
import { drawPixelArt } from "../render/markers";
import { clock, el } from "./dom";

const icons = new Map<OmenId, string>();

/** An omen's icon as an image (painted once). */
export function omenIconUrl(id: OmenId): string {
  let url = icons.get(id);
  if (!url) icons.set(id, (url = drawPixelArt(OMEN_ICONS[id]).toDataURL()));
  return url;
}

/**
 * 天降異象 on the HUD: a notice that says what is coming and what to do about it, and while the omen
 * rules a chip with its name and the time left, in the place of the boss countdown. Neither shows
 * inside 通天塔. GameUi owns it.
 */
export class OmenHud {
  private readonly chip: HTMLDivElement;
  private readonly chipIcon: HTMLImageElement;
  private readonly chipName: HTMLSpanElement;
  private readonly chipTime: HTMLSpanElement;
  private readonly chipFill: HTMLDivElement;
  private readonly notice: HTMLDivElement;
  private readonly noticeIcon: HTMLImageElement;
  private readonly noticeName: HTMLDivElement;
  private readonly noticeText: HTMLDivElement;
  private readonly noticeAdvice: HTMLDivElement;
  private shown: OmenId | null = null;
  private stage = "";

  constructor(
    root: HTMLElement,
    private readonly countdown: HTMLElement,
    private readonly session: Session,
  ) {
    this.chip = el(root, "div", "ui-omen");
    this.chipIcon = el(this.chip, "img", "ui-omen-icon");
    this.chipName = el(this.chip, "span", "ui-omen-name");
    this.chipTime = el(this.chip, "span", "ui-omen-time");
    this.chipFill = el(this.chip, "div", "ui-omen-fill");
    countdown.after(this.chip);

    this.notice = el(root, "div", "ui-omen-notice");
    this.notice.setAttribute("role", "status");
    this.noticeIcon = el(this.notice, "img", "ui-omen-notice-icon");
    const words = el(this.notice, "div", "ui-omen-notice-words");
    this.noticeName = el(words, "div", "ui-omen-notice-name");
    this.noticeText = el(words, "div", "ui-omen-notice-text");
    this.noticeAdvice = el(words, "div", "ui-omen-notice-advice");
  }

  update(): void {
    const { omens, state } = this.session;
    const over = state === "dead" || state === "won";
    const id = omens.showing && !over ? omens.id : null;
    if (id !== this.shown) this.show(id);
    // on: the chip alone (a draft covers the field, and the words wait for its end).
    const stage = !id
      ? ""
      : state !== "playing"
        ? "on"
        : omens.phase === "coming"
          ? "coming"
          : omens.ruled < OMEN.noticeFor
            ? "new"
            : "on";
    if (stage !== this.stage) {
      this.stage = stage;
      this.notice.classList.toggle("show", stage === "coming" || stage === "new");
      this.chip.classList.toggle("show", id !== null);
      this.chip.classList.toggle("coming", stage === "coming");
      // The boss countdown gives its line to the chip.
      this.countdown.classList.toggle("behind", id !== null);
    }
    if (!id) return;
    const coming = omens.phase === "coming";
    const time = coming ? `${Math.ceil(omens.left)} 秒後` : clock(Math.ceil(omens.left));
    if (this.chipTime.textContent !== time) this.chipTime.textContent = time;
    const share = coming ? 1 : omens.left / OMEN.seconds;
    this.chipFill.style.transform = `scaleX(${Math.max(0, share).toFixed(3)})`;
  }

  private show(id: OmenId | null): void {
    this.shown = id;
    if (!id) return;
    const { name, text, advice } = OMENS[id];
    const url = omenIconUrl(id);
    this.chipIcon.src = this.noticeIcon.src = url;
    this.chipName.textContent = name;
    this.noticeName.textContent = `天降異象　${name}`;
    this.noticeText.textContent = text;
    this.noticeAdvice.textContent = advice;
  }
}
