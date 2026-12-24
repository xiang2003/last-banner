import { BANNER_ICONS } from "../../content/bannerIcons";
import { heroDef, type HeroId } from "../../content/heroes";
import {
  blazonCode,
  DYE_IDS,
  DYES,
  earned,
  EMBLEM_IDS,
  EMBLEMS,
  FIRST_BLAZON,
  missing,
  PATTERN_IDS,
  PATTERNS,
  readBlazon,
  rollBlazon,
  SHAPE_IDS,
  SHAPES,
  type Blazon,
  type DyeId,
  type Part,
} from "../../content/heraldry";
import type { PixelArt } from "../../content/icons";
import { MENU_ICONS } from "../../content/menuIcons";
import type { SoundSink } from "../../feel/Feel";
import type { Progress } from "../../meta/Progress";
import {
  CLOTH,
  clothDots,
  dyesOf,
  emblemDots,
  paintCloth,
  SIGN,
  wave,
  type Rgb,
} from "../../render/bannerCloth";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, portrait } from "../art";
import { css, sketch } from "../bannerUi";
import { button, el } from "../dom";

type Drawer = "shape" | "pattern" | "dye" | "emblem";
type Vat = "field" | "second" | "mark";

const DRAWERS: readonly { id: Drawer; name: string; art: PixelArt }[] = [
  { id: "shape", name: "裁形", art: BANNER_ICONS.shears },
  { id: "pattern", name: "繡紋", art: BANNER_ICONS.pattern },
  { id: "dye", name: "染色", art: BANNER_ICONS.dye },
  { id: "emblem", name: "旗徽", art: BANNER_ICONS.crest },
];
const VATS: readonly { id: Vat; name: string }[] = [
  { id: "field", name: "旗面" },
  { id: "second", name: "繡紋" },
  { id: "mark", name: "旗徽" },
];

/** The banner on its bar, in dots: twice as fine as on the field, with room at the sides to wave. */
const STAGE = { scale: 2, side: 9, top: 13, width: 68, height: 100 } as const;
const WOOD: Rgb = [122, 84, 50];
const DARK: Rgb = [58, 38, 22];
const BRASS: Rgb = [240, 207, 108];
/** What is not being dyed. */
const DULL: readonly Rgb[] = [
  [70, 63, 80],
  [98, 90, 108],
  [128, 120, 138],
];

const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 旗幟工坊: the banner hangs on its pole and waves; beside it lies what it can be sewn of, in four drawers.
 * Whatever one picks is sewn on at once, and flies wherever the hero goes. What is not earned yet is a shape
 * in the dark, with a line on how to get it.
 */
export class BannerForge {
  readonly root: HTMLDivElement;
  private readonly stage: HTMLCanvasElement;
  private readonly picture: ImageData;
  private readonly whom: HTMLDivElement;
  private readonly tools: HTMLDivElement;
  private readonly drawers = new Map<Drawer, HTMLButtonElement>();
  private readonly shelf: HTMLDivElement;
  private readonly about: HTMLDivElement;
  private readonly codeRow: HTMLDivElement;
  private readonly codeText: HTMLInputElement;
  private readonly codeSays: HTMLSpanElement;
  /** The code lies open. */
  private coding = false;
  private readonly flag: HTMLButtonElement;
  private drawer: Drawer = "shape";
  private vat: Vat = "field";
  /** Whose banner is on the pole: this hero's own, or everybody's (null). */
  private hero: HeroId | null = null;
  /** The banner on the pole, whether it flies already or not. */
  private blazon: Blazon = FIRST_BLAZON;
  private cloth = clothDots(FIRST_BLAZON, STAGE.scale);
  /** The part last asked about. */
  private asked: Part | null = null;
  private readonly tiles = new Map<string, HTMLButtonElement>();

