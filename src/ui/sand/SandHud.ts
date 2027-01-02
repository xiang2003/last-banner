import { ARMY, SOLDIERS, synergyDef, type SoldierDef, type SoldierId } from "../../content/army";
import { ENEMIES, type EnemyId } from "../../content/enemies";
import { MENU_ICONS } from "../../content/menuIcons";
import { SAND, TACTICS } from "../../content/sand";
import { COIN_ICON, DRUM_ICON, LINEUP_ICON, TACTIC_ICONS } from "../../content/sandIcons";
import type { SoundSink } from "../../feel/Feel";
import { BENCH, HERO, SQUARES, type Piece } from "../../game/sand/Board";
import type { Session } from "../../game/Session";
import type { Sight } from "../../render/FollowCamera";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, pips, portrait } from "../art";
import { button, el } from "../dom";
import { synergyIcon } from "../SynergyPanel";
import { PieceCard, type Looked } from "./PieceCard";

/** So far a finger goes before it drags what it holds (px), and so long it rests on somebody to hear of them (ms). */
const DRAGS = 9;
const RESTS = 380;
/** Whoever sits here for the first time is told what to do, before so many formations. */
const TAUGHT = 3;
/** What lies under a pointer. */
type Under = { at: number } | { stall: number } | "market" | null;

const stars = (n: number) => "★".repeat(n);

/**
 * 沙盤推演 on the screen. While one plans: the squares over the sand, those who wait and the market beneath
 * them, and whoever is looked at; while they fight only what comes, and the stratagems. It asks the table what
 * can be done and tells it what is done.
 */
