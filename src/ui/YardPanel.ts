import { ENEMIES, type EnemyDef, type EnemyId } from "../content/enemies";
import { formsOf } from "../content/evolutions";
import { HUD_ICONS, type PixelArt } from "../content/icons";
import { SWORDS_ICON } from "../content/marchIcons";
import { MENU_ICONS } from "../content/menuIcons";
import { stageEnemies } from "../content/stageEnemies";
import { DEFAULT_STAGE, STAGE_IDS, stageDef, STAGES, type StageId } from "../content/stages";
import { PASSIVES, WEAPONS } from "../content/upgrades";
import { YARD, YARD_NAME } from "../content/yard";
import { YARD_ICON } from "../content/yardIcons";
import type { SoundSink } from "../feel/Feel";
import { describeOffer, type Offer } from "../game/progression";
import type { Session } from "../game/Session";
import { fits, racksOf, stepAt, stepsOf, type Piece } from "../game/yard/racks";
import { crowdOf, type Drill } from "../game/yard/Yard";
import type { PortraitSource } from "../render/Portraits";
import { artImage, pips, portrait } from "./art";
import { button, el } from "./dom";
import { iconImage, offerIcon } from "./LoadoutBar";
import { meterTable } from "./meterTable";

type Rack = "weapons" | "passives" | "soldiers" | "foes" | "damage";

const RACKS: readonly { id: Rack; name: string; art: PixelArt }[] = [
  { id: "weapons", name: "武器與融合", art: SWORDS_ICON },
  { id: "passives", name: "被動", art: HUD_ICONS.heart },
  { id: "soldiers", name: "士兵", art: HUD_ICONS.wall },
  { id: "foes", name: "對手", art: HUD_ICONS.skull },
  { id: "damage", name: "傷害", art: MENU_ICONS.scroll },
];
/** How often the damage is written anew (ms). */
const COUNTS = 500;

const SHOWN: Readonly<Record<Rack, readonly Piece["kind"][]>> = {
  weapons: ["weapon", "fusion"],
  passives: ["passive"],
  soldiers: ["soldier"],
  foes: [],
  damage: [],
};

/** The card a run would offer `piece` at `step` on. */
function offerOf(piece: Piece, step: number): Offer {
  const { kind } = piece;
  if (kind === "fusion") return { kind: "fuse", id: piece.id };
  if (kind === "soldier") return { kind: "recruit", id: piece.id, star: Math.max(1, step), isNew: step < 2 };
  if (kind === "passive")
    return { kind, id: piece.id, level: step > 1 ? PASSIVES[piece.id].levels.length : 1 };
  const form = formsOf(piece.id)[step - 3];
  if (form) return { kind: "evolve", id: piece.id, form };
  return { kind, id: piece.id, level: step > 1 ? WEAPONS[piece.id].levels.length : 1 };
}