  constructor(
    private readonly progress: Progress,
    private readonly portraits: PortraitSource,
    /** The banner is another now. */
    private readonly changed: () => void,
    private readonly sound?: SoundSink,
  ) {
    this.root = document.createElement("div");
    this.root.className = "sewing";
    const left = el(this.root, "div", "sew-side");
    this.whom = el(left, "div", "sew-whom");
    this.stage = el(left, "canvas", "sew-stage");
    this.stage.width = STAGE.width;
    this.stage.height = STAGE.height;
    this.picture = new ImageData(STAGE.width, STAGE.height);
    this.tools = el(left, "div", "sew-tools");
    this.tool(BANNER_ICONS.code, "旗號：抄給別人，或照別人的縫", () => this.showCode(!this.coding));
    this.tool(MENU_ICONS.dice, "隨手縫一面（R）", () => this.roll());
    this.flag = this.tool(MENU_ICONS.flag, "", () => this.sew(this.sewn ? null : this.blazon));

    const right = el(this.root, "div", "sew-work");
    const tabs = el(right, "div", "sew-tabs");
    for (const [k, { id, name, art }] of DRAWERS.entries()) {
      const tab = button(tabs, "camp-tab sew-tab", "", () => this.pull(id));
      tab.title = `${name}（${k + 1}）`;
      tab.append(artImage(art, "sew-tab-icon", name));
      this.drawers.set(id, tab);
    }
    this.shelf = el(right, "div", "sew-shelf");
    this.about = el(right, "div", "sew-about");
    this.codeRow = el(right, "div", "sew-code");
    this.codeRow.hidden = true;
    this.codeText = el(this.codeRow, "input", "sew-code-text");
    this.codeText.spellcheck = false;
    this.codeText.autocomplete = "off";
    this.codeText.maxLength = 24;
    this.codeText.ariaLabel = "旗號";
    button(this.codeRow, "menu-button small", "複製", () => this.copy());
    button(this.codeRow, "menu-button small", "照著縫", () => this.follow());
    this.codeSays = el(this.codeRow, "span", "sew-code-says");
  }

  /** The hero comes in: their own banner is on the pole if they have one, else everybody's. */
  enter(): void {
    const { heraldry, hero } = this.progress.data;
    this.hero = heraldry.own[hero] ? hero : null;
    this.asked = null;
    this.showCode(false);
    this.show();
  }

  /** Whether a key pressed on `target` is typed into the code. */
  typing(target: EventTarget | null): boolean {
    return target === this.codeText;
  }

  /** A key pressed while typing the code: Enter sews what it says, Esc puts it away, the others are text. */
  typed(code: string): void {
    if (code === "Enter") this.follow();
    else if (code === "Escape") this.showCode(false);
  }

  /** A key of the workshop's own: 1–4 pull a drawer, R sews at random. */
  press(code: string): void {
    const at = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(code);
    if (at >= 0) this.pull(DRAWERS[at].id);
    else if (code === "KeyR") this.roll();
  }

  /** The banner waves; call once a frame while the page is open. */
  update(now: number): void {
    const { data } = this.picture;
    const { width, height, side, top, scale } = STAGE;
    data.fill(0);
    const middle = width >> 1;
    fill(data, middle - 1, 6, 3, height - 6, WOOD, DARK);
    fill(data, side - 4, top - 4, width - 2 * (side - 4), 4, WOOD, DARK);
    for (const x of [side - 6, width - side + 3]) fill(data, x, top - 5, 3, 6, BRASS, DARK);
    fill(data, middle - 1, 1, 3, 5, BRASS, BRASS);
    fill(data, middle, 0, 1, 1, BRASS, BRASS);
    wave(this.cloth, CLOTH.width * scale, data, width, side, top, calm() ? 0.4 : now, this.sewn ? 1 : 0.55);
    this.stage.getContext("2d")?.putImageData(this.picture, 0, 0);
  }

  /** The code that flies now for whoever is sewn for (null: none). */
  private get sewn(): string | null {
    const { banner, own } = this.progress.data.heraldry;
    return this.hero === null ? banner : (own[this.hero] ?? null);
  }

