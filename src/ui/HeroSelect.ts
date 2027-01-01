import { FACTIONS, SOLDIERS } from "../content/army";
import { unlockDef } from "../content/armory";
import { HERO_IDS, heroDef, type HeroId } from "../content/heroes";
import { SYNERGY_ICONS } from "../content/icons";
import { PASSIVE_ICONS, WEAPON_ICONS } from "../content/loadoutIcons";
import { MENU_ICONS } from "../content/menuIcons";
import { OWN_WAY, SCHOOL_ICONS } from "../content/schoolIcons";
import { SCHOOL_DEFS, SCHOOLS, schoolsOf, type SchoolId } from "../content/schools";
import type { PixelArt } from "../content/icons";
import { WEAPONS } from "../content/upgrades";
import type { SoundSink } from "../feel/Feel";
import type { Progress } from "../meta/Progress";
import type { PortraitSource } from "../render/Portraits";
import { YARD_NAME } from "../content/yard";
import { YARD_ICON } from "../content/yardIcons";
import { artImage, chip, portrait } from "./art";
import { button, el, keyLabel } from "./dom";
import type { BountyBoard } from "./BountyBoard";

/** The full length of the bars: a little more than the best hero has. */
const FULL = { hp: 220, speed: 5.8 };
/** Speeds differ by little: the bar starts here, or they would all look the same. */
const SLOWEST = 3.6;

/**
 * Pick the hero for the next run. Everyone is a portrait; only the chosen one is described, and stands
 * behind the menu in person. Locked heroes are a silhouette, and say what unlocks them once chosen.
 * ←/→ (or A/D, or 1–0) move the choice, ↑/↓ turn to another way of that hero (流派), Enter goes on, Esc goes
 * back. The picks are remembered.
 */
