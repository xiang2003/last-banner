import * as THREE from "three";
import { GameAssets } from "../assets/GameAssets";
import { createSoldierKit } from "../assets/soldierKit";
import { CONFIG } from "../config";
import type { UnitSource } from "../assets/unitLoader";
import type { PixelArt } from "../content/icons";
import type { FactionId } from "../content/army";
import type { EnemyId } from "../content/enemies";
import type { GeneralId } from "../content/generals";
import type { HeroId } from "../content/heroes";
import type { MountId } from "../content/mounts";
import { DEFAULT_STAGE, STAGES } from "../content/stages";
import { TALES_ICON } from "../content/taleIcons";
import { drawPixelArt } from "../render/markers";
import type { VatData } from "../render/vat";
import type { WorldLight } from "../render/OmenView";
import { createGround } from "../world/Ground";
import { loadSceneryModels } from "../world/Scenery";
import { peopleOf } from "../render/FateView";
import { Arena, FIELD, giantBy, type ArenaKit } from "./Arena";
import type { FoeLook } from "./FoeShow";
import { LETTERS_NAME, taleLetters } from "./letters";
import { PLOY_CAST } from "./PloyShow";
import { sections, type Show } from "./shows";
import { throneCast } from "./ThroneShow";

/**
 * The gallery of the skills' looks (fx-preview.html): a page of small battlefields, each fought by
 * the game's own code. Only the ones on screen run. All are drawn by one WebGL context, one after
 * another, and copied onto their cards. For looking and reviewing; the game does not load it.
 */

/** About how many game pixels a card is wide; opened up, it shows more of the field. */
const CARD_WIDTH = 256;
const OPEN_WIDTH = 400;
/** Battlefields kept (paused) after they scroll away, so that coming back is instant. */
const KEPT = 10;
/** With more than this many on screen, each is drawn every other frame. */
const EVERY_FRAME = 4;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
};

function iconOf(art: PixelArt): HTMLCanvasElement {
  const icon = drawPixelArt(art);
  icon.className = "icon";
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

/** One show on the page: its picture, its caption, and its battlefield while there is one. */
class Card {
  readonly element = el("article", "card");
  readonly screen = el("button", "screen");
  arena: Arena | null = null;
  onScreen = false;
  /** Seconds that passed since it was last drawn. */
  owed = 0;
  private readonly canvas = el("canvas");
  private readonly out = this.canvas.getContext("2d")!;

  constructor(readonly show: Show) {
    const { screen, element } = this;
    screen.type = "button";
    screen.setAttribute("aria-label", `${show.name}：看更大的範圍`);
    screen.setAttribute("aria-expanded", "false");
    screen.append(this.canvas);
    const caption = el("div", "caption");
    const words = el("div");
    words.append(el("h3", "", show.name), el("p", "", show.text));
    if (show.icon) caption.append(iconOf(show.icon));
    caption.append(words);
    element.append(screen, caption);
  }

  get open(): boolean {
    return this.element.classList.contains("open");
  }

  toggle(): void {
    const open = this.element.classList.toggle("open");
    this.screen.setAttribute("aria-expanded", String(open));
    this.fit();
  }

  /** Size the picture to its card in whole device pixels per game pixel. */
  fit(): void {
    const dpr = window.devicePixelRatio || 1;
    const { clientWidth, clientHeight } = this.screen;
    if (clientWidth === 0) return;
    const wide = clientWidth * dpr;
    const across = (this.open ? OPEN_WIDTH : CARD_WIDTH) * (this.show.wide ?? 1);
    const scale = Math.max(1, Math.round(wide / across));
    const w = Math.ceil(wide / scale);
    const h = Math.ceil((clientHeight * dpr) / scale);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.canvas.style.width = `${(w * scale) / dpr}px`;
      this.canvas.style.height = `${(h * scale) / dpr}px`;
    }
    this.arena?.resize(w, h);
  }

  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    const { width, height } = this.canvas;
    const screen = renderer.domElement;
    if (screen.width < width || screen.height < height)
      renderer.setSize(Math.max(screen.width, width), Math.max(screen.height, height), false);
    this.arena?.draw(renderer, scene, this.out);
  }
}

