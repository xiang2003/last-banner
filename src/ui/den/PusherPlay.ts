import { dollDef, type DollId } from "../../content/claw";
import { DEN } from "../../content/den";
import { CASH_ICON, TOKEN_ART } from "../../content/denIcons";
import { dayKey } from "../../content/daily";
import { PUSHER, TOKENS, type TokenId } from "../../content/pusher";
import { stockOf } from "../../game/den/claw";
import { Pusher, type PusherNews } from "../../game/den/pusher";
import { STAND } from "../../render/den/PusherTable";
import { artImage, portrait } from "../art";
import { el } from "../dom";
import { dollsMet, hash } from "./dolls";
import type { House, Play } from "./play";

const STEER: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 };
/** What is told of what it pays. */
const TOLD: readonly TokenId[] = ["doll", "wood", "iron", "gold", "crown"];

/** 推金山: pour coins on the shelf, where they do the most, and have the rest shoved over the edge. */
export class PusherPlay implements Play {
  readonly id = "pusher";
  readonly root: HTMLElement;
  readonly pays = TOKENS.crown.pays;
  readonly verb = "倒金幣";
  readonly ready = true;
  private readonly left: HTMLElement;
  private readonly fallen: HTMLElement;
  private readonly worth: HTMLElement;
  /** The table of the stake that is chosen: each has a heap of its own. */
  private game: Pusher | null = null;
  private readonly tables = new Map<number, Pusher>();
  private stake = 0;
  private filled = "";
  private readonly down = new Set<string>();
  /** Where a finger wants the spout to be. */
  private goal: number | null = null;

  constructor(
    parent: HTMLElement,
    private readonly house: House,
  ) {
    this.root = el(parent, "div", "den-play den-pusher");
    const line = el(this.root, "div", "den-heap");
    line.append(artImage(CASH_ICON, "den-heap-icon"));
    this.left = el(line, "span", "den-heap-left");
    this.fallen = el(line, "span", "den-heap-fallen");
    this.worth = el(line, "span", "den-bet-pays");
    const legend = el(this.root, "div", "den-tokens");
    for (const id of TOLD) {
      const chip = el(legend, "span", "den-token");
      chip.append(artImage(TOKEN_ART[id], "den-token-icon", TOKENS[id].name));
      el(chip, "span", "", `×${TOKENS[id].pays}`);
    }
    const bell = el(legend, "span", "den-token");
    bell.append(artImage(TOKEN_ART.bell, "den-token-icon", TOKENS.bell.name));
    el(bell, "span", "", "金雨");
  }

  get busy(): boolean {
    return this.game?.busy ?? false;
  }

  get mid(): string | null {
    if (this.game?.phase !== "pour") return null;
    return this.game.pours ? "先停一下" : "繼續倒";
  }

  get steers(): boolean {
    return this.game?.phase === "pour";
  }

  enter(): void {
    this.peek();
    this.tell();
  }

  peek(): void {
    const { house, tables } = this;
    const today = dayKey(new Date());
    if (this.filled !== today) {
      tables.clear();
      this.filled = today;
    }
    let game = tables.get(house.stake);
    if (!game) {
      const { codex, den } = house.progress.data;
      const heap = hash(`${today} heap ${house.stake} ${den.played.pusher ?? 0}`);
      game = new Pusher(heap, stockOf(hash(today), dollsMet(codex)));
      tables.set(house.stake, game);
    }
    this.stake = house.stake;
    this.game = house.view.pusher.game = game;
    this.tell();
  }

  leave(): void {
    const { game } = this;
    this.down.clear();
    this.goal = null;
    if (!game?.busy) return;
    game.finish();
    this.end(game, true);
  }

  begin(): void {
    this.game?.start();
    this.goal = null;
    this.house.sound?.play("clawCoin");
    this.house.changed();
  }

  push(): void {
    const { game } = this;
    if (game?.phase !== "pour") return;
    game.pours = !game.pours;
    this.house.changed();
  }

  update(dt: number): void {
    const { house } = this;
    if (!this.busy && this.stake !== house.stake) this.peek();
    const { game } = this;
    if (!game?.busy) return;
    const { phase, pours } = game;
    game.steer(this.wants(game));
    game.update(dt);
    if (game.phase !== phase || game.pours !== pours) house.changed();
    this.tell();
    let landed = 0;
    for (const news of game.news.splice(0)) landed += this.hear(news, game) ? 1 : 0;
    if (landed > 0) house.sound?.play("coinLand");
  }

  key(code: string, down: boolean): boolean {
    if (!STEER[code] || !this.busy) {
      this.down.delete(code);
      return false;
    }
    if (down) this.down.add(code);
    else this.down.delete(code);
    this.goal = null;
    return true;
  }

  touch(what: "down" | "move" | "up", x: number, y: number): void {
    if (what === "up" || this.game?.phase !== "pour") return;
    this.goal = this.house.view.onLevel(x, y, STAND.foot).x - STAND.x;
  }

  private wants(game: Pusher): number {
    const stick = this.house.stick()?.x ?? 0;
    if (stick !== 0) this.goal = null;
    if (this.goal !== null) return Math.max(-1, Math.min(1, (this.goal - game.spout) * 6));
    let x = stick;
    for (const code of this.down) x += STEER[code];
    return x;
  }

  /** Whether it was a coin that landed on the others. */
  private hear(news: PusherNews, game: Pusher): boolean {
    const { sound, view } = this.house;
    view.pusher.hear(news);
    if (news.kind === "land") return true;
    if (news.kind === "turn" && news.forward) sound?.play("coinPush");
    else if (news.kind === "rain") sound?.play("coinBell");
    else if (news.kind === "fell" && news.mine)
      sound?.play(news.piece.id === "coin" ? "coinFall" : "coinToken");
    else if (news.kind === "over") this.end(game);
    return false;
  }

  private end(game: Pusher, quietly = false): void {
    const { house } = this;
    const { won } = game;
    if (quietly) game.news.length = 0;
    let fresh = 0;
    const faces: HTMLElement[] = [];
    for (const { id, doll } of won) {
      if (id === "coin") continue;
      if (doll) {
        fresh += house.progress.keepDoll(doll);
        faces.push(this.face(doll));
      } else faces.push(artImage(TOKEN_ART[id], "den-won-token", TOKENS[id].name));
    }
    const coins = won.filter(({ id }) => id === "coin").length;
    house.done({
      worth: Math.min(DEN.most, Math.round(house.stake * game.worth)),
      luck: { rains: won.filter(({ id }) => id === "bell").length },
      title: `推下 ${coins} 枚`,
      faces: faces.slice(0, 5),
      extra: fresh,
    });
    this.tell();
  }

  private face(doll: DollId): HTMLElement {
    const box = document.createElement("span");
    box.className = "den-won-doll";
    portrait(box, this.house.portraits, dollDef(doll).who);
    return box;
  }

  /** How many are still to come, how many have fallen, and what they are worth. */
  private tell(): void {
    const { game, house } = this;
    if (!game) return;
    const each = Math.round((house.stake / PUSHER.worth) * 10) / 10;
    this.left.textContent = game.busy ? `剩 ${game.left} 枚` : `${PUSHER.coins} 枚，一枚 ${each}`;
    const coins = game.won.filter(({ id }) => id === "coin").length;
    this.fallen.textContent = game.busy ? `推下 ${coins} 枚` : "";
    this.worth.textContent = game.busy ? `+${Math.round(house.stake * game.worth).toLocaleString()}` : "";
  }
}
