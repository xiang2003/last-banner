import { CLAW, DOLL_IDS, dollDef, TIERS, type DollId, type Tier } from "../../content/claw";
import { TABLE_ICONS } from "../../content/denIcons";
import { Claw, stockOf, type ClawNews } from "../../game/den/claw";
import { dayKey } from "../../content/daily";
import { CASE } from "../../render/den/ClawMachine";
import { artImage, portrait } from "../art";
import { button, el } from "../dom";
import { dollsMet, hash } from "./dolls";
import type { House, Play } from "./play";

const STEER: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
};
const PAYS = Math.max(...Object.values(TIERS).map(({ pays }) => pays));
/** The dolls on the shelf: rows of one tier each. */
const ROWS: readonly Tier[] = [3, 2, 1, 0];

/** 夾娃娃機: run the claw over somebody, let it down, and hope that it holds. */
export class ClawPlay implements Play {
  readonly id = "claw";
  readonly root: HTMLElement;
  readonly pays = PAYS;
  readonly verb = "投幣";
  readonly ready = true;
  private readonly card: HTMLElement;
  private readonly gauge: HTMLElement;
  private readonly shelf: HTMLButtonElement;
  /** The case of the stake that is chosen: each has its own, or one would play for little until somebody lies well. */
  private game: Claw | null = null;
  private readonly cases = new Map<number, Claw>();
  private stake = 0;
  /** The day they were filled on. */
  private filled = "";
  private readonly down = new Set<string>();
  /** Where a finger wants the claw to be (in the case). */
  private goal: { x: number; z: number } | null = null;
  private seen: DollId | null | undefined;
  private hums = 0;

  constructor(
    parent: HTMLElement,
    private readonly house: House,
  ) {
    this.root = el(parent, "div", "den-play den-claw");
    this.card = el(this.root, "div", "den-doll");
    const time = el(this.root, "div", "den-gauge den-time");
    this.gauge = el(time, "span", "");
    this.shelf = button(this.root, "menu-button small den-shelf-open", "", () => this.show());
  }

  get busy(): boolean {
    return this.game?.busy ?? false;
  }

  get mid(): string | null {
    return this.game?.phase === "aim" ? "下爪" : null;
  }

  get steers(): boolean {
    return this.game?.phase === "aim";
  }

  enter(): void {
    this.peek();
    this.tell();
    this.count();
  }

  peek(): void {
    const { house, cases } = this;
    const { codex, den } = house.progress.data;
    const today = dayKey(new Date());
    if (this.filled !== today) {
      cases.clear();
      this.filled = today;
    }
    let game = cases.get(house.stake);
    if (!game) {
      // (The same dolls in the same heap until somebody has played: looking again changes nothing.)
      const heap = hash(`${today} ${house.stake} ${den.played.claw ?? 0}`);
      game = new Claw(heap, stockOf(hash(today), dollsMet(codex)));
      cases.set(house.stake, game);
    }
    this.stake = house.stake;
    this.game = house.view.claw.game = game;
    this.seen = undefined;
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
    this.game?.drop();
  }

  update(dt: number): void {
    const { house } = this;
    if (!this.busy && this.stake !== house.stake) this.peek();
    const { game } = this;
    if (!game) return;
    const machine = house.view.claw;
    const [x, z] = this.wants(game);
    game.steer(x, z);
    game.update(dt);
    const aims = game.phase === "aim";
    machine.aiming = aims;
    machine.lean(aims ? x : 0, aims ? z : 0);
    if (aims) {
      this.hums -= dt * Math.hypot(x, z);
      if (this.hums < 0) {
        this.hums = 0.12;
        house.sound?.play("clawRun");
      }
    }
    this.gauge.style.width = `${aims ? (100 * game.left) / CLAW.aims : 0}%`;
    this.tell();
    for (const news of game.news.splice(0)) this.hear(news, game);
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
    if (what === "up" || this.game?.phase !== "aim") return;
    // (The finger is on what lies in the case, not on the claw above it.)
    const at = this.house.view.onLevel(x, y, CASE.foot + 0.45);
    this.goal = { x: at.x - CASE.x, z: at.z - CASE.z };
  }

  /** Which way to run: as the keys say, or to where the finger is. */
  private wants(game: Claw): [number, number] {
    const stick = this.house.stick();
    if (stick && Math.hypot(stick.x, stick.z) > 0) this.goal = null;
    if (this.goal) {
      const [dx, dz] = [this.goal.x - game.x, this.goal.z - game.z];
      if (Math.hypot(dx, dz) < 0.02) return [0, 0];
      return [Math.max(-1, Math.min(1, dx * 5)), Math.max(-1, Math.min(1, dz * 5))];
    }
    let { x, z } = this.house.stick() ?? { x: 0, z: 0 };
    for (const code of this.down) {
      x += STEER[code][0];
      z += STEER[code][1];
    }
    return [x, z];
  }

