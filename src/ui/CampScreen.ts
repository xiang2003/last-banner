import { CAMP_PAGES, SPOTS, type CampPage, type SpotId } from "../content/campGround";
import { GIFT } from "../content/festivals";
import type { PixelArt } from "../content/icons";
import { MENU_ICONS } from "../content/menuIcons";
import type { SoundSink } from "../feel/Feel";
import type { History } from "../meta/history";
import type { KeptTape } from "../meta/TapeShelf";
import type { Progress } from "../meta/Progress";
import type { PortraitSource } from "../render/Portraits";
import { artImage } from "./art";
import { BannerForge } from "./camp/bannerForge";
import { BOOKS, codexShelves, type BookId } from "./camp/codex";
import { achievementShelves } from "./camp/feats";
import { records } from "./camp/records";
import { wall } from "./camp/wall";
import { seasonShelves } from "./camp/seasons";
import { songShelves, type Player } from "./camp/songbook";
import { SaveBox } from "./camp/SaveBox";
import { armoryShelves, unlockShelves } from "./camp/shop";
import { Showcase, type Shelf } from "./camp/Showcase";
import { pieceTileId, smithyShelves, type Smithy } from "./camp/smithy";
import { stableShelves } from "./camp/stable";
import { button, el } from "./dom";
import { materials } from "./gearUi";

/** Somewhere in the picture, in shares of it from its top left corner. */
interface At {
  x: number;
  y: number;
}

/**
 * The camp between runs. The hero walks about in it (render/camp); going up to somebody and asking (E, or a
 * tap) opens their page, and so does its picture in the row at the top: spend war merit on armory levels and
 * unlocks, have the craftsman make equipment and the tamer train a giant, look through achievements, codex and
 * records, and carry the save to another browser. Everything is a picture on a tile; the one chosen is
 * described beside them. Enter sets out on a run, Esc closes the page, or leaves the camp.
 */
