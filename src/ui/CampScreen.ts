import { MATERIAL_ICONS } from "../content/gearIcons";
import type { PixelArt } from "../content/icons";
import { PASSIVE_ICONS } from "../content/loadoutIcons";
import { MENU_ICONS } from "../content/menuIcons";
import { HORSESHOE } from "../content/mounts";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import type { PortraitSource } from "../render/Portraits";
import { artImage } from "./art";
import { BOOKS, codexShelves, type BookId } from "./camp/codex";
import { achievementShelves } from "./camp/feats";
import { records } from "./camp/records";
import { SaveBox } from "./camp/SaveBox";
import { armoryShelves, unlockShelves } from "./camp/shop";
import { Showcase, type Shelf } from "./camp/Showcase";
import { pieceTileId, smithyShelves, type Smithy } from "./camp/smithy";
import { stableShelves } from "./camp/stable";
import { button, el } from "./dom";
import { materials } from "./gearUi";

type Tab = "armory" | "smithy" | "stable" | "unlocks" | "achievements" | "codex" | "records";
const TABS: readonly { id: Tab; name: string; art: PixelArt }[] = [
  { id: "armory", name: "軍備", art: MENU_ICONS.anvil },
  { id: "smithy", name: "工匠", art: MATERIAL_ICONS.hammer },
  { id: "stable", name: "獸欄", art: HORSESHOE },
  { id: "unlocks", name: "解鎖", art: MENU_ICONS.key },
  { id: "achievements", name: "成就", art: MENU_ICONS.trophy },
  { id: "codex", name: "圖鑑", art: PASSIVE_ICONS.learning },
  { id: "records", name: "戰績", art: MENU_ICONS.flag },
];

/**
 * The camp between runs: spend war merit on armory levels and unlocks, have the craftsman make equipment and
 * the tamer train a giant, look through achievements, codex and records, and carry the save to another browser. Everything is a picture on a tile; the one chosen is
 * described beside them. Enter sets out on a run, Esc goes back.
 */
export class CampScreen {
  private readonly root: HTMLDivElement;
  private readonly merit: HTMLSpanElement;
  private readonly notice: HTMLDivElement;
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly books = new Map<BookId, HTMLButtonElement>();
  private readonly bookRow: HTMLDivElement;
  /** The craftsman's materials. */
  private readonly means: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly page: HTMLDivElement;
  private readonly showcase: Showcase;
  private readonly saves: SaveBox;
  private readonly shop: Smithy;
  private tab: Tab = "armory";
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
    private readonly actions: { start: () => void; back: () => void; ending: () => void },
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "menu menu-camp");
    const panel = el(this.root, "div", "camp-panel");

    const head = el(panel, "div", "camp-head");
    button(head, "menu-button", "返回", () => this.back(), "Esc");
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
    for (const { id, name, art } of TABS)
      this.tabs.set(
        id,
        this.switch(tabs, name, art, () => (this.tab = id)),
      );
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
    this.saves = new SaveBox(progress, () => this.render());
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
    };

    window.addEventListener("keydown", (e) => {
      if (!this.visible) return;
      // Typing in the save box: Esc closes it, other keys are text.
      if (this.saves.typing(e.target)) {
        if (e.code === "Escape") this.saves.open(null);
        return;
      }
      if (e.code === "Enter") this.start();
      else if (e.code === "Escape") this.back();
    });
    this.hide();
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** Open the camp; `notice` is a line on top (the last run's merit). */
  show(notice = ""): void {
    this.notice.textContent = notice;
    this.notice.style.display = notice ? "block" : "none";
    this.root.style.display = "flex";
    this.saves.open(null);
    this.render();
  }

  hide(): void {
    this.root.style.display = "none";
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
    return this.tab === "codex" ? `codex:${this.book}` : this.tab;
  }

  private shelves(): Shelf[] | null {
    if (this.tab === "armory") return armoryShelves(this.shop);
    if (this.tab === "smithy") return smithyShelves(this.shop);
    if (this.tab === "stable") return stableShelves(this.shop);
    if (this.tab === "unlocks") return unlockShelves(this.shop);
    if (this.tab === "achievements") return achievementShelves(this.progress, this.portraits);
    if (this.tab === "codex") return codexShelves(this.book, this.progress, this.portraits);
    return null;
  }

  private render(): void {
    this.merit.textContent = this.progress.data.merit.toLocaleString("en-US");
    for (const [id, b] of this.tabs) b.classList.toggle("on", id === this.tab);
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
      this.body.dataset.shelf = this.tab;
      this.showcase.show(shelves, this.chosen.get(this.shelfKey));
    } else this.recordsPage();
  }

  /** The records, and what is done with the save itself. */
  private recordsPage(): void {
    this.page.replaceChildren();
    records(this.page, this.progress, this.portraits);
    if (this.progress.endingSeen) {
      button(this.page, "menu-button small camp-ending", "重看結局", () => {
        this.sound?.play("uiPick");
        this.actions.ending();
      });
    }
    this.page.append(this.saves.root);
  }
}