/** Light and ground, the same for every battlefield: the graveyard's. */
function stage(): { scene: THREE.Scene; world: WorldLight } {
  const { look } = STAGES[DEFAULT_STAGE];
  const scene = new THREE.Scene();
  const sky = (scene.background = new THREE.Color(look.sky));
  const ambient = new THREE.HemisphereLight(look.ambient[0], look.ambient[1], 1.4);
  const sun = new THREE.DirectionalLight(look.sun, 2.2);
  sun.position.set(-4, 10, 6);
  const field = createGround(look).object;
  field.name = FIELD;
  scene.add(ambient, sun, field);
  return { scene, world: { sky, ambient, sun } };
}

/** Lay out the index and the cards; returns the cards in page order. */
function build(): Card[] {
  const index = document.getElementById("index")!;
  const gallery = document.getElementById("gallery")!;
  const links = new Map<Element, HTMLAnchorElement>();
  const cards = sections().flatMap(({ id, name, icon, shows }) => {
    const section = el("section");
    section.id = id;
    const heading = el("h2", "", name);
    const grid = el("div", "grid");
    const own = shows.map((show) => new Card(show));
    grid.append(...own.map((c) => c.element));
    section.append(heading, grid);
    gallery.append(section);

    const link = el("a");
    link.href = `#${id}`;
    if (icon) link.append(iconOf(icon));
    link.append(el("span", "", name));
    index.append(link);
    links.set(section, link);
    return own;
  });

  // 英雄外傳: nothing to look at here, but every one of them can be played.
  const tales = el("section");
  tales.id = "tales";
  const letters = el("div", "letters");
  for (const { name, text, goal, icon, href } of taleLetters(new URL("./", location.href).href)) {
    const letter = el("a", "letter");
    letter.href = href;
    const words = el("div");
    words.append(el("h3", "", name), el("p", "", text), el("p", "goal", goal));
    letter.append(iconOf(icon), words);
    letters.append(letter);
  }
  tales.append(el("h2", "", LETTERS_NAME), letters);
  gallery.append(tales);
  const way = el("a");
  way.href = "#tales";
  way.append(iconOf(TALES_ICON), el("span", "", LETTERS_NAME));
  index.append(way);
  links.set(tales, way);

  // Mark where on the page we are.
  const seen = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const link = links.get(target)!;
        if (isIntersecting) {
          for (const other of links.values()) other.removeAttribute("aria-current");
          link.setAttribute("aria-current", "true");
          // In the narrow layout the index is a strip: keep the current one in it.
          const strip = index.scrollWidth > index.clientWidth;
          if (strip) index.scrollTo({ left: link.offsetLeft - index.clientWidth / 3, behavior: "smooth" });
        }
      }
    },
    { rootMargin: "-30% 0px -65% 0px" },
  );
  for (const section of links.keys()) seen.observe(section);
  // An address with a section in it: the browser looked for that before there was any.
  document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  return cards;
}