  private show(): void {
    const { progress, hero } = this;
    this.blazon = readBlazon(this.sewn ?? progress.data.heraldry.banner) ?? this.blazon;
    this.cloth = clothDots(this.blazon, STAGE.scale);
    this.codeText.value = blazonCode(this.blazon);
    this.flag.classList.toggle("on", this.sewn !== null);
    this.flag.title =
      this.sewn === null ? "升起這面旗" : hero === null ? "取下，用回原本的旗" : "取下，跟大家用同一面";
    this.whose();
    for (const [id, tab] of this.drawers) tab.classList.toggle("on", id === this.drawer);
    this.fillShelf();
    this.tell();
    this.update(performance.now() / 1000);
  }

  /** For whom: everybody, or the hero who is here. */
  private whose(): void {
    const { hero: here } = this.progress.data;
    this.whom.replaceChildren();
    const turn = (hero: HeroId | null) => () => {
      this.hero = hero;
      this.sound?.play("uiMove");
      this.show();
    };
    const all = button(this.whom, "sew-who", "", turn(null));
    all.title = "大家的旗";
    all.append(artImage(MENU_ICONS.tent, "sew-who-icon", "大家的旗"));
    const one = button(this.whom, "sew-who", "", turn(here));
    one.title = `${heroDef(here).name}自己的旗`;
    one.dataset.faction = heroDef(here).emblem;
    portrait(one, this.portraits, { kind: "hero", id: here }, "sew-who-face");
    all.classList.toggle("on", this.hero === null);
    one.classList.toggle("on", this.hero !== null);
    one.classList.toggle("has", this.progress.data.heraldry.own[here] !== undefined);
  }

  private tool(art: PixelArt, title: string, act: () => void): HTMLButtonElement {
    const b = button(this.tools, "menu-button small sew-tool", "", act);
    b.title = title;
    b.append(artImage(art, "sew-tool-icon", title));
    return b;
  }

  private pull(drawer: Drawer): void {
    this.drawer = drawer;
    this.asked = null;
    this.shelf.scrollTop = 0;
    this.sound?.play("uiMove");
    this.show();
  }

  /** Sew `blazon` on (null: take down what flies there). */
  private sew(blazon: Blazon | null): void {
    this.progress.sewBanner(blazon && blazonCode(blazon), this.hero);
    this.sound?.play(blazon ? "uiPick" : "uiMove");
    this.show();
    this.changed();
  }

  private pick(change: Partial<Blazon>, part: Part): void {
    this.asked = part;
    if (earned(part, this.progress.data)) return this.sew({ ...this.blazon, ...change });
    this.sound?.play("uiMove");
    this.show();
  }

  private roll(): void {
    this.asked = null;
    this.sew(rollBlazon(this.progress.data, Math.random));
  }

  private fillShelf(): void {
    const { shelf, drawer, blazon } = this;
    shelf.replaceChildren();
    this.tiles.clear();
    shelf.dataset.drawer = drawer;
    if (drawer === "shape")
      for (const shape of SHAPE_IDS)
        this.tile(SHAPES[shape], blazon.shape === shape, { shape }, (face) =>
          sketch(face, clothDots({ ...blazon, shape }), CLOTH.width),
        );
    else if (drawer === "pattern")
      for (const pattern of PATTERN_IDS)
        this.tile(PATTERNS[pattern], blazon.pattern === pattern, { pattern }, (face) =>
          sketch(face, clothDots({ ...blazon, pattern, emblem: "none" }), CLOTH.width),
        );
    else if (drawer === "emblem")
      for (const emblem of EMBLEM_IDS)
        this.tile(EMBLEMS[emblem], blazon.emblem === emblem, { emblem }, (face) => {
          face.style.setProperty("--cloth", css(DYES[blazon.field].color));
          sketch(face, emblemDots(emblem, blazon.mark, blazon.field), SIGN);
        });
    else this.dyes();
  }