  private hear(news: ClawNews, game: Claw): void {
    const { sound, view } = this.house;
    view.claw.hear(news);
    if (news.kind === "down") {
      sound?.play("clawDown");
      this.house.changed();
    } else if (news.kind === "shut") sound?.play("clawShut");
    else if (news.kind === "jerk") {
      if (game.grips.length > 0) sound?.play("clawJerk");
    } else if (news.kind === "drop") sound?.play("clawSlip");
    else if (news.kind === "won") sound?.play("clawWon");
    else if (news.kind === "rain") sound?.play("clawRain");
    else if (news.kind === "over") this.end(game);
  }

  /** The claw is back: what it brought. */
  private end(game: Claw, quietly = false): void {
    const { house } = this;
    const { won } = game;
    if (quietly) game.news.length = 0;
    let worth = 0;
    let fresh = 0;
    for (const { id } of won) {
      worth += Math.round(house.stake * TIERS[dollDef(id).tier].pays);
      fresh += house.progress.keepDoll(id);
    }
    const faces = won.map(({ id }) => {
      const box = document.createElement("span");
      box.className = "den-won-doll";
      portrait(box, house.portraits, dollDef(id).who);
      return box;
    });
    const names = won.map(({ id }) => dollDef(id).name).join("、");
    house.done({
      worth,
      luck: { pairs: won.length > 1 ? 1 : 0 },
      title: won.length === 0 ? "空爪" : fresh > 0 ? `新娃娃！${names}` : names,
      faces,
      extra: fresh,
    });
    this.count();
    this.seen = undefined;
  }

  /** Whoever is under the claw: who that is, and what they pay. */
  private tell(): void {
    const { game, card, house } = this;
    const { x, z } = game?.hub ?? { x: 0, z: 0 };
    const aims = game?.phase === "aim";
    const found = aims ? game.under(x, z) : null;
    house.view.claw.over = found;
    // (Once it is down it is about whoever it holds, or was meant for.)
    const id = (aims || !this.busy ? found : (game?.grips[0]?.doll ?? null))?.id ?? null;
    if (!aims && this.busy && !id && this.seen) return;
    if (id === this.seen) return;
    this.seen = id;
    card.replaceChildren();
    if (!id) {
      el(card, "span", "den-doll-hint", this.busy ? "移到想要的娃娃正上方" : this.stock());
      return;
    }
    const { name, who, tier } = dollDef(id);
    card.dataset.tier = String(tier);
    portrait(card, house.portraits, who);
    const text = el(card, "span", "den-doll-name", name);
    if (!house.progress.data.den.dolls.includes(id)) el(text, "span", "den-doll-new", "新");
    el(card, "span", "den-doll-tier", TIERS[tier].name);
    el(card, "span", "den-bet-pays", `×${TIERS[tier].pays}`);
  }

  private stock(): string {
    return `布偶 ×${TIERS[0].pays}　大布偶 ×${TIERS[1].pays}　英雄 ×${TIERS[2].pays}　金偶 ×${TIERS[3].pays}`;
  }

  private count(): void {
    const { dolls } = this.house.progress.data.den;
    this.shelf.replaceChildren(artImage(TABLE_ICONS.claw, "chip-icon", "娃娃架"));
    el(this.shelf, "span", "", `娃娃架 ${dolls.length}／${DOLL_IDS.length}`);
  }

  /** The shelf: everybody there is a doll of, whoever is not there yet as a shadow. */
  private show(): void {
    if (this.busy) return;
    const { progress, portraits } = this.house;
    const { dolls } = progress.data.den;
    const inside = new Set(this.game?.dolls.map(({ id }) => id));
    this.house.sheet((card) => {
      card.classList.add("den-shelf");
      el(card, "div", "den-shelf-title", `娃娃架　${dolls.length}／${DOLL_IDS.length}`);
      for (const tier of ROWS) {
        const row = el(card, "div", "den-shelf-row");
        row.dataset.tier = String(tier);
        for (const id of DOLL_IDS) {
          const def = dollDef(id);
          if (def.tier !== tier) continue;
          const has = dolls.includes(id);
          const box = el(row, "span", has ? "den-shelf-doll" : "den-shelf-doll unseen");
          if (inside.has(id)) box.classList.add("inside");
          portrait(box, portraits, def.who);
          box.title = has ? def.name : inside.has(id) ? `${def.name}（在櫃子裡）` : "還沒夾到";
        }
      }
      el(card, "div", "den-note", "發亮的現在就在櫃子裡。櫃子每天換一批，只放你見過的人。");
    });
  }
}
