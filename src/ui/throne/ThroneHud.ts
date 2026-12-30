import { THRONE_COACH, THRONE_COACH_PAD, THRONE_LINES } from "../../content/throneLines";
import type { SoundSink } from "../../feel/Feel";
import type { MoveVector } from "../../game/Input";
import type { Session } from "../../game/Session";
import { Aim, type Held } from "../../game/throne/Aim";
import type { Moment } from "../../game/throne/Throne";
import type { Sight } from "../../render/FollowCamera";
import type { PortraitSource } from "../../render/Portraits";
import { portrait } from "../art";
import { el } from "../dom";
import { iconImage, offerIcon } from "../LoadoutBar";
import { Court } from "./Court";
import { PreyBar } from "./PreyBar";

/** How long a word of the hero's hangs over his head, and the least time between two of them (s). */
const WORD = 2.6;
const HUSH = 4.5;
/** These he says whenever they come up. */
const LOUD: ReadonlySet<Moment> = new Set([
  "start",
  "low",
  "master",
  "masterFell",
  "dawnNear",
  "dawn",
  "fell",
]);
/** What he has learnt is seen over his head for so long (s). */
const LEARNT = 1.8;
/** His head is so high above the ground, as it is seen (m). */
const HEAD = 1.35;
/** A finger covers what it points at: once it has gone a little way the aim runs ahead of it (px). */
const AHEAD = 44;
/** With a pad: where the aim begins, seen from the hero (m), and how fast the stick moves it (m/s). */
const PAD_FROM = { x: 0, z: -5.5 };
const PAD_SPEED = 13;
/** A tip of the first night stays so long once it has been followed (s). */
const TIP = 7;

/**
 * 換你當魔王 on the screen: the prey on top, the hand at the bottom, and between them whatever points at the
 * field (mouse, finger, keys, pad). It asks the throne what can be done and tells it what is done.
 */
