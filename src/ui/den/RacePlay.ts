import { BONE_ICON, FORM_ICONS } from "../../content/denIcons";
import { ENEMIES } from "../../content/enemies";
import { HABITS, RACE } from "../../content/racers";
import { Bookmaker, lineUp, Race, type Entry, type RaceNews } from "../../game/den/race";
import { LANE_COLORS } from "../../render/den/RaceTrack";
import { artImage, portrait } from "../art";
import { button, el } from "../dom";
import type { House, Play } from "./play";

/** So much of every frame goes into the races the house watches before it names its odds (ms). */
const WATCHES = 5;
/** How long one looks at the finish before the next five come (s). */
const LINGERS = 4.2;
/** A close finish goes by slowly: from so many metres before the line on, if so near one another (m). */
const CLOSE = { from: 3.4, gap: 1.1, pace: 0.42 } as const;
/** Odds from which on a win is one against all expectation. */
const OUTSIDER = 10;

interface Tile {
  root: HTMLButtonElement;
  odds: HTMLElement;
  place: HTMLElement;
}

/** 群魔賽跑: pick one of five, and throw one bone where it does the most good. */
export class RacePlay implements Play {
  readonly id = "race";
  readonly root: HTMLElement;
  readonly verb = "開跑";
  private field: readonly Entry[] = [];
  private book: Bookmaker | null = null;
  private odds: readonly number[] = [];
  private mine = 0;
  private race: Race | null = null;
  /** The race is over, and one still looks at it (s). */
  private lingers = 0;
  private readonly row: HTMLElement;
  private readonly about: HTMLElement;
  private tiles: Tile[] = [];
  private order = "";
  private gallops = 0;

  constructor(
    parent: HTMLElement,
    private readonly house: House,
  ) {
    this.root = el(parent, "div", "den-play den-race");
    this.row = el(this.root, "div", "den-runners");
    this.about = el(this.root, "div", "den-about");
  }

  get ready(): boolean {
    return this.odds.length > 0;
  }

  get busy(): boolean {
    return this.race !== null;
  }

  get pays(): number {
    return this.odds[this.mine] ?? RACE.odds.to;
  }

  get mid(): string | null {
    return this.lingers > 0 ? "下一場" : null;
  }

  push(): void {
    if (this.lingers <= 0) return;
    this.gather();
    this.house.changed();
  }

  enter(): void {
    if (this.field.length === 0) this.gather();
  }

  /** Whoever leaves in the middle of it hears how it went. */
  leave(): void {
    const { race } = this;
    if (!race) return;
    if (this.lingers <= 0) {
      while (!race.over) race.update(1);
      this.settle(race);
    }
    this.gather();
  }

  begin(): void {
    const race = (this.race = new Race(this.field, Math.floor(Math.random() * 2 ** 31)));
    this.lingers = 0;
    this.order = "";
    this.track.begin(race);
    this.house.sound?.play("denHorn");
    this.tell();
  }

  update(dt: number): void {
    const { race, book, house } = this;
    if (book) {
      const until = performance.now() + WATCHES;
      while (!book.done && performance.now() < until) book.work(4);
      if (!book.done) return;
      this.odds = book.odds;
      this.book = null;
      this.tell();
      return house.changed();
    }
    if (!race) return;
    if (this.lingers > 0) {
      this.lingers -= dt;
      race.update(dt);
      race.news.length = 0;
      if (this.lingers <= 0) {
        this.gather();
        house.changed();
      }
      return;
    }
    race.update(Math.min(dt, 0.1) * this.pace(race));
    for (const news of race.news.splice(0)) this.hear(news, race);
    this.gallops -= dt;
    if (this.gallops <= 0 && race.winner === null) {
      this.gallops = 0.24;
      house.sound?.play("denGallop");
    }
    this.rank(race);
    if (race.over) this.settle(race);
  }

  key(code: string, down: boolean): boolean {
    const digit = /^(?:Digit|Numpad)([1-5])$/.exec(code);
    if (digit) {
      if (down) this.mean(Number(digit[1]) - 1);
      return true;
    }
    const by = code === "ArrowLeft" ? -1 : code === "ArrowRight" ? 1 : 0;
    if (by === 0 || this.busy) return false;
    if (down) this.mean((this.mine + by + this.field.length) % this.field.length);
    return true;
  }

  /** A finger on one of the runners. */
  touch(what: "down" | "move" | "up", x: number, y: number): void {
    if (what !== "down") return;
    const { view } = this.house;
    const who = this.track.nearest(x, y, (...at) => view.onScreen(...at));
    if (who !== null) this.mean(who);
  }

  private get track() {
    return this.house.view.race;
  }

