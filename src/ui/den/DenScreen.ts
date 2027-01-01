import {
  chestQuality,
  DEALER_SAYS,
  DEN,
  fits,
  PRIZE_NAMES,
  PRIZES,
  stakesAt,
  TABLE_NAMES,
  TABLE_TEXT,
  TABLES,
  type Prize,
  type TableId,
} from "../../content/den";
import { CHEST_ICONS, DEN_ICON, EMPTY_CHEST, TABLE_ICONS } from "../../content/denIcons";
import { gearText, QUALITIES, type Quality } from "../../content/gear";
import { MATERIAL_ICONS } from "../../content/gearIcons";
import type { PixelArt } from "../../content/icons";
import { MENU_ICONS } from "../../content/menuIcons";
import type { SoundSink } from "../../feel/Feel";
import type { MoveVector } from "../../game/Input";
import type { Progress } from "../../meta/Progress";
import type { DenView, Free } from "../../render/den/DenView";
import type { PortraitSource } from "../../render/Portraits";
import { affixList } from "../affixUi";
import { artImage, chip } from "../art";
import { button, el } from "../dom";
import { gearName, gearTile, materials } from "../gearUi";
import { ClawPlay } from "./ClawPlay";
import { DicePlay } from "./DicePlay";
import { PachinkoPlay } from "./PachinkoPlay";
import { PusherPlay } from "./PusherPlay";
import type { House, Play, Result } from "./play";
import { RacePlay } from "./RacePlay";

const PRIZE_ART: Readonly<Record<Prize, PixelArt>> = {
  merit: MENU_ICONS.medal,
  iron: MATERIAL_ICONS.iron,
  gear: CHEST_ICONS[2],
};
const PRIZE_TEXT: Readonly<Record<Prize, string>> = {
  merit: "贏多少，拿多少戰功",
  iron: `每 ${DEN.iron} 戰功折 1 天鐵，大贏還有塔心`,
  gear: "贏來的都進寶箱，裝越多開越好",
};
const figure = (n: number) => Math.round(n).toLocaleString("en-US");
const any = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** How long his words stay, and what a round came to (s). */
const SPEAKS = 3.4;
const TELLS = 3.2;
/** A win of so many times the stake is a great one. */
const GREAT = 8;

/**
 * 賭坊: three tables at which 戰功 is staked, over a picture of its own (render/den). What a win is paid in, the
 * stake and the button are the same at all of them; what one bets on is each table's own (ui/den/*Play.ts).
 */
export class DenScreen {
  private readonly root: HTMLDivElement;
  private readonly bar: HTMLElement;
  private readonly means: HTMLElement;
  private readonly words: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly dock: HTMLElement;
  private readonly tabs = new Map<TableId, HTMLButtonElement>();
  private readonly table: HTMLElement;
  private readonly prizes = new Map<Prize, HTMLButtonElement>();
  private readonly prizeNote: HTMLElement;
  private readonly chest: HTMLElement;
  private readonly stakes: HTMLElement;
  private readonly go: HTMLButtonElement;
  private readonly sheet: HTMLElement;
  private readonly plays: Readonly<Record<TableId, Play>>;
  /** The stick of the gamepad in use, if there is one. */
  stick: MoveVector | null = null;
  private at: TableId = "dice";
  private prize: Prize = "merit";
  private stake: number = DEN.stakes[0];
  private speaks = 0;
  private tells = 0;
  private free: Free = { x: 0, y: 0, w: 1, h: 1 };