export class HeroSelect {
  private readonly root: HTMLDivElement;
  private readonly tiles = new Map<HeroId, HTMLButtonElement>();
  private readonly row: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private readonly startButton: HTMLButtonElement;
  private choice: HeroId;
  /** When the screen opened: the key that opened it (Enter on the title) must not also set out. */
  private openedAt = 0;
  /** Called whenever the highlighted hero changes (main swaps the model behind the menu). */
  onChoice?: (id: HeroId) => void;

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly portraits: PortraitSource,
    private readonly actions: { start: (id: HeroId) => void; back: () => void; train: (id: HeroId) => void },
    private readonly board: BountyBoard,
    private readonly sound?: SoundSink,
  ) {
    this.choice = progress.data.hero;
    this.root = el(parent, "div", "menu menu-pick menu-heroes");
    const head = el(this.root, "div", "pick-head");
    button(head, "menu-button", "返回", () => this.back(), "Esc");
    el(head, "div", "pick-title", "選擇英雄");
    board.opener(head);
    const dock = el(this.root, "div", "pick-dock");
    this.row = el(dock, "div", "pick-row");
    const card = el(dock, "div", "pick-card");
    this.card = el(card, "div", "pick-body");
    const ends = el(card, "div", "pick-ends");
    const trial = button(ends, "menu-button pick-try", "試招", () => this.train(), "T");
    trial.prepend(artImage(YARD_ICON, "chip-icon"));
    trial.title = `${YARD_NAME}：借這位英雄、任何技能和士兵來試`;
    this.startButton = button(ends, "menu-button primary pick-go", "選擇戰場", () => this.start(), "Enter");

    window.addEventListener("keydown", (e) => {
      if (!this.visible || e.timeStamp <= this.openedAt) return;
      if (e.code === "Enter") this.start();
      else if (e.code === "Escape") this.back();
      else if (e.code === "KeyT") this.train();
      else if (e.code === "ArrowLeft" || e.code === "KeyA") this.step(-1);
      else if (e.code === "ArrowRight" || e.code === "KeyD") this.step(1);
      else if (e.code === "ArrowUp" || e.code === "KeyW") this.turn(-1);
      else if (e.code === "ArrowDown" || e.code === "KeyS") this.turn(1);
      else if (/^Digit\d$/.test(e.code)) {
        const id = HERO_IDS[(Number(e.code.slice(5)) + 9) % 10];
        if (id) this.pick(id);
      }
    });
    this.hide();
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  show(): void {
    this.choice = this.progress.heroOpen(this.progress.data.hero) ? this.progress.data.hero : HERO_IDS[0];
    this.board.refresh();
    this.root.style.display = "flex";
    this.openedAt = performance.now();
    // Someone may have been unlocked at the camp since.
    this.row.replaceChildren();
    HERO_IDS.forEach((id, k) => this.tiles.set(id, this.tile(id, k)));
    this.render();
    this.onChoice?.(this.choice);
  }

  hide(): void {
    this.root.style.display = "none";
  }

  private step(delta: number): void {
    const n = HERO_IDS.length;
    this.pick(HERO_IDS[(HERO_IDS.indexOf(this.choice) + delta + n) % n]);
  }

  /** The next way this hero has learnt (流派), or back to their own. */
  private turn(delta: number): void {
    const ways = [null, ...schoolsOf(this.choice).filter((id) => this.progress.schoolOpen(id))];
    if (ways.length === 1) return;
    const at = ways.indexOf(this.progress.schoolOf(this.choice) ?? null);
    this.go(ways[(at + delta + ways.length) % ways.length]);
  }

  private go(way: SchoolId | null): void {
    if ((this.progress.schoolOf(this.choice) ?? null) === way) return;
    this.progress.pickSchool(this.choice, way);
    this.sound?.play("uiMove");
    this.describe(this.choice);
  }

  private pick(id: HeroId): void {
    if (id === this.choice) return;
    this.choice = id;
    this.sound?.play("uiMove");
    this.progress.pickHero(id);
    this.render();
    this.onChoice?.(id);
  }

  private train(): void {
    this.sound?.play("uiPick");
    this.actions.train(this.choice);
  }

  private start(): void {
    if (!this.progress.heroOpen(this.choice)) return;
    this.sound?.play("uiPick");
    this.actions.start(this.choice);
  }

  private back(): void {
    this.sound?.play("uiMove");
    this.actions.back();
  }

  private tile(id: HeroId, index: number): HTMLButtonElement {
    const tile = button(this.row, "pick-tile", "", () => this.pick(id));
    const { name, emblem } = heroDef(id);
    tile.dataset.faction = emblem;
    tile.title = name;
    tile.setAttribute("aria-label", name);
    portrait(el(tile, "span", "pick-face"), this.portraits, { kind: "hero", id });
    // (The tenth is 0.)
    el(tile, "span", "pick-key key", String((index + 1) % 10));
    if (!this.progress.heroOpen(id)) {
      tile.classList.add("locked");
      tile.append(artImage(MENU_ICONS.lock, "pick-lock", "未解鎖"));
    }
    return tile;
  }

  private render(): void {
    for (const [id, tile] of this.tiles) tile.classList.toggle("on", id === this.choice);
    this.offerStart(this.choice);
    this.describe(this.choice);
  }

  /** The chosen hero in words: who, how strong, with what, and the one thing only they can do. */
  private describe(id: HeroId): void {
    const way = this.progress.schoolOf(id);
    const def = way ? SCHOOL_DEFS[way] : heroDef(id);
    this.card.dataset.faction = def.emblem;
    this.card.replaceChildren();
    const who = el(this.card, "div", "pick-who");
    const name = el(who, "div", "pick-name", def.name);
    el(name, "span", "pick-style", def.style);
    el(who, "div", "pick-line", def.role);
    const bars = el(who, "div", "pick-bars");
    bar(bars, PASSIVE_ICONS.vigor, "生命", String(def.maxHp), def.maxHp / FULL.hp);
    bar(
      bars,
      PASSIVE_ICONS.swift,
      "速度",
      def.speed.toFixed(1),
      (def.speed - SLOWEST) / (FULL.speed - SLOWEST),
    );

    const trait = el(this.card, "div", "pick-trait");
    const kit = el(trait, "div", "pick-kit");
    const weapon = WEAPONS[def.weapon];
    const item = (art: PixelArt | HTMLImageElement, text: string, title: string) => {
      const box = el(kit, "span", "pick-item");
      const slot = el(box, "span", "pick-slot");
      slot.append("rows" in art ? artImage(art, "pick-icon") : art);
      el(box, "span", "", text);
      box.title = title;
    };
    item(WEAPON_ICONS[def.weapon], weapon.name, `起手武器：${weapon.describe(1)}`);
    const { name: faction } = FACTIONS[def.emblem];
    item(SYNERGY_ICONS[def.emblem], faction, `羈絆中算作 1 名${faction}`);
    if (def.startSoldier) {
      const soldier = SOLDIERS[def.startSoldier];
      const likeness = portrait(kit, this.portraits, { kind: "soldier", id: def.startSoldier });
      item(likeness, soldier.name, `開局帶 1 名${soldier.name}`);
    }
    const head = el(trait, "div", "pick-trait-head");
    el(head, "div", "pick-trait-name", def.trait.name);
    this.ways(head, id, way);
    el(trait, "div", "pick-text", def.trait.text);
  }

  /** 流派: the ways this hero can go, an emblem each. One not learnt yet says what it takes. */
  private ways(parent: HTMLElement, hero: HeroId, way: SchoolId | undefined): void {
    const all = schoolsOf(hero);
    if (all.length === 0 || !this.progress.heroOpen(hero)) return;
    const row = el(parent, "div", "pick-ways");
    const emblem = (art: PixelArt, name: string, on: boolean, open: boolean, id: SchoolId | null) => {
      const root = button(row, "pick-way", "", () => this.go(id));
      root.append(artImage(art, "pick-way-art", name));
      root.classList.toggle("on", on);
      root.disabled = !open;
      root.title = name;
      if (!open) root.append(artImage(MENU_ICONS.lock, "pick-way-lock", ""));
    };
    emblem(OWN_WAY, heroDef(hero).trait.name, !way, true, null);
    all.forEach((id, k) => {
      const open = this.progress.schoolOpen(id);
      const { name } = SCHOOLS[id];
      const by = k > 0 ? `流派「${SCHOOLS[all[k - 1]].name}」` : heroDef(hero).name;
      const text = open ? `流派「${name}」` : `流派「${name}」：用${by}獲勝一次就能學會`;
      emblem(SCHOOL_ICONS[id], text, way === id, open, id);
    });
  }

  /** On to the battlefields; for someone not unlocked, what that takes. */
  private offerStart(id: HeroId): void {
    const { unlock } = heroDef(id);
    const go = this.startButton;
    go.disabled = !this.progress.heroOpen(id);
    go.classList.toggle("need", go.disabled);
    if (!go.disabled || !unlock) {
      keyLabel(go, "選擇戰場", "Enter");
      return;
    }
    const { cost, condition } = unlockDef(unlock);
    go.replaceChildren(artImage(MENU_ICONS.lock, "pick-go-lock", "未解鎖"));
    el(go, "span", "", this.progress.unlockOpen(unlock) ? "在營地解鎖" : condition!.text);
    chip(go, MENU_ICONS.medal, String(cost), "戰功");
  }
}

/** One of the hero's numbers as a bar. */
function bar(parent: HTMLElement, art: PixelArt, label: string, value: string, share: number): void {
  const row = el(parent, "div", "pick-bar");
  row.title = label;
  row.append(artImage(art, "chip-icon", label));
  const track = el(row, "span", "pick-track");
  el(track, "span", "pick-fill").style.width = `${Math.round(share * 100)}%`;
  el(row, "span", "pick-value", value);
}