export class CampScreen {
  private readonly root: HTMLDivElement;
  private readonly merit: HTMLSpanElement;
  private readonly notice: HTMLDivElement;
  private readonly tabs = new Map<CampPage, HTMLButtonElement>();
  private readonly denTab: HTMLButtonElement;
  private readonly books = new Map<BookId, HTMLButtonElement>();
  private readonly bookRow: HTMLDivElement;
  /** The craftsman's materials. */
  private readonly means: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly page: HTMLDivElement;
  private readonly showcase: Showcase;
  private readonly saves: SaveBox;
  private readonly shop: Smithy;
  private readonly banners: BannerForge;
  /** The page that is open (null: the hero walks about). */
  private tab: CampPage | null = null;
  /** Over the place the hero has come up to: what is there, and the button that asks for it. */
  private readonly sign: HTMLButtonElement;
  private readonly bubble: HTMLDivElement;
  /** How one gets about; gone once the hero has been up to somebody. */
  private readonly hint: HTMLDivElement;
  private spot: SpotId | null = null;
  private book: BookId = "enemies";
  /** The tile chosen last on each set of shelves (at first whoever works there: he says what he is for). */
  private readonly chosen = new Map([
    ["smithy", "craftsman"],
    ["stable", "tamer"],
  ]);

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly portraits: PortraitSource,
    private readonly actions: {
      start: () => void;
      back: () => void;
      ending: () => void;
      /** 懸賞榜, and 賭坊. */
      board: () => void;
      den: () => void;
      /** What is painted on 戰史牆. */
      history: History;
      /** 重演: the runs that were written down and can be watched again; and to watch one. */
      tapes: () => Promise<KeptTape[]>;
      watch: (tape: KeptTape) => void;
      /** 殘旗演義: which runs stand in the book, and to open it at one of them. */
      chapters: () => Promise<number[]>;
      read: (at: number) => void;
      /** 藏卷: put the kept scrolls in their row; whether there are any. */
      scrolls: (row: HTMLElement) => Promise<boolean>;
      /** 曲譜: what plays while one leafs through it. */
      songs: Player;
      /** Take a festival's gift: what it was (null: there is none). */
      gift: () => string | null;
      /** Something was bought, made or brought from elsewhere. */
      changed: () => void;
    },
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "menu menu-camp");
    this.bubble = el(this.root, "div", "camp-words");
    this.sign = button(this.root, "camp-sign", "", () => this.use(this.spot));
    this.hint = el(this.root, "div", "camp-hint");
    el(this.hint, "span", "key", "WASD 或點地面走動，走到人物身邊按 E");
    el(this.hint, "span", "touch-only", "拖曳或點地面走動，走近人物就能交談");
    el(this.hint, "span", "pad-only", "推左搖桿走動，走到人物身邊按 A");
    const panel = el(this.root, "div", "camp-panel");

    const head = el(panel, "div", "camp-head");
    button(head, "menu-button", "返回", () => (this.tab ? this.open(null) : this.back()), "Esc");
    const title = el(head, "div", "camp-title");
    title.append(artImage(MENU_ICONS.tent, "camp-title-icon"));
    el(title, "span", "menu-title-text", "營地");
    const merit = el(head, "div", "camp-merit");
    merit.title = "戰功";
    merit.append(artImage(MENU_ICONS.medal, "chip-icon", "戰功"));
    this.merit = el(merit, "span", "");
    button(head, "menu-button primary", "出征", () => this.start(), "Enter");

    this.notice = el(panel, "div", "camp-notice");

    const tabs = el(panel, "div", "camp-tabs");
    for (const id of CAMP_PAGES) {
      const { name, art } = SPOTS[id];
      // Its own picture closes a page again.
      const tab = this.switch(tabs, name, art, () => (this.tab = this.tab === id ? null : id));
      tab.title = name;
      this.tabs.set(id, tab);
    }
    // (No page of the camp: the way to the masked man for whoever does not want to walk there.)
    this.denTab = button(tabs, "camp-tab", "", () => this.actions.den());
    this.denTab.title = SPOTS.den.name;
    this.denTab.append(artImage(SPOTS.den.art, "camp-tab-icon"));
    el(this.denTab, "span", "", SPOTS.den.name);
    this.bookRow = el(panel, "div", "camp-books");
    for (const { id, name, art } of BOOKS)
      this.books.set(
        id,
        this.switch(this.bookRow, name, art, () => (this.book = id)),
      );

    this.means = el(panel, "div", "camp-means");

    this.body = el(panel, "div", "camp-body");
    this.showcase = new Showcase(this.body, (id) => {
      this.sound?.play("uiMove");
      this.chosen.set(this.shelfKey, id);
    });
    this.page = el(panel, "div", "camp-page");
    this.saves = new SaveBox(progress, () => {
      // (Another save has other pieces.)
      this.shop.bench = null;
      this.render();
    });
    this.banners = new BannerForge(progress, portraits, () => this.actions.changed(), sound);
    this.shop = {
      progress,
      portraits,
      fresh: 0,
      buy: (purchase, next) => {
        if (!purchase()) return;
        this.sound?.play("uiPick");
        if (next) this.chosen.set(this.shelfKey, next);
        this.render();
      },
      make: (id) => {
        const piece = progress.makeGear(id);
        if (!piece) return;
        this.sound?.play("forge");
        this.shop.fresh = piece.no;
        this.chosen.set(this.shelfKey, pieceTileId(piece.no));
        this.render();
        this.showcase.reveal();
        this.shop.fresh = 0;
      },
      bench: null,
      lay: (bench) => {
        this.shop.bench = bench;
        this.sound?.play("uiMove");
        this.render();
      },
      reforge: () => {
        const { bench } = this.shop;
        const others = bench && progress.reforgeGear(bench.no, bench.line);
        if (!others) return;
        this.sound?.play("forge");
        this.shop.bench = { ...bench, others };
        this.render();
      },
      settle: (affix) => {
        const { bench } = this.shop;
        if (!bench) return;
        progress.setAffix(bench.no, bench.line, affix);
        this.sound?.play("uiPick");
        this.shop.bench = null;
        this.render();
      },
    };

    window.addEventListener("keydown", (e) => {
      if (!this.visible) return;
      // Typing in the save box: Esc closes it, other keys are text.
      if (this.saves.typing(e.target)) {
        if (e.code === "Escape") this.saves.open(null);
        return;
      }
      if (this.banners.typing(e.target)) return this.banners.typed(e.code);
      if (this.tab === "banner") this.banners.press(e.code);
      if (e.code === "Enter") this.start();
      else if (e.code === "Escape") {
        if (this.tab) this.open(null);
        else this.back();
      } else if (this.tab && (e.code === "ArrowLeft" || e.code === "ArrowRight"))
        this.leaf(e.code === "ArrowLeft" ? -1 : 1);
      else if (!this.tab && !e.repeat && (e.code === "KeyE" || e.code === "Space")) this.use(this.spot);
    });
    this.hide();
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** Whether a page is open (nobody walks about then). */
  get reading(): boolean {
    return this.tab !== null;
  }

  /** Come into the camp; `notice` is a line on top (the last run's merit). */
  show(notice = ""): void {
    this.tell(notice);
    this.root.style.display = "flex";
    this.saves.open(null);
    this.tab = null;
    this.render();
  }

  /** Turn to a page (null: close it and walk on). */
  open(page: CampPage | null): void {
    this.tab = page;
    this.sound?.play("uiMove");
    this.showcase.rewind();
    this.render();
  }

  /** To the page `by` pages on (round and round). */
  private leaf(by: number): void {
    const pages = [...this.tabs.keys()];
    const at = pages.findIndex((page) => page === this.tab);
    this.open(pages[(at + by + pages.length) % pages.length]);
  }

  /** What the hero does at a place: ask whoever keeps it, read the board, go out. */
  use(spot: SpotId | null): void {
    if (!spot) return;
    if (spot === "gate") this.start();
    else if (spot === "board") this.actions.board();
    else if (spot === "den") this.actions.den();
    else if (spot === "gift") this.unwrap();
    else this.open(spot);
  }

  private unwrap(): void {
    const gift = this.actions.gift();
    if (gift === null) return;
    this.sound?.play("uiPick");
    this.tell(`${gift}：戰功 +${GIFT.merit}、天鐵 +${GIFT.iron}`);
    this.render();
  }

  /** A line on top. */
  private tell(notice: string): void {
    this.notice.textContent = notice;
    this.notice.style.display = notice ? "block" : "none";
  }

  /** The sign over the place the hero is at, and what somebody says to them; call once a frame. */
  mark(sign: (At & { who: SpotId }) | null, words: (At & { text: string }) | null): void {
    if (this.tab === "banner") this.banners.update(performance.now() / 1000);
    const spot = this.tab ? null : (sign?.who ?? null);
    if (spot !== this.spot) {
      this.spot = spot;
      this.sign.replaceChildren();
      if (spot) {
        const { name, art } = SPOTS[spot];
        this.sign.append(artImage(art, "camp-sign-icon"));
        el(this.sign, "span", "", name);
        el(this.sign, "span", "key", "E").dataset.pad = "A";
      }
      this.sign.classList.toggle("on", spot !== null);
      if (spot) this.hint.classList.add("told");
    }
    if (spot && sign) place(this.sign, sign);
    const text = this.tab ? "" : (words?.text ?? "");
    if (text !== this.bubble.textContent) {
      this.bubble.textContent = text;
      this.bubble.classList.toggle("on", text !== "");
    }
    if (text && words) place(this.bubble, words);
    // The words stand over the sign when somebody keeps the place.
    this.bubble.classList.toggle("over", text !== "" && spot !== null);
  }

  hide(): void {
    this.root.style.display = "none";
    this.actions.songs.play(null);
  }

  private start(): void {
    this.sound?.play("uiPick");
    this.actions.start();
  }

  private back(): void {
    this.sound?.play("uiMove");
    this.actions.back();
  }

  /** A tab, or a book of the codex. */
  private switch(row: HTMLElement, name: string, art: PixelArt, turn: () => void): HTMLButtonElement {
    const b = button(row, "camp-tab", "", () => {
      turn();
      this.sound?.play("uiMove");
      this.showcase.rewind();
      this.render();
    });
    b.append(artImage(art, "camp-tab-icon"));
    el(b, "span", "", name);
    return b;
  }

  /** Which shelves are out. */
  private get shelfKey(): string {
    return this.tab === "codex" ? `codex:${this.book}` : (this.tab ?? "");
  }

  private shelves(): Shelf[] | null {
    if (this.tab === "armory") return armoryShelves(this.shop);
    if (this.tab === "smithy") return smithyShelves(this.shop);
    if (this.tab === "stable") return stableShelves(this.shop);
    if (this.tab === "unlocks") return unlockShelves(this.shop);
    if (this.tab === "achievements") return achievementShelves(this.progress, this.portraits);
    if (this.tab === "codex")
      return this.book === "songs"
        ? songShelves(this.shop, this.actions.songs, this.portraits)
        : this.book === "seasons"
          ? seasonShelves(this.shop)
          : codexShelves(this.book, this.progress, this.portraits);
    return null;
  }

  private render(): void {
    if (this.shelfKey !== "codex:songs") this.actions.songs.play(null);
    this.merit.textContent = this.progress.data.merit.toLocaleString("en-US");
    this.actions.changed();
    this.root.classList.toggle("walking", this.tab === null);
    for (const [id, b] of this.tabs) b.classList.toggle("on", id === this.tab);
    this.denTab.style.display = this.progress.denOpen ? "" : "none";
    for (const [id, b] of this.books) b.classList.toggle("on", id === this.book);
    this.bookRow.style.display = this.tab === "codex" ? "flex" : "none";
    this.means.style.display = this.tab === "smithy" || this.tab === "stable" ? "flex" : "none";
    this.means.replaceChildren();
    const { iron, core } = this.progress.data.forge;
    materials(this.means, iron.toLocaleString("en-US"), core);
    const shelves = this.shelves();
    this.body.style.display = shelves ? "flex" : "none";
    this.page.style.display = shelves ? "none" : "flex";
    if (shelves) {
      this.body.dataset.shelf = this.tab ?? "";
      this.showcase.show(shelves, this.chosen.get(this.shelfKey));
    } else if (this.tab === "banner") {
      this.page.replaceChildren(this.banners.root);
      this.banners.enter();
    } else if (this.tab) this.recordsPage();
  }

  /** The records, and what is done with the save itself. */
  private recordsPage(): void {
    this.page.replaceChildren();
    wall(this.page, this.actions.history, this.portraits, this.actions);
    records(this.page, this.progress, this.portraits, this.actions.scrolls);
    if (this.progress.endingSeen) {
      button(this.page, "menu-button small camp-ending", "重看結局", () => {
        this.sound?.play("uiPick");
        this.actions.ending();
      });
    }
    this.page.append(this.saves.root);
  }
}

/** Over a point of the picture, but never past the window's edges. */
function place(tag: HTMLElement, { x, y }: At): void {
  const half = tag.offsetWidth / 2 + 6;
  const left = Math.min(innerWidth - half, Math.max(half, x * innerWidth));
  tag.style.left = `${Math.round(left)}px`;
  tag.style.top = `${Math.round(y * innerHeight)}px`;
}