  constructor(
    parent: HTMLElement,
    private readonly progress: Progress,
    private readonly portraits: PortraitSource,
    readonly view: DenView,
    private readonly actions: {
      /** Back to the camp. */
      leave: () => void;
      /** The wallet, the smithy or its store have changed. */
      changed: () => void;
    },
    private readonly sound?: SoundSink,
  ) {
    this.root = el(parent, "div", "den");
    this.feel(el(this.root, "div", "den-field"));
    const top = (this.bar = el(this.root, "div", "den-top"));
    button(top, "menu-button", "返回", () => this.close(), "Esc");
    const title = el(top, "div", "den-title");
    title.append(artImage(DEN_ICON, "den-title-icon"));
    el(title, "span", "menu-title-text", "賭坊");
    this.means = el(top, "div", "den-means");

    this.words = el(this.root, "div", "camp-words den-words");
    this.banner = el(this.root, "div", "den-banner");

    this.dock = el(this.root, "div", "den-dock");
    const tabs = el(this.dock, "div", "den-tabs");
    for (const id of TABLES) {
      const tab = button(tabs, "den-tab", "", () => this.turn(id));
      this.tabs.set(id, tab);
    }
    this.table = el(this.dock, "div", "den-table");
    const prizes = el(this.dock, "div", "den-prizes");
    for (const id of PRIZES) {
      const tile = button(prizes, "den-prize", "", () => this.ask(id));
      tile.append(artImage(PRIZE_ART[id], "den-prize-icon"));
      el(tile, "span", "", PRIZE_NAMES[id]);
      this.prizes.set(id, tile);
    }
    this.prizeNote = el(this.dock, "div", "den-note");
    this.chest = el(this.dock, "div", "den-chest");
    this.stakes = el(this.dock, "div", "den-stakes");
    this.go = button(this.dock, "menu-button primary den-go", "", () => this.begin());
    this.sheet = el(this.root, "div", "den-sheet");
    this.sheet.addEventListener("click", (e) => {
      if (e.target === this.sheet) this.fold();
    });

    const house = this.house();
    this.plays = {
      dice: new DicePlay(this.table, house),
      pachinko: new PachinkoPlay(this.table, house),
      race: new RacePlay(this.table, house),
      claw: new ClawPlay(this.table, house),
      pusher: new PusherPlay(this.table, house),
    };

    // Ahead of everyone else: the camp behind it waits.
    for (const type of ["keydown", "keyup"] as const)
      window.addEventListener(
        type,
        (e) => {
          if (!this.visible) return;
          e.stopImmediatePropagation();
          this.key(e.code, type === "keydown", e.repeat);
        },
        true,
      );
    new ResizeObserver(() => this.measure()).observe(this.dock);
    window.addEventListener("resize", () => this.measure());
    this.root.style.display = "none";
  }

  /** Whether the stick steers something on the table. */
  get steers(): boolean {
    return this.up && this.play.steers === true && !this.sheet.classList.contains("on");
  }

  get visible(): boolean {
    return this.root.style.display !== "none";
  }

  /** Whether something is at stake just now. */
  get playing(): boolean {
    return this.play.busy;
  }

  open(): void {
    const { den, hero } = this.progress.data;
    this.root.style.display = "flex";
    this.prize = den.prize;
    this.stake = den.stake;
    this.view.enter(hero);
    this.turn(this.at, true);
    this.say(any(DEALER_SAYS.greets));
    this.sound?.play("uiPick");
  }

  /** Once a frame while it is open. */
  update(dt: number, width: number, height: number): void {
    this.play.update(dt);
    this.view.update(dt, width, height, this.free);
    this.speaks -= dt;
    this.words.classList.toggle("on", this.speaks > 0);
    if (this.speaks > 0) {
      const { x, y } = this.view.mouth;
      // (Wherever he stands, the whole of it stays in the picture, and beside the dock.)
      const half = this.words.offsetWidth / 2 + 8;
      const most = this.free.w * innerWidth - half;
      this.words.style.left = `${Math.round(Math.max(half, Math.min(most, x * innerWidth)))}px`;
      this.words.style.top = `${Math.round(y * innerHeight)}px`;
    }
    this.tells -= dt;
    if (this.tells <= 0) this.banner.classList.remove("on");
  }

  private get play(): Play {
    return this.plays[this.at];
  }

  /** Whether the table one looks at is up. */
  private get up(): boolean {
    return TABLES.indexOf(this.at) < this.progress.data.den.level;
  }

