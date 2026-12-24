import { inWords } from "../content/chronicle";
import type { PixelArt } from "../content/icons";
import { BAG_ICON, BAG_ICONS, PLOY_ICONS } from "../content/ployIcons";
import { BAG, BAGS, PLOY, PLOYS, type BagId, type PloyId } from "../content/ploys";
import type { Session } from "../game/Session";
import { drawPixelArt } from "../render/markers";
import { clock, el } from "./dom";

/** 6 → 第六計, 21 → 第二十一計. */
export const ployNumber = (no: number): string => `第${inWords(no)}計`;

/** Each picture is painted once. */
const painted = new Map<PixelArt, string>();
function urlOf(art: PixelArt): string {
  const url = painted.get(art) ?? drawPixelArt(art).toDataURL();
  painted.set(art, url);
  return url;
}

/** Seconds the scroll stays out once the stratagem is on. */
const READ_FOR = 4;
const ENDS = { seen: "識破！", fallen: "中計", ignored: "沒有上鉤" } as const;

/**
 * 三十六計 on the HUD: the strategist's scroll says what everybody sees and the line that gives it away, then
 * a chip its name and the time left; afterwards what became of it. Bags won hang under the countdown, sealed;
 * one that opens says what was in it. GameUi owns it.
 */
export class PloyHud {
  private readonly chip: HTMLDivElement;
  private readonly chipIcon: HTMLImageElement;
  private readonly chipName: HTMLSpanElement;
  private readonly chipTime: HTMLSpanElement;
  private readonly chipFill: HTMLDivElement;
  private readonly notice: HTMLDivElement;
  private readonly icon: HTMLImageElement;
  private readonly name: HTMLDivElement;
  private readonly text: HTMLDivElement;
  private readonly tell: HTMLDivElement;
  private readonly bags: HTMLImageElement[];
  /** What the scroll says now, and which stratagem the chip shows. */
  private says = "";
  private shown: PloyId | null = null;

  constructor(
    root: HTMLElement,
    private readonly countdown: HTMLElement,
    private readonly session: Session,
  ) {
    this.chip = el(root, "div", "ui-omen ui-ploy");
    this.chipIcon = el(this.chip, "img", "ui-omen-icon");
    this.chipName = el(this.chip, "span", "ui-omen-name");
    this.chipTime = el(this.chip, "span", "ui-omen-time");
    this.chipFill = el(this.chip, "div", "ui-omen-fill");
    const row = el(root, "div", "ui-bags");
    this.bags = Array.from({ length: BAG.most }, () => {
      const img = el(row, "img", "ui-bag");
      img.src = urlOf(BAG_ICON);
      img.title = "錦囊：需要的時候會自己打開";
      return img;
    });
    countdown.after(this.chip, row);

    this.notice = el(root, "div", "ui-omen-notice ui-ploy-notice");
    this.notice.setAttribute("role", "status");
    this.icon = el(this.notice, "img", "ui-omen-notice-icon");
    const words = el(this.notice, "div", "ui-omen-notice-words");
    this.name = el(words, "div", "ui-omen-notice-name");
    this.text = el(words, "div", "ui-omen-notice-text");
    this.tell = el(words, "div", "ui-ploy-tell");
  }

  update(): void {
    const { ploys, state } = this.session;
    const over = state === "dead" || state === "won";
    const id = over ? null : ploys.id;
    if (id !== this.shown) {
      this.shown = id;
      if (id) {
        this.chipName.textContent = PLOYS[id].name;
        this.chipIcon.src = urlOf(PLOY_ICONS[id]);
      }
      this.chip.classList.toggle("show", id !== null);
      this.countdown.classList.toggle("schemed", id !== null);
    }
    if (id) {
      const playing = ploys.phase === "playing";
      const time = playing ? clock(Math.ceil(ploys.left)) : "";
      if (this.chipTime.textContent !== time) this.chipTime.textContent = time;
      const share = playing ? ploys.left / PLOYS[id].seconds : 1;
      this.chipFill.style.transform = `scaleX(${Math.max(0, share).toFixed(3)})`;
    }
    for (const [k, img] of this.bags.entries())
      img.classList.toggle("show", !over && k < ploys.bags.carried.length);
    this.say(over || state !== "playing" ? "" : this.news());
  }

  /** What there is to say now: `kind id when` ("": nothing). */
  private news(): string {
    const { ploys } = this.session;
    const { opened } = ploys.bags;
    const { last, id, now } = ploys;
    if (opened && now < opened.at + BAG.toldFor) return `bag ${opened.id} ${opened.at}`;
    if (id && (ploys.phase === "coming" || PLOYS[id].seconds - ploys.left < READ_FOR)) return `ploy ${id}`;
    if (last && now < last.at + PLOY.toldFor) return `end ${last.id} ${last.at}`;
    return "";
  }

  private say(news: string): void {
    if (news === this.says) return;
    this.says = news;
    this.notice.classList.toggle("show", news !== "");
    if (!news) return;
    const [kind, id] = news.split(" ");
    this.icon.src = urlOf(kind === "bag" ? BAG_ICONS[id as BagId] : PLOY_ICONS[id as PloyId]);
    const { last } = this.session.ploys;
    this.notice.dataset.end = kind === "end" ? last!.outcome : kind;
    if (kind === "bag") {
      const { no, name, text } = BAGS[id as BagId];
      this.write(`錦囊　${name}`, text, "", no);
    } else {
      const { no, name, text, tell } = PLOYS[id as PloyId];
      if (kind === "end") this.write(`${ENDS[last!.outcome]}　${name}`, last!.text, "", no);
      else this.write(`${ployNumber(no)}　${name}`, text, `「${tell}」`, no);
    }
  }

  private write(name: string, text: string, tell: string, no: number): void {
    this.name.textContent = name;
    this.name.title = ployNumber(no);
    this.text.textContent = text;
    this.tell.textContent = tell;
  }
}
