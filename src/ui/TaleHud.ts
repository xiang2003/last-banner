import { TALE_ICONS } from "../content/taleIcons";
import { TALE, TALES_NAME, type TaleDef } from "../content/tales";
import type { Session } from "../game/Session";
import { artImage } from "./art";
import { clock, el } from "./dom";

/** How long the words about a story stay once it goes on (s). */
const STAYS = 3.2;

/** What is counted in a story, in words. */
export const taleCount = ({ unit }: Pick<TaleDef, "unit">, score: number): string => {
  const close = unit.startsWith("%");
  return `${score}${close ? "" : " "}${unit}`;
};

/**
 * 英雄外傳 on the HUD: what is counted, the medals it is worth so far and how long it goes on, where the boss
 * countdown is on a battlefield; at its beginning its name and what to do. GameUi owns it. (It looks like a
 * rift's: see RiftHud.)
 */
export class TaleHud {
  private readonly chip: HTMLDivElement;
  private readonly sign: HTMLSpanElement;
  private readonly count: HTMLSpanElement;
  private readonly stars: HTMLSpanElement[] = [];
  private readonly time: HTMLSpanElement;
  private readonly fill: HTMLDivElement;
  private readonly notice: HTMLDivElement;
  private readonly noticeSign: HTMLSpanElement;
  private readonly name: HTMLDivElement;
  private readonly goal: HTMLDivElement;
  private shown: TaleDef | null = null;
  private words = "";
  private won = -1;

  constructor(
    root: HTMLElement,
    after: HTMLElement,
    private readonly session: Session,
  ) {
    this.chip = el(root, "div", "ui-omen ui-rift ui-tale");
    this.sign = el(this.chip, "span", "ui-tale-sign");
    this.count = el(this.chip, "span", "ui-omen-name");
    const stars = el(this.chip, "span", "ui-rift-stars");
    for (let k = 0; k < 3; k++) this.stars.push(el(stars, "span", "ui-rift-star", "★"));
    this.time = el(this.chip, "span", "ui-omen-time");
    this.fill = el(this.chip, "div", "ui-omen-fill");
    after.after(this.chip);

    this.notice = el(root, "div", "ui-omen-notice ui-rift-notice ui-tale-notice");
    this.notice.setAttribute("role", "status");
    this.noticeSign = el(this.notice, "span", "ui-tale-sign");
    const words = el(this.notice, "div", "ui-omen-notice-words");
    this.name = el(words, "div", "ui-omen-notice-name");
    this.goal = el(words, "div", "ui-omen-notice-text");
  }

  update(): void {
    const { tale, state } = this.session;
    const def = tale.on && state !== "dead" && state !== "won" ? tale.def : null;
    if (def !== this.shown) {
      this.shown = def;
      this.won = -1;
      this.chip.classList.toggle("show", def !== null);
      if (def) this.dress(def);
    }
    this.say(def && this.wordsNow(def));
    if (!def) return;
    const count = tale.story?.tally ?? taleCount(def, tale.score);
    if (this.count.textContent !== count) this.count.textContent = count;
    if (tale.medals !== this.won) {
      this.won = tale.medals;
      this.stars.forEach((star, k) => star.classList.toggle("won", k < tale.medals));
    }
    const time = clock(Math.ceil(Math.min(def.seconds, tale.left)));
    if (this.time.textContent !== time) this.time.textContent = time;
    const left = tale.story?.bar ?? tale.left / def.seconds;
    this.fill.style.transform = `scaleX(${Math.min(1, Math.max(0, left)).toFixed(3)})`;
  }

  /** What is to be read over the field: the story's name and what to do, and at its end how it went. */
  private wordsNow({ name, goal }: TaleDef): [string, string] | null {
    const { tale } = this.session;
    if (tale.clock < TALE.overture + STAYS && tale.phase === "told") return [`${TALES_NAME}　${name}`, goal];
    if (tale.phase !== "over") return null;
    return tale.won ? [`${name}　完`, "★".repeat(tale.medals)] : [name, "這一次，故事停在這裡"];
  }

  private say(words: [string, string] | null): void {
    const key = words?.join("\n") ?? "";
    if (key === this.words) return;
    this.words = key;
    this.notice.classList.toggle("show", words !== null);
    if (!words) return;
    [this.name.textContent, this.goal.textContent] = words;
    this.notice.classList.toggle("ends", this.session.tale.phase === "over");
  }

  private dress(def: TaleDef): void {
    const art = TALE_ICONS[this.session.tale.id];
    for (const sign of [this.sign, this.noticeSign]) sign.replaceChildren(artImage(art, "ui-omen-icon"));
    this.chip.title = `${TALES_NAME}　${def.name}：${def.goal}`;
  }
}