  private house(): House {
    // (A getter would see the house as its own `this`.)
    const own = () => this;
    return {
      progress: this.progress,
      portraits: this.portraits,
      view: this.view,
      sound: this.sound,
      get prize() {
        return own().prize;
      },
      get stake() {
        return own().stake;
      },
      say: (text) => this.say(text),
      done: (result) => this.done(result),
      changed: () => this.render(),
      stick: () => own().stick,
      sheet: (fill) => this.unfold(fill),
    };
  }

  private say(text: string): void {
    this.words.textContent = text;
    this.speaks = SPEAKS;
  }

  private close(): void {
    if (this.sheet.classList.contains("on")) return this.fold();
    this.play.leave();
    this.root.style.display = "none";
    this.sound?.play("uiMove");
    this.actions.leave();
  }

  /** Over to another table. */
  private turn(id: TableId, quietly = false): void {
    if (this.play.busy) return;
    this.play.leave();
    this.at = id;
    this.root.dataset.table = id;
    for (const play of Object.values(this.plays))
      play.root.style.display = play.id === id && this.up ? "" : "none";
    this.view.show(id);
    if (this.up) this.play.enter();
    else this.play.peek?.();
    if (!quietly) this.sound?.play("uiMove");
    this.render();
  }

  private ask(prize: Prize): void {
    if (this.play.busy) return;
    this.prize = prize;
    this.sound?.play("uiMove");
    this.render();
  }

  private put(stake: number): void {
    if (this.play.busy) return;
    this.stake = stake;
    this.sound?.play("denChip");
    this.render();
  }

  /** The most that may be staked on the bet just now. */
  private get most(): number {
    const { merit, den } = this.progress.data;
    const { pays } = this.play;
    const may = stakesAt(den.level).filter(
      (s) => fits(s, pays) && (s <= merit || this.progress.denTreats(s)),
    );
    return may.at(-1) ?? 0;
  }

  /** The button: another table is put up, or a round begins. */
  private begin(): void {
    const { play, progress } = this;
    if (!this.up) {
      if (!progress.raiseDen()) return;
      this.sound?.play("promote");
      this.actions.changed();
      return this.turn(this.at, true);
    }
    if (play.busy) return play.push();
    if (!play.ready) return;
    if (this.stake > this.most || !progress.stakeDen(this.at, this.stake, this.prize)) return;
    this.tells = 0;
    this.speaks = 0;
    play.begin();
    this.actions.changed();
    this.render();
  }

  private done({ worth, luck, title, faces, extra = 0 }: Result): void {
    const { stake, prize, progress, view, banner } = this;
    const paid = progress.payDen(prize, stake, worth, luck);
    const won = worth > stake;
    const great = worth >= stake * GREAT;
    view.hears(won);
    banner.replaceChildren();
    const head = el(banner, "div", "den-banner-title");
    if (faces) head.append(...faces);
    el(head, "span", "", title);
    const got = el(banner, "div", "den-banner-got");
    if (worth === 0) el(got, "span", "", "沒中");
    if (paid.merit > 0) chip(got, MENU_ICONS.medal, `+${figure(paid.merit)}`, "戰功");
    if (paid.core > 0) chip(got, MATERIAL_ICONS.core, `+${figure(paid.core)}`, "塔心");
    if (paid.iron > 0) chip(got, MATERIAL_ICONS.iron, `+${figure(paid.iron)}`, "天鐵");
    if (paid.chest > 0) chip(got, CHEST_ICONS[2], `+${figure(paid.chest)}`, "寶箱");
    if (extra > 0) el(banner, "div", "den-banner-feat", `第一次收藏　戰功 +${extra}`);
    for (const { name, merit } of paid.feats)
      el(banner, "div", "den-banner-feat", `成就「${name}」　戰功 +${merit}`);
    banner.classList.toggle("won", won);
    banner.classList.toggle("great", great);
    banner.classList.remove("on");
    // (Begun anew, or it would not come in again.)
    void banner.offsetWidth;
    banner.classList.add("on");
    this.tells = TELLS + paid.feats.length;
    this.say(any(great ? DEALER_SAYS.big : won ? DEALER_SAYS.wins : DEALER_SAYS.loses));
    this.sound?.play(great ? "denGreat" : won ? "denWin" : "denLose");
    this.actions.changed();
    this.render();
  }

