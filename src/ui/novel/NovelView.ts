import { chapterName, NOVEL_NAME, volumeName } from "../../content/novel";
import { COPY_ICON } from "../../content/letterIcons";
import { MENU_ICONS } from "../../content/menuIcons";
import { BOOK_ICON, VOICE_ICON } from "../../content/novelIcons";
import type { SoundSink } from "../../feel/Feel";
import { chapterText, type Chapter } from "../../meta/novel";
import { paintChapter } from "../../render/bookPaint";
import { artImage } from "../art";
import { button, el } from "../dom";
import { saveFile } from "../saveFile";
import { Teller } from "./Teller";

/** An arrow key, or the turned-up corner, turns so much of what is seen of the page. */
const LEAP = 0.82;

/**
 * 殘旗演義, open on the table: read from the top to the bottom and from the right to the left, as such a book is.
 * It opens at one of its 回, or at the table of contents.
 */
export class NovelView {
  private readonly root: HTMLDivElement;
  private readonly fold: HTMLDivElement;
  private readonly page: HTMLDivElement;
  private readonly corner: HTMLButtonElement;
  private readonly older: HTMLButtonElement;
  private readonly newer: HTMLButtonElement;
  private readonly voice: HTMLButtonElement;
  private readonly copy: HTMLButtonElement;
  private readonly keep: HTMLButtonElement;
  private readonly teller: Teller;
  /** The oldest first. */
  private chapters: readonly Chapter[] = [];
  /** Which of them is open (-1: the contents). */
  private at = -1;
  private plate: string | null = null;
  /** What is read out, and where it stands. */
  private said: readonly { text: string; at: HTMLElement }[] = [];

  constructor(
    parent: HTMLElement,
    loudness: () => number,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "novel-view");
    const book = el(this.root, "div", "novel-book");
    this.page = el(book, "div", "novel-page");
    this.fold = el(book, "div", "novel-fold");
    this.corner = button(book, "novel-corner", "", () => this.turn(1));
    this.corner.title = "翻頁（←）";
    const tools = el(this.root, "div", "novel-tools");
    const contents = button(tools, "menu-button", "目錄", () => this.show(-1));
    contents.prepend(artImage(BOOK_ICON, "chip-icon"));
    // (The book goes on to the left.)
    this.newer = button(tools, "menu-button", "‹ 下一回", () => this.show(this.at + 1));
    this.older = button(tools, "menu-button", "上一回 ›", () => this.show(this.at - 1));
    this.voice = button(tools, "menu-button novel-icon", "", () => this.speak());
    this.copy = button(tools, "menu-button novel-icon", "", () => void this.hand());
    this.keep = button(tools, "menu-button novel-icon", "", () => void this.save());
    this.keep.append(artImage(MENU_ICONS.install, "chip-icon", "存成圖片"));
    this.keep.title = "存成圖片";
    button(tools, "menu-button primary", "闔上", () => this.close(), "Esc");
    this.teller = new Teller(loudness);
    this.teller.onLine = (k) => this.follow(k);