export class ThroneHud {
  readonly aim: Aim;
  /** What the camera has in the picture. */
  sight: (() => Sight) | null = null;
  /** Whether this is somebody's first night. */
  novice: (() => boolean) | null = null;
  /** The pad's stick, while one is in use. */
  pad: Readonly<MoveVector> | null = null;
  private readonly root: HTMLDivElement;
  private readonly prey: PreyBar;
  private readonly court: Court;
  private readonly bubble: HTMLDivElement;
  private readonly words: HTMLSpanElement;
  private readonly learnt: HTMLDivElement;
  private readonly coach: HTMLDivElement;
  private wordAt = -1;
  private saidAt = -99;
  private readonly turns = new Map<Moment, number>();
  private learntAt = -1;
  /** The pointer that holds the card, where it began, and whether it has left the hand since. */
  private grab: { id: number; what: Held; was: boolean; out: boolean; x: number; y: number } | null = null;
  /** The mouse, wherever it is over the field. */
  private mouse: { x: number; y: number } | null = null;
  /** Where a pad points, seen from the hero. */
  private readonly from = { ...PAD_FROM };
  private tip = 0;
  private tipFor = 0;
  private night = -1;

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
    private readonly portraits: PortraitSource,
    private readonly sound?: SoundSink,
  ) {
    this.aim = new Aim(session.throne);
    this.root = el(parent, "div", "throne");
    this.bubble = el(this.root, "div", "throne-bubble");
    this.words = el(this.bubble, "span", "");
    this.learnt = el(this.root, "div", "throne-learnt");
    this.prey = new PreyBar(this.root, session, portraits);
    this.coach = el(this.root, "div", "throne-coach");
    this.court = new Court(this.root, session.throne, this.aim, portraits, sound);
    this.court.onGrab = (what, e) => this.take(what, e);
    this.root.addEventListener("pointermove", (e) => this.drag(e));
    this.root.addEventListener("pointerup", (e) => this.release(e));
    this.root.addEventListener("pointercancel", () => (this.grab = null));
    window.addEventListener("keydown", (e) => {
      if (!e.repeat && this.awake) this.type(e.code);
    });
  }

  /** The night is on, and nothing lies over the field. */
  private get awake(): boolean {
    const { session, root } = this;
    return session.throne.on && session.state === "playing" && root.offsetParent !== null && !this.paused;
  }

  /** The pause menu is open. */
  paused = false;

  /** Whether a press on the field is this one's, and not the master's stick. */
  claims(): boolean {
    const { throne } = this.session;
    return throne.on && (this.aim.held !== null || throne.master === null);
  }

  /** The stick of a pad moves the aim, not the master. */
  get steers(): boolean {
    return this.pad !== null && this.aim.held !== null;
  }

  /** The field: one points at it with a card in the hand, and lets go there. */
  listen(surface: HTMLElement): void {
    surface.addEventListener("pointerdown", (e) => {
      if (!this.awake || this.aim.held === null || e.button !== 0) return;
      this.grab = { id: e.pointerId, what: this.aim.held, was: true, out: true, x: e.clientX, y: e.clientY };
      this.point(e);
    });
    surface.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") this.mouse = { x: e.clientX, y: e.clientY };
      this.drag(e);
    });
    surface.addEventListener("pointerleave", () => (this.mouse = null));
    surface.addEventListener("pointerup", (e) => this.release(e));
    surface.addEventListener("contextmenu", (e) => {
      if (!this.session.throne.on) return;
      e.preventDefault();
      this.aim.drop();
    });
  }

  private take(what: Held, e: PointerEvent): void {
    if (!this.awake) return;
    const { aim } = this;
    const was = aim.held === what;
    if (!was) aim.press(what);
    if (aim.held !== what) return;
    if (!was) this.sound?.play("uiMove");
    this.grab = { id: e.pointerId, what, was, out: false, x: e.clientX, y: e.clientY };
    this.mouse = null;
    // (A mouse would otherwise tell the field of what follows.)
    try {
      this.root.setPointerCapture(e.pointerId);
    } catch {
      // The browser no longer knows this pointer.
    }
  }

  private drag(e: PointerEvent): void {
    const { grab, aim } = this;
    if (!grab || grab.id !== e.pointerId || aim.held === null) return;
    if (!grab.out && this.court.covers(e.clientX, e.clientY)) {
      aim.on = false;
      return;
    }
    grab.out = true;
    this.point(e);
  }

  private release(e: PointerEvent): void {
    const { grab, aim } = this;
    if (!grab || grab.id !== e.pointerId) return;
    this.grab = null;
    if (!this.awake || aim.held !== grab.what) return;
    if (grab.out) {
      // (Brought back to the hand: thought better of it.)
      if (this.court.covers(e.clientX, e.clientY)) aim.on = false;
      else {
        this.point(e, grab);
        this.play();
      }
    } else if (grab.was) {
      if (!aim.press(grab.what)) this.sound?.play("uiMove");
    }
  }

  private play(): void {
    if (this.aim.play() && this.tip === 0) this.next();
  }

  /** The place on the ground under a point of the screen. */
  private point(e: { clientX: number; clientY: number; pointerType?: string }, grab = this.grab): void {
    const sight = this.sight?.();
    if (!sight) return;
    const gone = grab ? Math.hypot(e.clientX - grab.x, e.clientY - grab.y) : 0;
    const ahead = e.pointerType === "mouse" ? 0 : Math.min(AHEAD, gone);
    const across = innerHeight / sight.metres;
    this.aim.point(
      sight.x + (e.clientX - innerWidth / 2) / across,
      sight.z + (e.clientY - ahead - innerHeight / 2) / (across * sight.flat),
    );
  }

  private type(code: string): void {
    const { aim, session } = this;
    const digit = /^Digit([1-6])$/.exec(code);
    if (digit || code === "Space") {
      const n = digit ? Number(digit[1]) : 6;
      this.press(n === 6 ? "master" : n - 1);
    } else if (code === "BracketLeft" || code === "BracketRight") {
      const way = code === "BracketLeft" ? -1 : 1;
      const all: Held[] = session.throne.hand.slots.flatMap((id, k) => (id ? [k] : []));
      if (all.length === 0) return;
      const at = aim.held === null ? (way > 0 ? -1 : 0) : all.indexOf(aim.held);
      const next = all[(at + way + all.length) % all.length];
      if (next !== aim.held) this.press(next);
    } else if (code === "Enter") {
      if (aim.held !== null) this.play();
    } else if (code === "KeyQ") aim.drop();
  }

  private press(what: Held): void {
    const { aim } = this;
    const { held } = aim;
    if (aim.press(what)) {
      if (this.tip === 0) this.next();
    } else if (aim.held !== held) {
      this.sound?.play("uiMove");
      Object.assign(this.from, PAD_FROM);
    }
  }

  update(dt: number): void {
    const { session, aim } = this;
    const { throne } = session;
    this.root.style.display = throne.on ? "" : "none";
    if (!throne.on) return;
    if (this.night !== throne.nights) this.begin();
    aim.update();
    this.follow(dt);
    this.prey.update();
    this.court.update(session.time);
    this.root.classList.toggle("over", session.state !== "playing");
    this.speak();
    this.teach(dt);
  }

  /** Another night. */
  private begin(): void {
    this.night = this.session.throne.nights;
    this.aim.drop();
    this.grab = null;
    this.wordAt = this.learntAt = -1;
    this.saidAt = -99;
    this.tip = this.novice?.() ? 0 : THRONE_COACH.length;
    this.tipFor = 0;
  }

  /** What holds still on the screen moves over the ground: the camera goes with the hero. */
  private follow(dt: number): void {
    const { aim, mouse, pad, from, grab } = this;
    if (aim.held === null) return;
    if (pad) {
      const { x, z } = this.session.hero.position;
      from.x += pad.x * PAD_SPEED * dt;
      from.z += pad.z * PAD_SPEED * dt;
      const spot = this.session.throne.spot(x + from.x, z + from.z);
      from.x = spot.x - x;
      from.z = spot.z - z;
      aim.point(spot.x, spot.z);
    } else if (mouse && !grab) this.point({ clientX: mouse.x, clientY: mouse.y, pointerType: "mouse" });
  }

  /** His words, and what he has just learnt, over his head. */
  private speak(): void {
    const { session, bubble, learnt } = this;
    const { throne, time, heroId, hero } = session;
    const { word } = throne;
    if (word && word.at !== this.wordAt) {
      this.wordAt = word.at;
      if (LOUD.has(word.moment) || time - this.saidAt > HUSH) {
        this.saidAt = time;
        const lines = THRONE_LINES[heroId][word.moment];
        const turn = this.turns.get(word.moment) ?? 0;
        this.turns.set(word.moment, turn + 1);
        this.words.textContent = lines[turn % lines.length];
        pop(bubble);
      }
    }
    const [last] = throne.learnt;
    if (last && last.at !== this.learntAt) {
      this.learntAt = last.at;
      learnt.replaceChildren();
      const icon = offerIcon(last.offer);
      if (icon) learnt.append(iconImage(icon.icon, "throne-learnt-icon", ""));
      else if (last.offer.kind === "recruit")
        portrait(learnt, this.portraits, { kind: "soldier", id: last.offer.id });
      pop(learnt);
    }
    const talks = time - this.saidAt < WORD && time >= this.saidAt;
    const shows = last !== undefined && time - last.at < LEARNT && learnt.firstChild !== null;
    bubble.classList.toggle("shown", talks);
    learnt.classList.toggle("shown", shows && !talks);
    const sight = this.sight?.();
    if (!sight || !(talks || shows)) return;
    const across = innerHeight / sight.metres;
    const x = innerWidth / 2 + (hero.position.x - sight.x) * across;
    const y = innerHeight / 2 + (hero.position.z - sight.z) * across * sight.flat - HEAD * across;
    bubble.style.transform = learnt.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  /** On to the next tip. */
  private next(): void {
    this.tip++;
    this.tipFor = 0;
  }

  /** The first night: one tip after the other, the first until a card has been played. */
  private teach(dt: number): void {
    const { tip, coach } = this;
    const done = tip >= THRONE_COACH.length || this.session.state !== "playing";
    coach.classList.toggle("shown", !done);
    if (done) return;
    const line = tip === 0 && this.pad ? THRONE_COACH_PAD : THRONE_COACH[tip];
    if (coach.textContent !== line) {
      coach.textContent = line;
      pop(coach);
    }
    this.tipFor += this.paused ? 0 : dt;
    if (tip > 0 && this.tipFor > TIP) this.next();
  }
}

/** Play the little jump something comes up with. */
function pop(e: HTMLElement): void {
  e.classList.remove("pop");
  void e.offsetWidth;
  e.classList.add("pop");
}
