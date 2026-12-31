import { inWords } from "../content/chronicle";
import { ENEMIES } from "../content/enemies";
import { sceneDef } from "../content/fates";
import { MARCH, STOPS } from "../content/march";
import { stopArt } from "../content/marchIcons";
import { STAGES } from "../content/stages";
import { reachable, type Stop } from "../game/march/Route";
import { wordsFor } from "../game/march/words";
import type { Session } from "../game/Session";
import {
  drawRoad,
  LAND_TONES,
  onSheet,
  paintMap,
  roadBetween,
  START,
  type Dash,
  type Sheet,
} from "../render/mapPaint";
import type { PortraitSource } from "../render/Portraits";
import { artImage, portrait } from "./art";
import { el } from "./dom";

/** CSS pixels a dot of the map is wide. */
const DOT = 2;
/** The hero walks a road in so many milliseconds. */
const WALK = 800;
/** The roads that can be taken now, and the one that is looked at: dashes that go the way one would. */
const AHEAD: Dash = { on: 3, off: 3, thick: 2, colour: "rgb(150, 62, 34)" };
const LIT: Dash = { on: 5, off: 2, thick: 3, colour: "rgb(206, 48, 28)" };
/** The way behind the hero while they walk. */
const TRACK: Dash = { on: 5, off: 2, thick: 2, colour: "rgb(176, 50, 34)" };
/** Dots a second the dashes run. */
const RUNS = 9;

const tone = (stop: Stop) => `rgb(${LAND_TONES[stop.stage].join(" ")})`;

/** What the draft of a march asks: a word, and a line after it. */
export function marchTitle({ draft, march }: Session): string | null {
  if (draft === "rest") return "紮營！今晚做什麼？選一樣，天一亮就上路";
  if (draft === "chance") {
    const { scene, done } = march.fates.now!;
    const { name, text } = sceneDef(scene);
    return `${name}！${done ? done.end.words : text}`;
  }
  if (draft !== "road") return null;
  if (!march.at) return `遠征！挑一條路，一站一站打到${ENEMIES[march.end.finalBoss].name}面前`;
  const left = MARCH.stops - march.path.length;
  if (left === 0) return `決戰在前！${march.end.name}，${ENEMIES[march.end.finalBoss].name}`;
  return `第${inWords(march.path.length + 1)}站！往哪裡走？再${inWords(left)}站就是決戰`;
}

/**
 * 遠征's map, unrolled between two battlefields: the lands painted on old paper, every stop with the mark of
 * what waits there, the way walked in red and the hero where they are. The stops that can be picked are the
 * draft's cards below as well; whichever of the two is pointed at, the other lights up. Any other stop tells
 * what it is when it is looked at. GameUi owns it.
 */
