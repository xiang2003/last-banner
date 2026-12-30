import { PACHINKO, POCKETS } from "../../content/pachinko";
import { BALL_ICON, POCKET_ICONS, SLAP_ICON } from "../../content/denIcons";
import { MENU_ICONS } from "../../content/menuIcons";
import { Pachinko } from "../../game/den/pachinko";
import { artImage, chip } from "../art";
import { button, el } from "../dom";
import type { House, Play } from "./play";

/** One press of a key turns the knob so far. */
const TURNS = 0.05;
const MOUTH = POCKETS[0];
const CUP = POCKETS.find(({ kind }) => kind === "cup")!;
const GATE = POCKETS.find(({ kind }) => kind === "gate")!;

/** 小鋼珠: how hard they fly is all one can do about them, and three slaps on the frame. */
export class PachinkoPlay implements Play {
  readonly id = "pachinko";
  readonly root: HTMLElement;
  readonly verb = "開打";
  readonly ready = true;
  /** (The house pays what comes: a round that brings more than this is one in thousands.) */
  readonly pays = 1;
  private game: Pachinko | null = null;
  private power = 0.35;
  /** Whether the knob is held: balls go up one after another. */
  private shoots = false;
  private readonly left: HTMLElement;
  private readonly won: HTMLElement;
  private readonly gauge: HTMLElement;
  private readonly slap: HTMLButtonElement;
  private readonly slaps: HTMLElement;
  /** What the counters show, and what the big button says. */
  private told = "";
  private said: string | null = null;

  constructor(
    parent: HTMLElement,
    private readonly house: House,
  ) {
    this.root = el(parent, "div", "den-play den-pachinko");
    const counts = el(this.root, "div", "den-counts");
    this.left = el(counts, "div", "den-count");
    this.won = el(counts, "div", "den-count won");

    const knob = el(this.root, "div", "den-knob");
    button(knob, "den-step", "◀", () => this.set(this.power - TURNS));
    const track = el(knob, "div", "den-track");
    this.gauge = el(track, "span", "");
    button(knob, "den-step", "▶", () => this.set(this.power + TURNS));
    // The gauge is as good a handle as the picture.
    this.drag(track, (x) => {
      const { left, width } = track.getBoundingClientRect();
      return (x - left) / width;
    });

    this.slap = button(this.root, "menu-button small den-slap", "", () => this.hit());
    this.slap.append(artImage(SLAP_ICON, "chip-icon"));
    el(this.slap, "span", "", "拍檯子");
    this.slaps = el(this.slap, "span", "den-slaps");

    const pays = el(this.root, "div", "den-legend");
    chip(pays, POCKET_ICONS.mouth, `×${MOUTH.pays}`, "鬼嘴：轉一次輪盤");
    chip(pays, POCKET_ICONS.cup, `×${CUP.pays}`, "杯子");
    chip(pays, POCKET_ICONS.gate, `×${GATE.pays}`, "鬼門：輪盤三個一樣才開");
    this.set(this.power, true);
    this.tell();
  }

  get busy(): boolean {
    return this.game !== null;
  }

  /** The balls are held back, or go on. */
  get mid(): string | null {
    if (!this.game || this.game.left === 0) return null;
    return this.shoots ? "停手" : "再射";
  }

  push(): void {
    if (!this.game || this.game.left === 0) return;
    this.shoots = !this.shoots;
    this.house.sound?.play("uiMove");
    this.house.changed();
  }

  enter(): void {
    this.house.view.power = this.power;
    this.tell();
  }

  /** Whoever leaves takes along what they have won, and the balls they have not shot. */
  leave(): void {
    if (this.game) this.finish(true);
  }

  begin(): void {
    this.game = new Pachinko(Math.floor(Math.random() * 2 ** 31));
    this.board.begin(this.game);
    this.shoots = true;
    this.tell();
  }

  update(dt: number): void {
    const { game, board } = this;
    board.held = game !== null && this.shoots && game.left > 0;
    if (!game) return;
    game.update(Math.min(dt, 0.1), this.shoots ? this.power : null);
    this.hear(game);
    this.tell();
    if (game.over) this.finish();
  }