  /** Open the chest, and show what was in it. */
  private unpack(): void {
    if (this.play.busy) return;
    const got = this.progress.openDenChest();
    if (!got) return;
    const { piece, kept } = got;
    this.sound?.play(piece.quality >= 2 ? "denGreat" : "chestOpen");
    this.actions.changed();
    this.unfold((card) => {
      card.dataset.quality = String(piece.quality);
      card.append(artImage(CHEST_ICONS[piece.quality], "den-card-chest"));
      gearTile(card, piece);
      const name = el(card, "span", "gear-name", gearName(piece));
      name.dataset.quality = String(piece.quality);
      el(card, "div", "den-card-text", gearText(piece));
      affixList(card, piece.affixes);
      el(card, "div", "den-note", kept ? "收進工匠的倉庫" : "倉庫滿了，工匠把它拆成了材料");
    }, "收下");
    this.render();
  }

  /** Something to be looked at, over everything else. */
  private unfold(fill: (card: HTMLElement) => void, verb = "好"): void {
    this.sheet.replaceChildren();
    const card = el(this.sheet, "div", "den-card");
    fill(card);
    button(card, "menu-button primary", verb, () => this.fold(), "Enter");
    this.sheet.classList.add("on");
  }

  private fold(): void {
    this.sheet.classList.remove("on");
    this.sound?.play("uiMove");
  }

  private key(code: string, down: boolean, repeat: boolean): void {
    if (this.sheet.classList.contains("on")) {
      if (down && !repeat && ["Enter", "Escape", "Space"].includes(code)) this.fold();
      return;
    }
    if (this.up && this.play.key(code, down)) return;
    if (!down) return;
    if (code === "Escape" && !repeat) this.close();
    else if ((code === "Enter" || code === "Space") && !repeat) this.begin();
    else if (code === "ArrowUp" || code === "ArrowDown") {
      const all = stakesAt(this.progress.data.den.level);
      const at = all.indexOf(this.stake) + (code === "ArrowUp" ? 1 : -1);
      if (all[at] !== undefined) this.put(all[at]);
    } else if (code === "KeyQ" || code === "KeyE") {
      const at = TABLES.indexOf(this.at) + (code === "KeyE" ? 1 : -1);
      this.turn(TABLES[(at + TABLES.length) % TABLES.length]);
    } else if (code === "KeyC") this.ask(PRIZES[(PRIZES.indexOf(this.prize) + 1) % PRIZES.length]);
  }