  /** Five others come to the start, and the house looks them over. */
  private gather(): void {
    const { codex } = this.house.progress.data;
    this.race = null;
    this.lingers = 0;
    this.field = lineUp(codex.enemies, Math.random);
    this.book = new Bookmaker(this.field, Math.random);
    this.odds = [];
    this.track.lineUp(this.field);
    this.draw();
    this.pick(this.mine);
  }

  /** Before the race one is picked; in it, thrown at. */
  private mean(k: number): void {
    const { race, house } = this;
    if (this.lingers > 0) return;
    if (!race) {
      this.pick(k);
      house.sound?.play("uiMove");
      return house.changed();
    }
    if (!race.bone(k)) return;
    this.track.throwTo(k);
    house.sound?.play("denBone");
    this.tell();
  }

  private pick(k: number): void {
    this.mine = this.track.mine = k;
    this.tell();
  }

  private pace(race: Race): number {
    if (race.winner !== null) return 1;
    const ahead = race.runners.map(({ x }) => x).toSorted((a, b) => b - a);
    return ahead[0] > RACE.length - CLOSE.from && ahead[0] - ahead[1] < CLOSE.gap ? CLOSE.pace : 1;
  }

  private hear(news: RaceNews, race: Race): void {
    const { sound } = this.house;
    this.track.hear(news);
    if (news.kind === "trip") sound?.play("denTrip");
    else if (news.kind === "habit")
      sound?.play(this.field[news.who].racer.habit === "boom" ? "denSlap" : "denHabit");
    else if (news.kind === "home" && news.place === 1) {
      sound?.play("denFinish");
      this.track.crown(race.winner ?? 0);
    }
  }

  private settle(race: Race): void {
    const { house, mine, field, odds } = this;
    const won = race.winner === mine;
    const winner = field[race.winner ?? 0].racer;
    this.lingers = LINGERS;
    this.rank(race);
    this.tell();
    const face = document.createElement("span");
    face.className = "den-face";
    portrait(face, house.portraits, { kind: "enemy", id: winner.id });
    const place = race.runners[mine].place;
    house.done({
      worth: won ? Math.floor(house.stake * odds[mine]) : 0,
      luck: { outsiders: won && odds[mine] >= OUTSIDER ? 1 : 0 },
      title:
        won || place === 0
          ? `${ENEMIES[winner.id].name}第一`
          : `${ENEMIES[winner.id].name}第一・你的第 ${place}`,
      faces: [face],
    });
  }

  /** The five tiles. */
  private draw(): void {
    this.row.replaceChildren();
    this.tiles = this.field.map(({ racer, form }, k) => {
      const root = button(this.row, "den-runner", "", () => this.mean(k));
      root.style.setProperty("--lane", `#${LANE_COLORS[k].toString(16).padStart(6, "0")}`);
      root.title = ENEMIES[racer.id].name;
      portrait(root, this.house.portraits, { kind: "enemy", id: racer.id });
      const line = el(root, "span", "den-runner-odds");
      const day = form > RACE.shows ? "good" : form < -RACE.shows ? "bad" : "plain";
      if (day !== "plain")
        line.append(artImage(FORM_ICONS[day], "den-form", day === "good" ? "今天氣色好" : "今天沒精神"));
      return { root, odds: el(line, "span", ""), place: el(root, "span", "den-place") };
    });
  }

  /** What is to be read now: the odds, whom one has picked, and what the bone is good for. */
  private tell(): void {
    const { tiles, odds, mine, race, about, field } = this;
    tiles.forEach(({ root, odds: figure }, k) => {
      root.classList.toggle("on", k === mine);
      figure.textContent = odds[k] === undefined ? "…" : `×${odds[k]}`;
    });
    about.replaceChildren();
    const entry = field[mine];
    if (!entry) return;
    if (race && this.lingers <= 0) {
      about.append(artImage(BONE_ICON, race.thrown ? "den-bone gone" : "den-bone"));
      el(about, "span", "", race.thrown ? "骨頭丟出去了" : "丟給誰，誰就慢下來！點一下跑者");
      return;
    }
    const { racer } = entry;
    const { name, text } = HABITS[racer.habit];
    el(about, "span", "den-about-name", ENEMIES[racer.id].name);
    el(about, "span", "den-about-habit", name);
    el(about, "span", "den-about-text", text);
  }

  /** Who is where just now. */
  private rank(race: Race): void {
    const { runners } = race;
    const order = runners
      .map((_, k) => k)
      .toSorted((a, b) => (runners[a].place || 9) - (runners[b].place || 9) || runners[b].x - runners[a].x);
    const key = order.join();
    if (key === this.order) return;
    this.order = key;
    order.forEach((k, place) => {
      this.tiles[k].place.textContent = String(place + 1);
      this.tiles[k].root.dataset.place = String(place + 1);
    });
  }
}