  /** The three things that are dyed, and the dyes. */
  private dyes(): void {
    const { blazon } = this;
    const idle: Partial<Record<Vat, boolean>> = {
      second: blazon.pattern === "plain",
      mark: blazon.emblem === "none",
    };
    if (idle[this.vat]) this.vat = "field";
    const vats = el(this.shelf, "div", "sew-vats");
    for (const [k, { id, name }] of VATS.entries()) {
      const vat = button(vats, "sew-vat", "", () => {
        this.vat = id;
        this.asked = null;
        this.sound?.play("uiMove");
        this.show();
      });
      vat.title = name;
      vat.disabled = idle[id] ?? false;
      vat.classList.toggle("on", id === this.vat);
      const colors = dyesOf(blazon).map((dye, n) => (n === k ? dye : DULL[n]));
      sketch(vat, paintCloth(blazon, colors), CLOTH.width);
      el(vat, "span", "", name);
    }
    const row = el(this.shelf, "div", "sew-dyes");
    for (const id of DYE_IDS)
      this.tile(
        DYES[id],
        blazon[this.vat] === id,
        { [this.vat]: id } as Partial<Record<Vat, DyeId>>,
        (face) => face.style.setProperty("--cloth", css(DYES[id].color)),
        row,
      );
  }

  private tile(
    part: Part,
    on: boolean,
    change: Partial<Blazon>,
    draw: (face: HTMLElement) => void,
    row: HTMLElement = this.shelf,
  ): void {
    const open = earned(part, this.progress.data);
    const b = button(row, "camp-tile sew-tile", "", () => this.pick(change, part));
    b.title = part.name;
    b.classList.toggle("on", on);
    b.classList.toggle("locked", !open);
    b.classList.toggle("asked", part === this.asked && !open);
    const face = el(b, "span", "camp-face");
    draw(face);
    if (!open) face.append(artImage(MENU_ICONS.lock, "camp-corner", "未取得"));
    if (on && !this.asked) this.asked = part;
  }

  /** The part asked about, in a line. */
  private tell(): void {
    const { about, asked } = this;
    about.replaceChildren();
    if (!asked) return;
    el(about, "span", "sew-name", asked.name);
    if (!asked.deed || earned(asked, this.progress.data)) return;
    about.append(artImage(MENU_ICONS.lock, "chip-icon", "未取得"));
    el(about, "span", "sew-how", asked.deed.text);
  }

  private showCode(open: boolean): void {
    this.coding = open;
    this.codeRow.hidden = !open;
    this.codeSays.textContent = "";
    if (!open) this.codeText.blur();
    else this.codeText.value = blazonCode(this.blazon);
  }

  private copy(): void {
    this.codeText.value = blazonCode(this.blazon);
    this.codeText.select();
    navigator.clipboard?.writeText(this.codeText.value).then(
      () => (this.codeSays.textContent = "已複製"),
      () => (this.codeSays.textContent = "請手動複製"),
    );
  }

  /** Sew the banner of a code somebody else has handed on: as far as one has what it takes. */
  private follow(): void {
    const blazon = readBlazon(this.codeText.value);
    const lacks = blazon ? missing(blazon, this.progress.data) : [];
    if (blazon && lacks.length === 0) this.sew(blazon);
    const says = blazon ? "已縫好" : "認不出這個旗號";
    this.codeSays.textContent = lacks.length > 0 ? `還沒有${lacks.map(({ name }) => name).join("、")}` : says;
  }
}

/** A bar of `color` with a dark edge at its right and its foot. */
function fill(
  data: Uint8ClampedArray,
  x: number,
  y: number,
  wide: number,
  high: number,
  color: Rgb,
  edge: Rgb,
): void {
  for (let v = y; v < y + high; v++)
    for (let u = x; u < x + wide; u++) {
      const o = (v * STAGE.width + u) * 4;
      const [r, g, b] = u === x + wide - 1 || v === y + high - 1 ? edge : color;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }
}