export class SandHud {
  /** What the camera has in the picture. */
  sight: (() => Sight) | null = null;
  /** Whether it is the player's first table. */
  novice: (() => boolean) | null = null;
  paused = false;
  private readonly root: HTMLDivElement;
  private readonly head: HTMLDivElement;
  private readonly grid: HTMLDivElement;
  private readonly squares: HTMLButtonElement[] = [];
  private readonly tray: HTMLDivElement;
  private readonly bench: HTMLDivElement;
  private readonly seats: HTMLButtonElement[] = [];
  private readonly market: HTMLDivElement;
  private readonly tent: HTMLDivElement;
  private readonly purse: HTMLDivElement;
  private readonly again: HTMLButtonElement;
  private readonly grow: HTMLButtonElement;
  private readonly line: HTMLButtonElement;
  private readonly go: HTMLButtonElement;
  private readonly taken: HTMLDivElement;
  private readonly lesson: HTMLDivElement;
  private readonly card: PieceCard;
  private readonly ghost: HTMLDivElement;
  /** Who is looked at, and goes where one presses next: a piece's uid, or HERO. */
  private held: number | null = null;
  /** What a pointer holds, and whether it has been moved off its place. */
  private grab: {
    id: number;
    what: { uid: number } | { stall: number };
    x: number;
    y: number;
    out: boolean;
  } | null = null;
  /** Who a mouse points at, or a finger rests on. */
  private peek: Looked | null = null;
  private rest = 0;
  /** A finger has rested on somebody: when it is lifted, nobody is bought. */
  private rested = false;
  /** The first lesson: whether anybody has been moved yet. */
  private moved = false;
  /** What is drawn: the table's turn, and the one who is held. */
  private drawn = "";
  private placed = "";

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
    private readonly portraits: PortraitSource,
    private readonly sound?: SoundSink,
  ) {
    const root = (this.root = el(parent, "div", "sand"));
    this.head = el(root, "div", "sand-head");
    this.taken = el(root, "div", "sand-taken");
    this.grid = el(root, "div", "sand-grid");
    for (let at = 0; at < SQUARES; at++) this.squares.push(this.place(this.grid, "sand-square", at));
    this.lesson = el(root, "div", "sand-lesson");
    this.tray = el(root, "div", "sand-tray");
    const left = el(this.tray, "div", "sand-side");
    this.tent = el(left, "div", "sand-tent");
    this.grow = this.act(left, "sand-grow", () => this.session.sand.act("grow"));
    const middle = el(this.tray, "div", "sand-middle");
    this.bench = el(middle, "div", "sand-bench");
    for (let k = 0; k < SAND.bench; k++) this.seats.push(this.place(this.bench, "sand-seat", BENCH + k));
    this.market = el(middle, "div", "sand-market");
    const right = el(this.tray, "div", "sand-side");
    this.purse = el(right, "div", "sand-purse");
    this.again = this.act(right, "sand-again", () => this.session.sand.act("again"));
    const last = el(this.tray, "div", "sand-side last");
    this.line = this.act(last, "sand-line", () => this.session.sand.act("arrange"));
    this.line.append(artImage(LINEUP_ICON, "chip-icon"));
    el(this.line, "span", "", "擺陣");
    this.line.title = "照這一陣來的方向，自動排好（R）";
    this.go = this.act(last, "sand-go", () => this.begin());
    this.go.append(artImage(DRUM_ICON, "sand-go-icon"));
    el(this.go, "span", "", "開戰");
    this.go.title = "擂鼓開戰（空白鍵）";
    this.card = new PieceCard(root, session, portraits, () => this.sell());
    this.ghost = el(root, "div", "sand-ghost");
    root.addEventListener("pointermove", (e) => this.drag(e));
    root.addEventListener("pointerup", (e) => this.release(e));
    root.addEventListener("pointercancel", () => this.letGo());
    window.addEventListener("pointerdown", () => this.forget(), { capture: true });
    window.addEventListener("keydown", (e) => {
      if (!e.repeat && this.plans) this.type(e);
    });
  }

  /** One plans, and nothing lies over the table. */
  private get plans(): boolean {
    const { session } = this;
    return session.sand.on && session.state === "levelup" && session.draft === "plan" && !this.paused;
  }

  private act(parent: HTMLElement, className: string, does: () => unknown): HTMLButtonElement {
    return button(parent, className, "", () => {
      if (this.plans && does() === false) this.sound?.play("uiMove");
    });
  }

  private begin(): boolean {
    this.held = null;
    return this.session.sand.act("begin");
  }

  private sell(): void {
    const { held } = this;
    if (held !== null && this.plans && this.session.sand.act("sell", held)) this.held = null;
  }

  /** A square of the table, or a seat beside it. */
  private place(parent: HTMLElement, className: string, at: number): HTMLButtonElement {
    const b = button(parent, className, "", () => this.press(at));
    b.dataset.at = String(at);
    b.addEventListener("pointerdown", (e) => {
      const uid = this.who(at);
      if (uid !== null) this.take(e, { uid });
    });
    b.addEventListener("pointerenter", (e) => {
      const uid = this.who(at);
      if (e.pointerType === "mouse" && uid !== null) this.look({ uid });
    });
    b.addEventListener("pointerleave", (e) => this.leave(e));
    return b;
  }

  /** Show who `who` is (null: whoever is held, if anybody is). */
  private look(who: Looked | null): void {
    if (!this.plans || this.grab?.out) return;
    this.peek = who;
    this.card.show(who ?? (this.held === null ? null : { uid: this.held }));
  }

  /** (A finger that is lifted leaves the card there, to be read.) */
  private leave(e: PointerEvent): void {
    if (e.pointerType === "mouse") this.look(null);
  }

  /** A new touch: what the last one was about is over. */
  private forget(): void {
    clearTimeout(this.rest);
    this.rested = false;
    if (this.peek) this.look(null);
  }

  /** Who stands at place `at`. */
  private who(at: number): number | null {
    const { board } = this.session.sand;
    return board.at(at)?.uid ?? (board.heroAt === at ? HERO : null);
  }

  /** A press on a place: whoever is held goes there; else whoever stands there is looked at. */
  private press(at: number): void {
    if (!this.plans || this.grab?.out) return;
    const uid = this.who(at);
    const { held } = this;
    if (held === null) this.held = uid;
    else if (uid === held) this.held = null;
    else if (this.session.sand.act("move", held, at)) {
      this.held = null;
      this.moved = true;
    } else this.held = uid;
  }

  private take(e: PointerEvent, what: { uid: number } | { stall: number }): void {
    if (!this.plans || e.button !== 0) return;
    this.grab = { id: e.pointerId, what, x: e.clientX, y: e.clientY, out: false };
    if (e.pointerType === "mouse" || !("stall" in what)) return;
    const type = this.session.sand.board.shop[what.stall];
    this.rest = window.setTimeout(() => {
      if (!this.grab || this.grab.out || !type) return;
      this.rested = true;
      this.look({ type });
    }, RESTS);
  }

  private drag(e: PointerEvent): void {
    const { grab, ghost, root } = this;
    if (!grab || grab.id !== e.pointerId) return;
    if (!this.plans) return this.letGo();
    if (!grab.out) {
      if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < DRAGS) return;
      grab.out = true;
      clearTimeout(this.rest);
      this.peek = null;
      this.card.show(null);
      ghost.replaceChildren();
      this.likeness(ghost, grab.what);
      root.classList.add("drags");
      root.classList.toggle("buys", "stall" in grab.what);
      try {
        root.setPointerCapture(e.pointerId);
      } catch {
        // The browser no longer knows this pointer.
      }
    }
    ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    const under = this.under(e);
    for (const b of [...this.squares, ...this.seats])
      b.classList.toggle(
        "aim",
        under !== null && typeof under === "object" && "at" in under && b.dataset.at === String(under.at),
      );
    this.tray.classList.toggle(
      "aim",
      under === "market" || (under !== null && typeof under === "object" && "stall" in under),
    );
  }

  /** The likeness of what is dragged. */
  private likeness(parent: HTMLElement, what: { uid: number } | { stall: number }): void {
    const { session, portraits } = this;
    const { board } = session.sand;
    if ("stall" in what) {
      const id = board.shop[what.stall];
      if (id) portrait(parent, portraits, { kind: "soldier", id });
    } else if (what.uid === HERO) portrait(parent, portraits, { kind: "hero", id: session.heroId });
    else {
      const p = board.get(what.uid);
      if (p) portrait(parent, portraits, { kind: "soldier", id: p.type, star: p.star });
    }
  }

  private under(e: PointerEvent): Under {
    const hit = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>("[data-at],[data-stall],.sand-tray");
    if (!hit || !this.root.contains(hit)) return null;
    if (hit.dataset.at) return { at: Number(hit.dataset.at) };
    return hit.dataset.stall ? { stall: Number(hit.dataset.stall) } : "market";
  }

  private release(e: PointerEvent): void {
    const { grab, session } = this;
    if (!grab || grab.id !== e.pointerId) return;
    clearTimeout(this.rest);
    const under = grab.out ? this.under(e) : null;
    if (!grab.out) {
      this.grab = null;
      return;
    }
    this.letGo();
    if (!this.plans || under === null) return;
    const { sand } = session;
    const { board } = sand;
    if ("stall" in grab.what) {
      // (Dropped where somebody can stand: bought and set down there.)
      if (typeof under !== "object" || !("at" in under)) return;
      const merges = board.merges;
      if (!sand.act("buy", grab.what.stall)) {
        this.sound?.play("uiMove");
        return;
      }
      if (board.merges === merges) sand.act("move", board.pieces.at(-1)!.uid, under.at);
      this.moved = true;
    } else if (typeof under === "object" && "at" in under) {
      if (sand.act("move", grab.what.uid, under.at)) this.held = null;
      this.moved = true;
    } else if (grab.what.uid !== HERO && sand.act("sell", grab.what.uid)) this.held = null;
  }

  private letGo(): void {
    // (The click that follows a drag means nothing.)
    const { grab, root } = this;
    if (grab?.out) setTimeout(() => (this.grab = null), 0);
    else this.grab = null;
    root.classList.remove("drags", "buys");
    this.tray.classList.remove("aim");
    for (const b of [...this.squares, ...this.seats]) b.classList.remove("aim");
  }

  private type(e: KeyboardEvent): void {
    const { sand } = this.session;
    const digit = /^Digit([1-6])$/.exec(e.code);
    if (digit) this.buy(Number(digit[1]) - 1);
    else if (e.code === "KeyD") sand.act("again");
    else if (e.code === "KeyF") sand.act("grow");
    else if (e.code === "KeyE") this.sell();
    else if (e.code === "KeyR") sand.act("arrange");
    else if (e.code === "Space") this.begin();
    else if (e.code === "KeyQ") this.held = null;
  }

  private buy(k: number): void {
    if (k >= this.session.sand.board.shop.length) return;
    if (!this.session.sand.act("buy", k)) this.sound?.play("uiMove");
  }

  update(): void {
    const { session, root } = this;
    const { sand } = session;
    root.style.display = sand.on ? "" : "none";
    if (!sand.on) {
      this.drawn = "";
      this.held = null;
      this.moved = false;
      return;
    }
    const plans = session.state === "levelup" && session.draft === "plan";
    root.classList.toggle("plans", plans);
    if (!plans) {
      this.held = null;
      if (this.grab) this.letGo();
    }
    const now = `${sand.turns}:${this.held}:${plans}:${sand.wave}:${sand.board.gold}:${session.heroId}`;
    if (now !== this.drawn) {
      this.drawn = now;
      this.draw(plans);
    }
    if (plans) this.lay();
  }

  /** The squares lie over those of the sand, wherever the camera is. */
  private lay(): void {
    const sight = this.sight?.();
    if (!sight) return;
    const across = innerHeight / sight.metres;
    const { cols, rows, cell } = SAND;
    const wide = cols * cell * across;
    const high = rows * cell * across * sight.flat;
    const x = innerWidth / 2 - sight.x * across - wide / 2;
    const y = innerHeight / 2 - sight.z * across * sight.flat - high / 2;
    const placed = [x, y, wide, high].map((v) => v.toFixed(1)).join();
    if (placed === this.placed) return;
    this.placed = placed;
    const { style } = this.grid;
    style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    style.width = `${wide.toFixed(1)}px`;
    style.height = `${high.toFixed(1)}px`;
  }

  private draw(plans: boolean): void {
    this.drawHead();
    this.drawTaken();
    if (!plans) {
      this.card.show(null);
      return;
    }
    const { sand } = this.session;
    const { board } = sand;
    if (this.held !== null && this.held !== HERO && !board.get(this.held)) this.held = null;
    this.squares.forEach((b, at) => this.drawSquare(b, at));
    this.seats.forEach((b, k) => this.drawSeat(b, board.at(BENCH + k)));
    this.drawMarket();
    this.drawTent();
    this.teach();
    // (Whoever stands under the pointer now is looked at once it moves.)
    this.peek = null;
    this.card.show(this.held === null ? null : { uid: this.held });
  }

  /** The first table: a word on what to do next. */
  private teach(): void {
    const { lesson } = this;
    const { board, wave, retried } = this.session.sand;
    const learns = wave < TAUGHT && retried === 0 && this.novice?.() === true;
    lesson.style.display = learns ? "" : "none";
    if (!learns) return;
    const room = board.fielded.length < board.places && board.gold >= SAND.price;
    lesson.textContent =
      wave > 1
        ? "三名一樣的兵會合成一名 ★2；同族同職業湊齊，就有羈絆"
        : room
          ? "點一下市集裡的兵就買下來；滑過去或長按，看他會什麼"
          : this.moved
            ? "都站好了，就擂鼓開戰"
            : "拖著兵換位置：擋在他們來的路上，弓手站後面";
  }

  /** What comes: its name, how far one has come, and who is in it. */
  private drawHead(): void {
    const { head, session, portraits } = this;
    const { sand } = session;
    const { array, wave, grade, retried } = sand;
    head.replaceChildren();
    const told = el(head, "div", "sand-told");
    const row = el(told, "div", "sand-title");
    el(row, "b", "", array.name);
    row.title = array.hint;
    const left = el(row, "span", "sand-tries");
    left.title = `還能重擺 ${grade.retries - retried} 次`;
    for (let k = 0; k < grade.retries; k++)
      left.append(artImage(MENU_ICONS.flag, k < grade.retries - retried ? "sand-try" : "sand-try gone"));
    pips(told, wave, SAND.waves, "pips sand-waves").title = `第 ${wave} 陣，共 ${SAND.waves} 陣`;
    el(told, "div", "sand-hint", array.hint);
    const foes = el(head, "div", "sand-foes");
    const many = new Map<EnemyId, number>();
    for (const { part, spots } of sand.bands) {
      const id = sand.foe(part);
      many.set(id, (many.get(id) ?? 0) + spots.length);
    }
    for (const [id, n] of many) {
      const def = ENEMIES[id] as { name: string; elite?: boolean; boss?: boolean };
      const foe = el(foes, "span", def.boss || def.elite ? "sand-foe strong" : "sand-foe");
      portrait(foe, portraits, { kind: "enemy", id });
      el(foe, "span", "sand-foe-n", String(n));
      foe.title = `${def.name} ×${n}`;
    }
  }

  private drawTaken(): void {
    const { taken, session } = this;
    taken.replaceChildren();
    for (const id of session.sand.tactics) {
      const one = el(taken, "span", "sand-tactic");
      one.append(artImage(TACTIC_ICONS[id], "sand-tactic-icon", TACTICS[id].name));
      one.title = `${TACTICS[id].name}：${TACTICS[id].text}`;
    }
  }

  private drawSquare(b: HTMLButtonElement, at: number): void {
    const { board } = this.session.sand;
    const piece = board.at(at);
    const hero = board.heroAt === at;
    b.replaceChildren();
    b.className = "sand-square";
    if (hero) b.classList.add("hero");
    if (piece) {
      b.classList.add("own", `star${piece.star}`);
      el(b, "span", "sand-stars", stars(piece.star));
    }
    if (this.held !== null) {
      const uid = piece?.uid ?? (hero ? HERO : null);
      b.classList.add(uid === this.held ? "held" : "free");
    }
    b.setAttribute("aria-label", piece ? SOLDIERS[piece.type].name : hero ? "英雄" : `第 ${at + 1} 格`);
  }

  private drawSeat(b: HTMLButtonElement, piece: Piece | undefined): void {
    b.replaceChildren();
    b.className = "sand-seat";
    if (piece) {
      b.classList.add("own", `star${piece.star}`);
      b.dataset.faction = SOLDIERS[piece.type].faction;
      portrait(b, this.portraits, { kind: "soldier", id: piece.type, star: piece.star });
      el(b, "span", "sand-stars", stars(piece.star));
    } else delete b.dataset.faction;
    if (this.held !== null) b.classList.add(piece?.uid === this.held ? "held" : "free");
    b.setAttribute("aria-label", piece ? SOLDIERS[piece.type].name : "候補席");
  }

  private drawMarket(): void {
    const { market, session, portraits } = this;
    const { board } = session.sand;
    market.replaceChildren();
    board.shop.forEach((id, k) => {
      const b = button(market, "sand-stall", "", () => {
        if (this.plans && !this.grab?.out && !this.rested) this.buy(k);
      });
      b.dataset.stall = String(k);
      if (!id) {
        b.classList.add("empty");
        b.disabled = true;
        return;
      }
      const def: SoldierDef = SOLDIERS[id];
      const makes = board.preview(k);
      b.dataset.faction = def.faction;
      b.classList.toggle("poor", board.gold < SAND.price);
      b.classList.toggle("full", makes === 0);
      b.classList.toggle("makes", makes > 1);
      b.addEventListener("pointerdown", (e) => this.take(e, { stall: k }));
      b.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "mouse") this.look({ type: id });
      });
      b.addEventListener("pointerleave", (e) => this.leave(e));
      portrait(b, portraits, { kind: "soldier", id });
      const own = this.own(id);
      if (makes > 1) el(b, "span", "sand-stall-makes", stars(makes));
      else if (own > 0) pips(b, own, ARMY.mergeCount, "pips round sand-stall-own");
      const bonds = el(b, "span", "sand-stall-bonds");
      bonds.append(synergyIcon(def.faction, "sand-bond"), synergyIcon(def.class, "sand-bond"));
      el(b, "span", "sand-stall-name", def.name);
      b.title = `${def.name}（${synergyDef(def.faction).name}・${synergyDef(def.class).name}）`;
    });
  }

  /** How many ★1 of `id` there are. */
  private own(id: SoldierId): number {
    return this.session.sand.board.pieces.filter((p) => p.type === id && p.star === 1).length;
  }

  private drawTent(): void {
    const { tent, purse, again, grow, session } = this;
    const { board } = session.sand;
    const on = board.fielded.length;
    tent.replaceChildren(artImage(MENU_ICONS.tent, "sand-tent-icon"));
    el(tent, "span", on < board.places ? "sand-places room" : "sand-places", `${on}/${board.places}`);
    tent.title = `營帳 ${board.level} 級：沙盤上能站 ${board.places} 名兵`;
    const price = (b: HTMLElement, art: Parameters<typeof artImage>[0], word: string, cost: number) => {
      b.replaceChildren(artImage(art, "chip-icon"));
      el(b, "span", "sand-word", word);
      const tag = el(b, "span", "sand-price");
      if (cost > 0) tag.append(artImage(COIN_ICON, "sand-coin"), String(cost));
      else tag.textContent = "免費";
      b.classList.toggle("poor", board.gold < cost);
    };
    const { growth } = board;
    grow.style.visibility = growth === null ? "hidden" : "";
    if (growth !== null) price(grow, MENU_ICONS.tent, "擴帳", growth);
    grow.title = "多站一名兵，英雄的武器也會跟著變強（F）";
    price(again, MENU_ICONS.dice, "換兵", board.look);
    again.title = "市集換一批兵（D）";
    purse.replaceChildren(artImage(COIN_ICON, "sand-purse-icon"));
    el(purse, "b", "", String(board.gold));
    purse.title = "軍餉：破陣才有，留著也不會生利息";
  }
}