  key(code: string, down: boolean): boolean {
    const by = code === "ArrowLeft" ? -TURNS : code === "ArrowRight" ? TURNS : 0;
    if (by !== 0) {
      if (down) this.set(this.power + by);
      return true;
    }
    if (code === "KeyX" || code === "KeyS") {
      if (down) this.hit();
      return true;
    }
    return false;
  }

  /** A finger on the machine turns the knob: left weak, right strong. */
  touch(what: "down" | "move" | "up", x: number): void {
    if (what === "up") return;
    const { shot } = this.board;
    const { x: left } = this.house.view.onScreen(shot.x - PACHINKO.wide * 0.8, 1, 0);
    const { x: right } = this.house.view.onScreen(shot.x + PACHINKO.wide * 0.8, 1, 0);
    this.set((x - left) / Math.max(0.01, right - left), what === "move");
  }

  private get board() {
    return this.house.view.pachinko;
  }

  private set(power: number, quietly = false): void {
    this.power = Math.min(1, Math.max(0, power));
    this.gauge.style.width = `${Math.round(this.power * 100)}%`;
    if (!quietly) this.house.sound?.play("denClick");
    this.house.view.power = this.power;
  }

  private drag(on: HTMLElement, share: (x: number) => number): void {
    on.addEventListener("pointerdown", (e) => {
      on.setPointerCapture(e.pointerId);
      this.set(share(e.clientX));
    });
    on.addEventListener("pointermove", (e) => {
      if (on.hasPointerCapture(e.pointerId)) this.set(share(e.clientX), true);
    });
  }

  private hit(): void {
    if (!this.game?.slap()) return;
    this.board.slapped();
    this.house.sound?.play("denSlap");
    this.tell();
  }

  private hear(game: Pachinko): void {
    const { sound, view } = this.house;
    for (const news of game.news.splice(0)) {
      this.board.hear(news);
      if (news.kind === "ping") sound?.play("denPing", { gain: 0.25 + news.hard * 0.75 });
      else if (news.kind === "shot") sound?.play("denShot");
      else if (news.kind === "catch") sound?.play(news.pocket.kind === "gate" ? "denGate" : "denCatch");
      else if (news.kind === "stop") sound?.play(news.tease ? "denTease" : "denClick");
      else if (news.kind === "jackpot") {
        sound?.play("denGreat");
        this.house.say(news.crown ? "王冠！鬼王把門拆了！" : "鬼門開了！珠子往裡送！");
        view.deals("Victory");
      }
    }
  }

  /** The figures, whenever one of them has changed. */
  private tell(): void {
    const { game } = this;
    const left = game?.left ?? PACHINKO.balls;
    const won = game?.won ?? 0;
    const slaps = game?.slaps ?? PACHINKO.slaps;
    const words = [left, won, slaps, this.house.stake].join();
    if (this.said !== this.mid) {
      this.said = this.mid;
      if (game) this.house.changed();
    }
    if (words === this.told) return;
    this.told = words;
    this.left.replaceChildren(artImage(BALL_ICON, "den-ball"));
    el(this.left, "span", "", String(left));
    this.won.replaceChildren(artImage(BALL_ICON, "den-ball gold"));
    el(this.won, "span", "", `+${won}`);
    chip(this.won, MENU_ICONS.medal, `${this.worth(won)}`, "這些珠子值多少戰功");
    this.slaps.textContent = "●".repeat(slaps) + "○".repeat(PACHINKO.slaps - slaps);
    this.slap.disabled = !game || slaps === 0;
  }

  /** What so many balls are worth. */
  private worth(balls: number): number {
    return Math.floor((balls * this.house.stake) / PACHINKO.balls);
  }

  private finish(leaves = false): void {
    const { game } = this;
    if (!game) return;
    this.game = null;
    this.shoots = false;
    const balls = game.won + (leaves ? game.left : 0);
    this.house.done({
      worth: this.worth(balls),
      luck: { gates: game.jackpots },
      title: game.jackpots > 0 ? `${balls} 顆珠・開門 ${game.jackpots} 次` : `${balls} 顆珠`,
      faces: [artImage(BALL_ICON, "den-die")],
    });
  }
}