  /** What a finger on the picture means is for the table to say. */
  private feel(field: HTMLElement): void {
    const tell = (what: "down" | "move" | "up", e: PointerEvent) => {
      if (this.up) this.play.touch?.(what, e.clientX / innerWidth, e.clientY / innerHeight);
    };
    field.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary) return;
      field.setPointerCapture(e.pointerId);
      tell("down", e);
    });
    field.addEventListener("pointermove", (e) => {
      if (field.hasPointerCapture(e.pointerId)) tell("move", e);
    });
    field.addEventListener("pointerup", (e) => tell("up", e));
  }

  /** How much of the picture is free. */
  private measure(): void {
    if (!this.visible) return;
    const { left, top } = this.dock.getBoundingClientRect();
    const head = this.bar.getBoundingClientRect().bottom;
    const sideways = left > innerWidth * 0.3;
    const right = sideways ? left : innerWidth;
    const foot = sideways ? innerHeight : top;
    this.free = { x: 0, y: head / innerHeight, w: right / innerWidth, h: (foot - head) / innerHeight };
  }

  private render(): void {
    const { progress, play, up } = this;
    const { merit, forge, den } = progress.data;
    this.means.replaceChildren();
    chip(this.means, MENU_ICONS.medal, figure(merit), "戰功", "den-merit");
    materials(this.means, figure(forge.iron), figure(forge.core));

    for (const [id, tab] of this.tabs) {
      const open = TABLES.indexOf(id) < den.level;
      tab.classList.toggle("on", id === this.at);
      tab.classList.toggle("shut", !open);
      tab.title = TABLE_NAMES[id];
      tab.replaceChildren(artImage(TABLE_ICONS[id], "den-tab-icon", TABLE_NAMES[id]));
      if (id === this.at) el(tab, "span", "", TABLE_NAMES[id]);
      if (!open) tab.append(artImage(MENU_ICONS.lock, "den-tab-lock", "還沒擺出來"));
    }
    const { busy } = play;
    this.root.classList.toggle("busy", busy);
    this.root.classList.toggle("shut", !up);
    if (!up) return this.offer();

    for (const [id, tile] of this.prizes) tile.classList.toggle("on", id === this.prize);
    this.prizeNote.textContent = this.prize === "gear" ? "" : PRIZE_TEXT[this.prize];
    this.drawChest();
    const { most } = this;
    if (!busy && this.stake > most && most > 0) this.stake = most;
    this.stakes.replaceChildren();
    for (const s of stakesAt(den.level)) {
      const b = button(this.stakes, "den-stake", figure(s), () => this.put(s));
      b.classList.toggle("on", s === this.stake);
      b.disabled = s > most;
    }
    const treat = progress.denTreats(this.stake);
    this.go.replaceChildren();
    const mid = busy ? play.mid : null;
    this.go.disabled = busy ? mid === null : !play.ready || this.stake > most;
    el(this.go, "span", "", mid ?? play.verb);
    if (mid) return this.measure();
    if (treat) el(this.go, "span", "den-go-treat", "今天第一把，莊家請客");
    else chip(this.go, MENU_ICONS.medal, figure(this.stake));
    this.measure();
  }

  /** A table that is not up yet: what it costs, if it is the next. */
  private offer(): void {
    const { denCost, data } = this.progress;
    const next = TABLES.indexOf(this.at) === data.den.level;
    this.go.replaceChildren();
    el(this.go, "span", "", next ? "擺出這張檯子" : "先擺出前一張");
    if (next && denCost !== null) chip(this.go, MENU_ICONS.medal, figure(denCost));
    this.go.disabled = !next || denCost === null || denCost > data.merit;
    this.prizeNote.textContent = TABLE_TEXT[this.at];
    this.measure();
  }

  /** What is in the chest, and what it would open for. */
  private drawChest(): void {
    const { chest } = this;
    chest.replaceChildren();
    chest.style.display = this.prize === "gear" ? "" : "none";
    if (this.prize !== "gear") return;
    const holds = this.progress.data.den.chest;
    const quality = chestQuality(holds);
    const next = DEN.chest.find((cost) => cost > holds);
    chest.append(artImage(quality === null ? EMPTY_CHEST : CHEST_ICONS[quality], "den-chest-icon"));
    const middle = el(chest, "div", "den-chest-middle");
    const line = el(middle, "div", "den-chest-line");
    el(line, "span", "", figure(holds));
    if (next)
      el(
        line,
        "span",
        "den-chest-next",
        `${figure(next)} 開${QUALITIES[DEN.chest.indexOf(next as never) as Quality]}`,
      );
    const gauge = el(middle, "div", "den-gauge");
    el(gauge, "span", "").style.width = `${next ? (100 * holds) / next : 100}%`;
    const open = button(
      chest,
      "menu-button small",
      quality === null ? "開箱" : `開${QUALITIES[quality]}`,
      () => this.unpack(),
    );
    open.disabled = quality === null;
    if (quality !== null) open.dataset.quality = String(quality);
  }
}