async function main(): Promise<void> {
  const cards = build();
  const status = document.getElementById("status")!;

  let enemy: VatData | null = null;
  const foes = new Map<EnemyId, FoeLook>();
  const assets = new GameAssets(CONFIG.vatFps, (id, source, vat) => {
    if (id === "skeleton") enemy = vat;
    else foes.set(id, { source, vat });
  });
  await assets.prepare({ hero: "commander", enemies: ["skeleton"], soldiers: [] });
  if (!enemy) throw new Error("the gallery's enemy has no crowd animation");
  const giants = new Map<MountId | GeneralId | FactionId, UnitSource>();
  const heroes = new Map<HeroId, UnitSource>();
  const { scene, world } = stage();
  const kit: ArenaKit = {
    hero: assets.hero("commander"),
    heroes,
    enemy,
    soldiers: createSoldierKit((id) => assets.soldier(id)),
    giants,
    foes,
    world,
    plain: STAGES[DEFAULT_STAGE].look,
    scenery: null,
    unitOf: (who) => assets.unitOf(who),
  };
  status.remove();

  const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: true });
  renderer.setPixelRatio(1);
  renderer.setSize(CARD_WIDTH, CARD_WIDTH, false);
  renderer.setScissorTest(true);

  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let speed = 1;

  /** Cards with a battlefield, the longest unseen first. */
  const standing: Card[] = [];
  /** Cards on screen that still wait for theirs. */
  const waiting = new Set<Card>();

  const arrive = async (card: Card) => {
    if (card.arena) {
      standing.push(...standing.splice(standing.indexOf(card), 1));
      return;
    }
    const {
      soldiers,
      mount,
      general,
      colossus,
      foe,
      scene: act,
      hero,
      sky,
      ploy,
      throne,
      meeting,
    } = card.show;
    if (sky) kit.scenery ??= await loadSceneryModels(CONFIG.sceneryUrl).catch(() => null);
    const sent = throne ? throneCast(throne) : [];
    const asked = new Set([...(foe ? [foe] : []), ...(act?.band ?? []), ...(ploy ? PLOY_CAST : []), ...sent]);
    const enemies = [...asked].filter((id) => id !== "skeleton" && !foes.has(id));
    if (enemies.length > 0) await assets.prepare({ hero: "commander", enemies, soldiers: [] });
    if (ploy === "fort") kit.lutist ??= await assets.unitOf({ kind: "soldier", id: "priest" });
    if (soldiers) await assets.loadSoldiers(soldiers);
    if (meeting) await Promise.all(peopleOf(meeting, giantBy(meeting)).map((who) => assets.unitOf(who)));
    if (hero) heroes.set(hero, await assets.unitOf({ kind: "hero", id: hero }));
    if (mount) giants.set(mount, await assets.unitOf({ kind: "mount", id: mount }));
    if (general) giants.set(general, await assets.unitOf({ kind: "general", id: general }));
    if (colossus) giants.set(colossus, await assets.unitOf({ kind: "colossus", id: colossus }));
    waiting.add(card);
  };

  /** Raise the battlefield of one waiting card (one a frame keeps scrolling smooth). */
  const raise = () => {
    for (const card of waiting) {
      waiting.delete(card);
      if (!card.onScreen || card.arena) continue;
      card.arena = new Arena(kit, card.show);
      card.arena.warmUp();
      card.arena.group.visible = false;
      scene.add(card.arena.group);
      standing.push(card);
      card.fit();
      card.draw(renderer, scene);
      break;
    }
    while (standing.length > KEPT) {
      const k = standing.findIndex((c) => !c.onScreen);
      if (k < 0) break;
      const [old] = standing.splice(k, 1);
      old.arena?.dispose();
      old.arena = null;
    }
  };

  const byScreen = new Map<Element, Card>(cards.map((c) => [c.screen, c]));
  const watcher = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const card = byScreen.get(target)!;
        card.onScreen = isIntersecting;
        if (isIntersecting) void arrive(card);
      }
    },
    { rootMargin: "80px 0px" },
  );
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const card = byScreen.get(target)!;
      card.fit();
      if (card.onScreen) card.draw(renderer, scene);
    }
  });
  for (const card of cards) {
    watcher.observe(card.screen);
    sizes.observe(card.screen);
    card.screen.addEventListener("click", () => {
      card.toggle();
      card.element.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }

  const pauseButton = document.getElementById("pause")!;
  const setPaused = (on: boolean) => {
    paused = on;
    pauseButton.textContent = on ? "播放" : "暫停";
    pauseButton.setAttribute("aria-pressed", String(on));
  };
  setPaused(paused);
  pauseButton.addEventListener("click", () => setPaused(!paused));
  const speeds = [...document.querySelectorAll<HTMLButtonElement>("[data-speed]")];
  for (const button of speeds)
    button.addEventListener("click", () => {
      speed = Number(button.dataset.speed);
      for (const b of speeds) b.setAttribute("aria-pressed", String(b === button));
    });

  let turn = 0;
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    raise();
    if (paused) return;
    const live = standing.filter((c) => c.onScreen);
    const share = live.length > EVERY_FRAME ? 2 : 1;
    turn++;
    live.forEach((card, k) => {
      card.owed += dt * speed;
      if ((k + turn) % share) return;
      card.arena!.update(Math.min(0.05, card.owed));
      card.owed = 0;
      card.draw(renderer, scene);
    });
  };
  requestAnimationFrame(frame);
}

void main();