/** 練武場's racks, beside the field: what the hero wears, whom they lead, who comes, and what it does. */
export class YardPanel {
  private readonly root: HTMLDivElement;
  private readonly grid: HTMLDivElement;
  private readonly words: HTMLDivElement;
  private readonly tabs = new Map<Rack, HTMLButtonElement>();
  private rack: Rack = "weapons";
  private land: StageId = DEFAULT_STAGE;
  private chosen: Piece | null = null;
  /** How many are asked for, if so many of them come at all. */
  private crowd: number = YARD.crowds[1];
  private writtenAt = 0;

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
    private readonly portraits: PortraitSource,
    /** Resolves when whoever this brings is in. */
    private readonly fetch: (who: Offer | EnemyId) => Promise<unknown> | null,
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "yard");
    const head = el(this.root, "div", "yard-head");
    for (const { id, name, art } of RACKS) {
      const tab = button(head, "yard-tab", "", () => this.turn(id));
      tab.append(artImage(art, "yard-tab-icon", name));
      tab.title = name;
      this.tabs.set(id, tab);
    }
    const fold = button(head, "yard-tab yard-fold", "", () => this.root.classList.toggle("folded"));
    fold.append(artImage(YARD_ICON, "yard-tab-icon", YARD_NAME));
    fold.title = "收起或打開兵器架";
    this.grid = el(this.root, "div", "yard-grid");
    this.words = el(this.root, "div", "yard-words");
    this.root.style.display = "none";
  }

  /** The hero has just come in: everything lies in its place. */
  enter(): void {
    this.chosen = null;
    this.rack = "weapons";
    this.land = DEFAULT_STAGE;
    this.crowd = this.session.yard.drill.crowd;
    this.root.classList.remove("folded");
    this.root.style.display = "";
    this.render();
  }

  leave(): void {
    this.root.style.display = "none";
  }

  /** What has been done so far goes on counting. */
  update(now: number): void {
    if (this.rack !== "damage" || this.root.style.display === "none" || now - this.writtenAt < COUNTS) return;
    this.writtenAt = now;
    this.count();
  }

  private turn(rack: Rack): void {
    this.sound?.play("uiMove");
    this.rack = rack;
    this.chosen = null;
    this.root.classList.remove("folded");
    this.render();
  }

  private render(): void {
    const { rack, grid, session } = this;
    for (const [id, tab] of this.tabs) tab.classList.toggle("on", id === rack);
    const { scrollTop } = grid;
    grid.replaceChildren();
    grid.className = `yard-grid ${rack}`;
    if (rack === "foes") this.foes();
    else if (rack === "damage") this.count();
    else
      for (const piece of racksOf(session.heroDef.weapon))
        if (SHOWN[rack].includes(piece.kind)) this.cell(piece);
    grid.scrollTop = scrollTop;
    this.describe();
  }

  private cell(piece: Piece): void {
    const { loadout } = this.session;
    const at = stepAt(loadout, piece);
    const most = stepsOf(piece);
    const offer = offerOf(piece, at);
    const on = this.chosen?.kind === piece.kind && this.chosen.id === piece.id;
    const cell = button(
      this.grid,
      `yard-cell${at > 0 ? " worn" : ""}${on ? " on" : ""}${piece.kind === "fusion" ? " fusion" : ""}`,
      "",
      () => void this.take(piece, at < most ? at + 1 : 0),
    );
    cell.title = describeOffer(offer).title;
    if (piece.kind === "soldier")
      portrait(cell, this.portraits, { kind: "soldier", id: piece.id, star: Math.max(1, at) });
    else {
      const look = offerIcon(offer);
      if (look) cell.append(iconImage(look.icon, "yard-icon", cell.title));
    }
    pips(cell, at, most);
  }

  private async take(piece: Piece, step: number): Promise<void> {
    const { session } = this;
    const fit = step === 0 || fits(session.loadout, piece);
    this.chosen = piece;
    this.sound?.play(fit ? "uiPick" : "uiMove");
    if (fit) {
      if (step > 0) await this.fetch(offerOf(piece, step));
      session.outfit(piece, step);
    }
    this.render();
    if (!fit) el(this.words, "div", "yard-full", "手上已經滿了，先放回一樣再拿。");
  }

  /** The chosen piece, in words; before anything is chosen, what one does here. */
  private describe(): void {
    const { words, chosen, session, rack } = this;
    words.replaceChildren();
    if (rack === "damage" || rack === "foes") return;
    if (!chosen) {
      el(words, "div", "yard-hint", "點一下拿起來，再點就升上去，點到底放回架上。");
      return;
    }
    const at = stepAt(session.loadout, chosen);
    const { title, tag, text } = describeOffer(offerOf(chosen, at));
    const line = el(words, "div", "yard-name", title);
    if (at > 0) {
      el(line, "span", "", tag);
      button(line, "menu-button small", "放回", () => void this.take(chosen, 0));
    }
    el(words, "div", "", text);
  }

  private foes(): void {
    const { grid, portraits } = this;
    const { drill } = this.session.yard;
    const ways = el(grid, "div", "yard-row");
    const way = (art: PixelArt, text: string, on: boolean, to: Partial<Drill>) => {
      const choice = button(ways, `yard-way${on ? " on" : ""}`, "", () => void this.call(to));
      choice.append(artImage(art, "chip-icon"));
      el(choice, "span", "", text);
    };
    way(YARD_ICON, "木人", drill.straw, { straw: true });
    way(SWORDS_ICON, "會動手", !drill.straw, { straw: false });
    const some = [...new Set(YARD.crowds.map((crowd) => crowdOf(drill.foe, crowd)))];
    const counts = some.length > 1 && el(grid, "div", "yard-row");
    for (const crowd of counts ? some : [])
      button(counts || grid, `yard-way${drill.crowd === crowd ? " on" : ""}`, `${crowd} 名`, () => {
        this.crowd = crowd;
        void this.call({});
      });
    const lands = el(grid, "div", "yard-row");
    for (const id of STAGE_IDS) {
      const land = button(lands, `yard-land${id === this.land ? " on" : ""}`, "", () => {
        this.land = id;
        this.sound?.play("uiMove");
        this.render();
      });
      portrait(land, portraits, { kind: "enemy", id: stageDef(id).finalBoss });
      land.title = STAGES[id].name;
    }
    const cells = el(grid, "div", "yard-cells");
    for (const foe of stageEnemies(this.land)) {
      const def: EnemyDef = ENEMIES[foe];
      const great = def.boss ? " boss" : def.elite ? " elite" : "";
      const cell = button(
        cells,
        `yard-cell${great}${foe === drill.foe ? " worn on" : ""}`,
        "",
        () => void this.call({ foe }),
      );
      cell.title = def.name;
      portrait(cell, portraits, { kind: "enemy", id: foe });
    }
    el(grid, "div", "yard-foe", ENEMIES[drill.foe].name);
  }

  private async call(to: Partial<Drill>): Promise<void> {
    const { yard } = this.session;
    const drill = { ...yard.drill, crowd: this.crowd, ...to };
    this.sound?.play("uiPick");
    await this.fetch(drill.foe);
    yard.call(drill);
    this.render();
  }

  private count(): void {
    const { grid, session } = this;
    const { scrollTop } = grid;
    meterTable(grid, session);
    if (grid.childElementCount === 0) el(grid, "div", "yard-hint", "還沒有人挨打。");
    button(grid, "menu-button small yard-zero", "歸零", () => {
      session.meter.clear();
      this.count();
    });
    grid.scrollTop = scrollTop;
  }
}
