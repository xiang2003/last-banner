import { RIFT_ICONS } from "../content/riftIcons";
import { RIFT, RIFTS, type RiftId } from "../content/rifts";
import type { Session } from "../game/Session";
import { drawPixelArt } from "../render/markers";
import { clock, el } from "./dom";

const icons = new Map<RiftId, string>();

/** A world's sign as an image (painted once). */
function riftIconUrl(id: RiftId): string {
  let url = icons.get(id);
  if (!url) icons.set(id, (url = drawPixelArt(RIFT_ICONS[id]).toDataURL()));
  return url;
}

/** How long the words about a world stay (s). */
const WORDS_FOR = 5;

/**
 * 異界裂縫 on the HUD, while the hero is in the other world: what is counted there, the stars won with
 * it and the seconds left, in the place of the boss countdown, and at first what to do in a few words.
 * GameUi owns it. (It looks like an omen's: see OmenHud.)
 */
export class RiftHud {
  private readonly chip: HTMLDivElement;
  private readonly icon: HTMLImageElement;
  private readonly count: HTMLSpanElement;
  private readonly stars: HTMLSpanElement[] = [];
  private readonly time: HTMLSpanElement;
  private readonly fill: HTMLDivElement;
  private readonly notice: HTMLDivElement;
  private readonly noticeIcon: HTMLImageElement;
  private readonly name: HTMLDivElement;
  private readonly goal: HTMLDivElement;
  private shown: RiftId | null = null;
  private words = false;
  private won = -1;

  constructor(
    root: HTMLElement,
    after: HTMLElement,
    private readonly session: Session,
  ) {
    this.chip = el(root, "div", "ui-omen ui-rift");
    this.icon = el(this.chip, "img", "ui-omen-icon");
    this.count = el(this.chip, "span", "ui-omen-name");
    const stars = el(this.chip, "span", "ui-rift-stars");
    for (let k = 0; k < 3; k++) this.stars.push(el(stars, "span", "ui-rift-star", "★"));
    this.time = el(this.chip, "span", "ui-omen-time");
    this.fill = el(this.chip, "div", "ui-omen-fill");
    after.after(this.chip);

    this.notice = el(root, "div", "ui-omen-notice ui-rift-notice");
    this.notice.setAttribute("role", "status");
    this.noticeIcon = el(this.notice, "img", "ui-omen-notice-icon");
    const words = el(this.notice, "div", "ui-omen-notice-words");
    this.name = el(words, "div", "ui-omen-notice-name");
    this.goal = el(words, "div", "ui-omen-notice-text");
    el(words, "div", "ui-omen-notice-advice", "星星越多，帶回來的寶物越多");
  }

  update(): void {
    const { rift, state } = this.session;
    const id = rift.inside && state !== "dead" && state !== "won" ? rift.id : null;
    if (id !== this.shown) {
      this.shown = id;
      this.won = -1;
      this.chip.classList.toggle("show", id !== null);
      if (id) this.dress(id);
    }
    const words = id !== null && rift.clock < WORDS_FOR;
    if (words !== this.words) this.notice.classList.toggle("show", (this.words = words));
    if (!id) return;
    const { counts, marks } = RIFTS[id];
    const next = marks[rift.stars];
    const said = next ? `${counts} ${rift.score}/${next}` : `${counts} ${rift.score}`;
    const count = rift.world?.tally?.() ?? said;
    if (this.count.textContent !== count) this.count.textContent = count;
    if (rift.stars !== this.won) {
      this.won = rift.stars;
      this.stars.forEach((star, k) => star.classList.toggle("won", k < rift.stars));
    }
    const time = clock(Math.ceil(rift.left));
    if (this.time.textContent !== time) this.time.textContent = time;
    this.fill.style.transform = `scaleX(${(rift.left / RIFT.seconds).toFixed(3)})`;
  }

  private dress(id: RiftId): void {
    const { name, goal } = RIFTS[id];
    this.icon.src = this.noticeIcon.src = riftIconUrl(id);
    this.name.textContent = `異界　${name}`;
    this.goal.textContent = goal;
    // On a stage one's feet are at the bottom of the picture: the words sit with the house. And where the
    // picture rests there is something to be seen all over it.
    const low = RIFTS[id].shot !== undefined || this.session.rift.sight !== null;
    this.notice.classList.toggle("low", low);
  }
}