export class MarchMap {
  readonly root: HTMLDivElement;
  private readonly paper: HTMLDivElement;
  private readonly roads: HTMLCanvasElement;
  private readonly tip: HTMLDivElement;
  private readonly hero: HTMLDivElement;
  private land: HTMLCanvasElement | null = null;
  private buttons: HTMLButtonElement[] = [];
  private sheet: Sheet = { width: 0, height: 0, upright: false };
  /** The stop that is looked at, of those that can be picked (-1: none). */
  private lit = -1;
  private walk: { index: number; from: number; done: () => void } | null = null;
  /** The stop a gamepad has marked. */
  private marked: Element | null = null;

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
    private readonly portraits: PortraitSource,
    /** `light`: the road to that offer is looked at (-1: none); `pick`: it is taken. */
    private readonly host: { light: (index: number) => void; pick: (index: number) => void },
  ) {
    this.root = el(parent, "div", "ui-march");
    this.paper = el(this.root, "div", "march-paper");
    this.roads = el(this.paper, "canvas", "march-roads");
    this.hero = el(this.paper, "div", "march-hero");
    this.tip = el(this.paper, "div", "march-tip");
    this.root.style.display = "none";
  }

  /** The stops that can be picked, in the order of the cards. */
  private get ahead(): readonly Stop[] {
    return this.session.march.ahead;
  }

  /** The hero is on the way. */
  get walks(): boolean {
    return this.walk !== null;
  }

  /** Unroll it, as it is now. */
  show(): void {
    this.root.style.display = "";
    this.walk = null;
    this.lit = -1;
    this.lay();
  }

  hide(): void {
    this.root.style.display = "none";
    this.walk = null;
  }

  /** The road to the `index`th card is looked at (-1: none is). */
  light(index: number): void {
    if (this.walk) return;
    this.lit = index;
    this.buttons.forEach((b, id) => b.classList.toggle("lit", id === this.ahead[index]?.id));
    this.hush();
  }

  /**
   * The hero sets out for the `index`th card, and `done` once they are there; asked again on the way, they
   * are there at once. Whoever wants nothing to move is there from the start.
   */
  go(index: number, done: () => void): void {
    if (this.walk) {
      this.arrive();
      return;
    }
    this.light(index);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done();
      return;
    }
    this.walk = { index, from: performance.now(), done };
    this.root.classList.add("walking");
  }

  /** Every frame while it is unrolled. */
  update(): void {
    if (this.root.style.display === "none") return;
    const { clientWidth, clientHeight } = this.paper;
    // (The phone was turned, or the window pulled.)
    if (
      Math.round(clientWidth / DOT) !== this.sheet.width ||
      Math.round(clientHeight / DOT) !== this.sheet.height
    )
      this.lay();
    // (A gamepad points at nothing, it marks.)
    const marked = this.paper.querySelector(".march-stop.pad-at");
    if (marked !== this.marked) {
      this.marked = marked;
      marked?.dispatchEvent(new MouseEvent("mouseenter"));
    }
    const now = performance.now();
    const share = this.walk ? Math.min(1, (now - this.walk.from) / WALK) : 0;
    this.drawRoads(now, share);
    if (share >= 1) this.arrive();
  }

  private arrive(): void {
    const { walk } = this;
    this.walk = null;
    this.root.classList.remove("walking");
    walk?.done();
  }

  /** Paint it anew in the size it has, and put everything in its place. */
  private lay(): void {
    const { march, heroId } = this.session;
    const { route, path } = march;
    const { clientWidth, clientHeight } = this.paper;
    if (!route || clientWidth === 0 || clientHeight === 0) return;
    this.sheet = {
      width: Math.round(clientWidth / DOT),
      height: Math.round(clientHeight / DOT),
      upright: clientHeight > clientWidth * 0.8,
    };
    this.land?.remove();
    const { canvas, labels } = paintMap(route, this.sheet, path);
    this.land = canvas;
    this.land.className = "march-land";
    this.paper.prepend(this.land);
    this.roads.width = this.sheet.width;
    this.roads.height = this.sheet.height;

    for (const old of this.paper.querySelectorAll(".march-name, .march-stop")) old.remove();
    for (const { stage, x, y } of labels) {
      const name = el(this.paper, "span", "march-name", STAGES[stage].name);
      name.style.setProperty("--land", `rgb(${LAND_TONES[stage].join(" ")})`);
      this.place(name, [x, y]);
    }
    const open = reachable(route, march.at);
    this.buttons = route.stops.map((stop) => this.stop(stop, open.has(stop.id), path));
    this.hero.replaceChildren();
    portrait(this.hero, this.portraits, { kind: "hero", id: heroId }, "march-face");
    this.stand(onSheet(this.sheet, march.at ?? START));
    this.hush();
  }

  private place(e: HTMLElement, [x, y]: readonly [number, number]): void {
    e.style.left = `${(x / this.sheet.width) * 100}%`;
    e.style.top = `${(y / this.sheet.height) * 100}%`;
  }

  private stand(at: readonly [number, number]): void {
    this.place(this.hero, at);
  }

  private stop(stop: Stop, open: boolean, path: readonly Stop[]): HTMLButtonElement {
    const k = this.ahead.indexOf(stop);
    const state =
      stop === path.at(-1) ? "here" : path.includes(stop) ? "past" : k >= 0 ? "next" : open ? "far" : "lost";
    const b = el(this.paper, "button", `march-stop ${state} is-${stop.kind}`);
    b.tabIndex = -1;
    b.style.setProperty("--land", tone(stop));
    this.place(b, onSheet(this.sheet, stop));
    const { who } = wordsFor(stop);
    b.setAttribute("aria-label", `${stop.name}：${STOPS[stop.kind].name}　${who}`);
    if (stop.kind === "boss")
      portrait(b, this.portraits, { kind: "enemy", id: STAGES[stop.stage].finalBoss }, "march-boss");
    else {
      const art = stopArt(stop);
      b.append(artImage(art, "march-icon"));
      b.style.setProperty("--dots", String(art.rows[0].length));
    }
    if (k >= 0) {
      el(b, "span", "march-key key", String(k + 1));
      b.addEventListener("mouseenter", () => this.look(k));
      b.addEventListener("focus", () => this.look(k));
      // The first touch says which card it is, the next one sets out.
      b.addEventListener("click", () => (this.lit === k ? this.host.pick(k) : this.look(k)));
    } else {
      for (const type of ["mouseenter", "focus", "click"] as const)
        b.addEventListener(type, () => this.tell(stop, b));
      b.addEventListener("mouseleave", () => this.hush());
      b.addEventListener("blur", () => this.hush());
    }
    return b;
  }

  private look(index: number): void {
    if (this.walk) return;
    this.light(index);
    this.host.light(index);
  }

  /** Say what `stop` is, beside it. */
  private tell(stop: Stop, at: HTMLElement): void {
    if (this.walk) return;
    const { tip, paper } = this;
    const { who, text } = wordsFor(stop);
    const kind = STOPS[stop.kind].name;
    tip.replaceChildren();
    el(tip, "b", "", stop.name);
    el(tip, "span", "march-tip-kind", who === kind ? kind : `${kind}・${who}`);
    el(tip, "span", "", text);
    tip.classList.add("on");
    const left = Math.min(
      paper.clientWidth - tip.offsetWidth - 6,
      Math.max(6, at.offsetLeft + (at.offsetWidth - tip.offsetWidth) / 2),
    );
    const over = at.offsetTop - tip.offsetHeight - 8;
    tip.style.left = `${left}px`;
    tip.style.top = `${over < 6 ? at.offsetTop + at.offsetHeight + 8 : over}px`;
  }

  private hush(): void {
    this.tip.classList.remove("on");
  }

  /** The roads that can be taken; the hero goes along theirs, `share` of it done. */
  private drawRoads(now: number, share: number): void {
    const ctx = this.roads.getContext("2d")!;
    ctx.clearRect(0, 0, this.roads.width, this.roads.height);
    const from = this.session.march.at ?? START;
    const shift = (now / 1000) * RUNS;
    const { walk, ahead, lit, sheet } = this;
    if (walk) {
      const road = roadBetween(sheet, from, ahead[walk.index]);
      const done = share * share * (3 - 2 * share);
      drawRoad(ctx, road, TRACK, [0, done]);
      this.stand(road(done));
      return;
    }
    ahead.forEach((stop, k) => {
      if (k !== lit) drawRoad(ctx, roadBetween(sheet, from, stop), AHEAD, [0, 1], shift);
    });
    if (ahead[lit]) drawRoad(ctx, roadBetween(sheet, from, ahead[lit]), LIT, [0, 1], shift * 1.8);
  }
}