    this.root.addEventListener("click", (e) => e.target === this.root && this.close());
    this.page.addEventListener("scroll", () => this.turned(), { passive: true });
    this.page.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" && e.buttons === 1) this.page.scrollLeft -= e.movementX;
    });
    this.page.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.page.scrollLeft -= e.deltaY;
      },
      { passive: true },
    );
    // Ahead of everyone else: the keys of the screen behind it wait.
    window.addEventListener(
      "keydown",
      (e) => {
        if (!this.visible) return;
        e.stopImmediatePropagation();
        if (e.code === "Escape") this.close();
        else if (e.code === "ArrowLeft") this.turn(1);
        else if (e.code === "ArrowRight") this.turn(-1);
      },
      true,
    );
    this.root.style.display = "none";
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** Lay out `chapters` at the one written at `id`, or at the contents. */
  open(chapters: readonly Chapter[], id: number | null = null): void {
    this.chapters = chapters.toSorted((a, b) => a.n - b.n);
    this.root.style.display = "";
    this.show(this.chapters.findIndex((chapter) => chapter.id === id));
  }

  close(): void {
    this.teller.stop();
    this.root.style.display = "none";
    this.clear();
  }

  private clear(): void {
    this.page.replaceChildren();
    this.said = [];
    if (this.plate) URL.revokeObjectURL(this.plate);
    this.plate = null;
  }

  private show(k: number): void {
    this.teller.stop();
    this.clear();
    this.at = Math.max(-1, Math.min(this.chapters.length - 1, k));
    const chapter = this.chapters[this.at];
    this.fold.replaceChildren();
    el(this.fold, "span", "novel-name", NOVEL_NAME);
    el(this.fold, "span", "novel-tail");
    const n = (chapter ?? this.chapters.at(-1))?.n ?? 1;
    el(this.fold, "span", "novel-where", `${volumeName(n)}　${chapter ? chapterName(n) : "目錄"}`);
    if (chapter) this.write(chapter);
    else this.list();
    this.newer.disabled = this.at < 0 || this.at >= this.chapters.length - 1;
    this.older.disabled = this.at <= 0;
    this.voice.style.display = chapter && this.teller.able ? "" : "none";
    this.copy.style.display = this.keep.style.display = chapter ? "" : "none";
    this.copy.replaceChildren(artImage(COPY_ICON, "chip-icon", "複製全文"));
    this.copy.title = "複製全文";
    this.follow(-1);
    this.page.scrollLeft = 0;
    this.page.classList.remove("fresh");
    void this.page.offsetWidth;
    this.page.classList.add("fresh");
    this.turned();
    this.sound?.play("uiMove");
  }

  /** 目錄: every 回 in a column of its own. */
  private list(): void {
    el(this.page, "h2", "novel-title", "目錄");
    this.chapters.forEach(({ n, title }, k) => {
      const line = button(this.page, "novel-entry", "", () => this.show(k));
      el(line, "span", "novel-entry-n", chapterName(n));
      for (const half of title) el(line, "span", "novel-entry-half", half);
    });
  }

  private write(chapter: Chapter): void {
    const said: { text: string; at: HTMLElement }[] = [];
    const say = (parent: HTMLElement, className: string, text: string) => {
      const at = el(parent, "span", className, text);
      said.push({ text, at });
      return at;
    };
    const head = el(this.page, "h2", "novel-title");
    say(head, "novel-number", chapterName(chapter.n));
    for (const half of chapter.title) say(head, "novel-half", half);
    const verse = el(this.page, "p", "novel-verse");
    el(verse, "b", "", "詩曰");
    for (const k of [0, 2]) say(verse, "novel-line", `${chapter.verse[k]}　${chapter.verse[k + 1]}`);
    if (chapter.plate) {
      const figure = el(this.page, "figure", "novel-plate");
      const image = el(figure, "img", "");
      image.src = this.plate = URL.createObjectURL(chapter.plate.picture);
      image.alt = chapter.plate.title;
      image.draggable = false;
      el(figure, "figcaption", "", chapter.plate.title);
    }
    for (const paragraph of chapter.text) {
      const p = el(this.page, "p", "");
      for (const text of paragraph) {
        const best = text === chapter.best;
        say(p, best ? "novel-say best" : "novel-say", text);
        // (夾批: written between the lines by somebody who read it long ago.)
        if (best) el(p, "small", "novel-note", chapter.remark);
      }
    }
    const end = el(this.page, "p", "novel-verse");
    el(end, "b", "", "正是");
    say(end, "novel-line", chapter.couplet.join("　"));
    say(el(this.page, "p", ""), "novel-say", chapter.last);
    el(this.page, "div", "novel-seal", chapter.seal);
    this.said = said;
  }

  /** The turned-up corner is there while the book goes on. */
  private turned(): void {
    const { scrollLeft, scrollWidth, clientWidth } = this.page;
    const ends = scrollWidth - clientWidth + scrollLeft < 8;
    this.corner.classList.toggle("last", ends && this.newer.disabled);
  }

  /** On to the left (1), or back (-1): over the end of a 回 into the next one. */
  private turn(way: 1 | -1): void {
    const { scrollLeft, scrollWidth, clientWidth } = this.page;
    const left = scrollWidth - clientWidth + scrollLeft;
    if (way > 0 && left < 8) {
      if (!this.newer.disabled) this.show(this.at + 1);
      return;
    }
    if (way < 0 && scrollLeft > -8) {
      if (!this.older.disabled) this.show(this.at - 1);
      return;
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.page.scrollBy({ left: -way * clientWidth * LEAP, behavior: still ? "auto" : "smooth" });
  }

  private speak(): void {
    if (this.voice.classList.contains("on")) this.teller.stop();
    else this.teller.read(this.said.map(({ text }) => text));
    this.voice.classList.toggle("on", !this.voice.classList.contains("on"));
  }

  /** The sentence being read has red dots beside it, and is kept in sight. */
  private follow(k: number): void {
    this.said.forEach(({ at }, n) => at.classList.toggle("read", n === k));
    this.said[k]?.at.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    if (k >= 0) return;
    this.voice.classList.remove("on");
    this.voice.replaceChildren(artImage(VOICE_ICON, "chip-icon", "唸給我聽"));
    this.voice.title = "唸給我聽";
  }

  /** The whole 回 as one picture, to be kept or sent to somebody. */
  private async save(): Promise<void> {
    const chapter = this.chapters[this.at];
    if (!chapter) return;
    const print = chapter.plate ? await createImageBitmap(chapter.plate.picture).catch(() => null) : null;
    const leaf = paintChapter(NOVEL_NAME, chapter, print);
    print?.close();
    const blob = await new Promise<Blob | null>((done) => leaf.toBlob(done, "image/jpeg", 0.92));
    if (blob)
      await saveFile(new File([blob], `${NOVEL_NAME}-${chapterName(chapter.n)}.jpg`, { type: blob.type }));
  }

  private async hand(): Promise<void> {
    const chapter = this.chapters[this.at];
    if (!chapter) return;
    const done = await navigator.clipboard?.writeText(chapterText(NOVEL_NAME, chapter)).then(
      () => true,
      () => false,
    );
    this.copy.textContent = done ? "已複製" : "複製不了";
  }
}
