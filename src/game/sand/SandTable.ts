import { CLASS_IDS, SOLDIERS, type FactionId, type SoldierId } from "../../content/army";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyDef, type EnemyId } from "../../content/enemies";
import type { HeroDef } from "../../content/heroes";
import {
  ARRAYS,
  landOf,
  SAND,
  SAND_GRADES,
  SAND_LANDS,
  TACTIC,
  TACTIC_IDS,
  TACTICS,
  type PartId,
  type SandCard,
  type SandGrade,
  type Seat,
  type TacticId,
} from "../../content/sand";
import type { StageId } from "../../content/stages";
import { HOSTS } from "../../content/throne";
import { deriveSeed, seededRng, shuffled, type Rng } from "../../util/rng";
import type { Army } from "../army/Army";
import type { Soldier } from "../army/Soldier";
import type { Cues } from "../cues";
import type { EnemySwarm, Heading } from "../EnemySwarm";
import type { Hero } from "../Hero";
import type { DraftKind, Loadout, Offer } from "../progression";
import type { Orders } from "../replay/orders";
import { layArray, threats, type Band } from "./arrays";
import { BENCH, Board, HERO, spotOf, stepsBetween, type Piece } from "./Board";

/** What the table needs of the run; the session hands it over. */
export interface SandHost {
  swarm: EnemySwarm;
  hero: Hero;
  army: Army;
  cues?: Cues;
  orders?: Orders;
  time: { readonly value: number };
  loadout: Loadout;
  /** One of `id` is on the field as enemy `i`, and begins to act. */
  enter(id: EnemyId, i: number): void;
  /** The table is open, and no card lies on it. */
  planning(): boolean;
  /** Queue a draft; it opens at the end of the step, or with `openNext`. */
  draft(kind: DraftKind): void;
  /** Open the next draft that waits now. */
  openNext(): void;
  /** Army and weapons are to match what the loadout says. */
  sync(): void;
  /** Every weapon that can change its shape does so next, before whatever else waits. */
  evolve(): void;
  /** How far the hero has come, for whatever goes by their level. */
  rise(level: number): void;
  /** Time goes on: the drum has been struck. */
  play(): void;
  /** What still flies or lies about is gone. */
  sweep(): void;
  announce(text: string): void;
}

/** none: no such run; plan: one buys and sets up; fight; over. */
export type SandPhase = "none" | "plan" | "fight" | "over";

/** What one may do at the table, as it is written down: always in this order. */
export const SAND_ACTS = ["buy", "sell", "move", "again", "grow", "arrange", "begin"] as const;
export type SandAct = (typeof SAND_ACTS)[number];

/** How a run at the table went, for the camp. */
export interface SandRecord {
  grade: number;
  lands: readonly StageId[];
  /** Formations broken. */
  broken: number;
  /** How often one was fought again. */
  retries: number;
  seconds: number;
  /** Who stood on the table at the end, the best first. */
  lineup: readonly { type: SoldierId; star: number }[];
  tactics: readonly TacticId[];
}

/** One who is on the table and has not set out yet. */
interface Waiting {
  readonly uid: number;
  readonly id: EnemyId;
  readonly after: number;
}

/** So long after the last of them has fallen the drum is silent (s). */
const QUIET = 1.1;
/** So long after the hero has been struck down it is all set up again (s). */
const LOST = 1.4;
/** So many weapons one may have. */
const WEAPONS_MOST = 3;
/** For whatever goes by the hero's level: so many for each formation. */
const LEVELS = 1;

/**
 * 沙盤推演: ten formations, one after the other, against whoever was bought and set up. While one plans, time
 * stands still; once the drum is struck nobody can change anything any more. Simulation only; render/SandView
 * draws the table, ui/sand lets one play.
 */
export class SandTable {
  on = false;
  phase: SandPhase = "none";
  card: SandCard = { grade: 0, lands: ["graveyard", "graveyard", "graveyard"] };
  /** The formation being planned for or fought (from 1). */
  wave = 1;
  readonly board = new Board();
  readonly tactics: TacticId[] = [];
  /** How often one may still try a formation again, and has done so. */
  left = 0;
  retried = 0;
  /** The formation as it stands there. */
  bands: readonly Band[] = [];
  /** Whose people come to the market. */
  peoples: readonly FactionId[] = [];
  /** Grows by one whenever something on the table has changed, for whoever shows it. */
  turns = 0;
  /** When the drum was struck (shared clock). */
  startedAt = 0;
  private laid = false;
  /** They are on the table already, and wait for the drum. */
  private set = false;
  private seed = 0;
  private rng: Rng = seededRng(1);
  private waiting: Waiting[] = [];
  /** When the last of them fell, or the hero (0: not yet). */
  private endsAt = 0;
  private lost = false;
  /** Who has got up again in this formation (殘旗不倒). */
  private readonly risen = new Set<number>();
  private salved = false;
  /** Looks at the market that the hero has for nothing before every formation. */
  private looks = 0;

  constructor(private readonly host: SandHost) {}

  get grade(): SandGrade {
    return SAND_GRADES[this.card.grade];
  }

  get array(): (typeof ARRAYS)[number] {
    return ARRAYS[(this.wave - 1) % ARRAYS.length];
  }

  get land(): StageId {
    return landOf(this.card, this.wave);
  }

  /** Formations broken so far. */
  get broken(): number {
    return this.phase === "over" && !this.lost ? SAND.waves : this.wave - 1;
  }

  /** A common enemy's life in this formation. */
  get commonHp(): number {
    return SAND.life[this.wave - 1] * this.grade.hp * SAND_LANDS[this.land].hp;
  }

  /** What a touch is worth on the hero. */
  get hurt(): number {
    return SAND.hurt * this.grade.hurt * SAND_LANDS[this.land].hurt;
  }

  /** What a blow or a shot is worth on the hero. */
  get blows(): number {
    return SAND.blows * (this.wave >= SAND.waves ? SAND_LANDS[this.land].wrath : 1);
  }

  /** The level of the hero's weapons. */
  get arms(): number {
    return SAND.arms[this.board.level - 1];
  }

  /** What the hero's own weapons are worth. */
  get might(): number {
    return this.on ? SAND.might : 1;
  }

  /** Nobody does anything: one plans, or it is decided. */
  get still(): boolean {
    return this.on && (this.phase !== "fight" || this.lost);
  }

  /** The one enemy who is of part `part` in this formation. */
  foe(part: PartId): EnemyId {
    const { master, roles } = HOSTS[this.land];
    return part === "master" ? master : roles[part];
  }

  reset(seed: number, card: SandCard | null, hero: HeroDef, seat: Seat): void {
    const { swarm, army, loadout } = this.host;
    const { emblem, startSoldier, recruitChoices = 0, gambles = false } = hero;
    if (this.on) {
      swarm.heading = undefined;
      swarm.unveiled = false;
    }
    this.on = card !== null;
    this.phase = "none";
    this.wave = 1;
    this.tactics.length = this.waiting.length = 0;
    this.risen.clear();
    this.laid = this.set = this.lost = this.salved = false;
    this.endsAt = this.retried = this.startedAt = 0;
    this.bands = [];
    if (!card) return;
    this.card = card;
    this.seed = seed;
    this.rng = seededRng(seed);
    this.left = this.grade.retries;
    const others = shuffled([...loadout.factions].filter((f) => f !== emblem).toSorted(), this.rng);
    this.peoples = [emblem, ...others.slice(0, SAND.peoples - 1)];
    const pool = (Object.keys(SOLDIERS) as SoldierId[]).filter(
      (id) =>
        this.peoples.includes(SOLDIERS[id].faction) &&
        (!("opensAfter" in SOLDIERS[id]) || loadout.soldiers.has(id)),
    );
    this.looks = gambles ? 1 : 0;
    this.board.reset(seededRng(deriveSeed(seed, "market")), pool, {
      stalls: SAND.shop + recruitChoices,
      first: startSoldier,
      extra: seat.places,
    });
    swarm.heading = this.toward;
    swarm.unveiled = true;
    army.stations = new Map();
    army.mostAtOnce = SAND.most;
    this.turns++;
  }

  /** The next formation is drawn up, and time stands still. (Back from a card in between it still stands there.) */
  plan(): void {
    const { host, board } = this;
    this.phase = "plan";
    this.endsAt = 0;
    this.lost = false;
    if (!this.laid) {
      this.laid = true;
      const rng = seededRng(deriveSeed(this.seed, `formation ${this.wave}`));
      this.bands = layArray(this.array.id, rng);
      board.facing = threats(this.bands);
      board.free = this.looks + (this.tactics.includes("scouts") ? TACTIC.scouts : 0);
    }
    if (!this.set) this.takeTheField();
    host.rise(1 + (this.wave - 1) * LEVELS);
    this.muster();
  }

  /** All of them are put on the table, where they wait for the drum. */
  private takeTheField(): void {
    const { swarm } = this.host;
    this.host.sweep();
    swarm.clear();
    this.set = true;
    this.waiting = [];
    const { x: hx, z: hz } = spotOf(this.board.heroAt);
    for (const { part, spots, after, each, hp } of this.bands) {
      const id = this.foe(part);
      const def: EnemyDef = ENEMIES[id];
      const life = this.commonHp * def.hpMul * hp * (part === "master" ? SAND_LANDS[this.land].master : 1);
      spots.forEach(({ x, z }, k) => {
        const i = swarm.spawnAt(x, z, life, ENEMY_INDEX[id], hx, hz);
        if (i < 0) return;
        swarm.rest(i, Infinity);
        this.waiting.push({ uid: swarm.uid[i], id, after: after + each * k });
      });
    }
    swarm.show();
  }

  /** Who stands where, for the army: what was bought, sold or moved is seen at once. */
  private muster(): void {
    const { host, board } = this;
    const { hero, army, loadout } = host;
    const spot = spotOf(board.heroAt);
    hero.position.set(spot.x, 0, spot.z);
    const on = board.fielded;
    army.stations = new Map(on.map((p) => [p.uid, spotOf(p.at)]));
    loadout.roster.assign(on);
    for (const [id, level] of loadout.weapons) if (level < this.arms) loadout.weapons.set(id, this.arms);
    if (this.tactics.includes("mixed")) army.bonds = new Map(CLASS_IDS.map((id) => [id, TACTIC.mixed]));
    army.harm =
      SAND.harm * this.grade.hurt * SAND_LANDS[this.land].hurt * (1 + (this.wave - 1) * SAND.harder);
    host.sync();
    for (const s of army.list) this.drill(s, on);
    army.parade(host.swarm);
    this.turns++;
  }

  /** What their place makes of soldier `s`. */
  private drill(s: Soldier, on: readonly Piece[]): void {
    const own = on.find((p) => p.uid === s.uid)!;
    const beside = stepsBetween(own.at, this.board.heroAt) === 1;
    const alone = !beside && on.every((p) => p === own || stepsBetween(p.at, own.at) > 1);
    const lone = alone && this.tactics.includes("lone");
    s.post = (beside && this.tactics.includes("escort") ? TACTIC.escort : 1) * (lone ? TACTIC.lone : 1);
    s.stout = lone ? TACTIC.lone : 1;
  }

  /** Do one thing at the table. Whether it could be done. */
  act(act: SandAct, a = 0, b = 0): boolean {
    if (!this.on || this.phase !== "plan" || !this.host.planning()) return false;
    const { board, host } = this;
    const { level, merges } = board;
    if (act === "begin") {
      host.orders?.note("sand", SAND_ACTS.indexOf(act), a, b);
      this.begin();
      return true;
    }
    const done =
      act === "buy"
        ? board.buy(a)
        : act === "sell"
          ? board.sell(a)
          : act === "move"
            ? board.move(a, b)
            : act === "again"
              ? board.again()
              : act === "grow"
                ? board.grow()
                : board.arrange();
    if (!done) return false;
    host.orders?.note("sand", SAND_ACTS.indexOf(act), a, b);
    const { x, z } = host.hero.position;
    if (act === "again") {
      this.turns++;
      host.cues?.emit("sandDeal", x, z);
      return true;
    }
    this.muster();
    this.tell(act, a, board.merges > merges);
    if (board.level > level && board.level === SAND.shaped) {
      host.evolve();
      host.draft("plan");
      host.openNext();
    }
    return true;
  }

  /** A new weapon came with a card: in a tent as big as that it changes its shape as well. */
  armed(): void {
    if (this.board.level >= SAND.shaped) this.host.evolve();
  }

  /** What has just been done is to be seen and heard where it happened. */
  private tell(act: SandAct, a: number, merged: boolean): void {
    const { host, board } = this;
    const { cues, hero } = host;
    const one = merged ? board.merged : act === "buy" ? board.pieces.at(-1) : board.get(a);
    const on = one && one.at < BENCH;
    const { x, z } = on ? spotOf(one.at) : hero.position;
    if (merged) cues?.emit("sandMerge", x, z, on ? 1 : 0, one?.star ?? 2);
    else if (act === "buy") cues?.emit("sandBuy", x, z, on ? 1 : 0);
    else if (act === "sell") cues?.emit("sandSell", x, z);
    else if (act === "grow") cues?.emit("sandGrow", x, z, 0, board.level);
    else cues?.emit("sandMove", a === HERO ? hero.position.x : x, a === HERO ? hero.position.z : z);
  }

  /** The drum: they set out. */
  private begin(): void {
    const { host } = this;
    const now = host.time.value;
    this.phase = "fight";
    this.set = false;
    this.startedAt = now;
    this.risen.clear();
    for (const { uid, after } of this.waiting) {
      const i = host.swarm.indexOf(uid);
      if (i >= 0) host.swarm.rest(i, now + after);
    }
    const { x, z } = host.hero.position;
    host.cues?.emit("sandDrum", x, z, 0, this.wave);
    host.announce(this.array.name);
    host.play();
  }

  /** In place of the director: a step, before the enemies move. */
  update(dt: number, now: number): void {
    if (this.phase !== "fight") return;
    const { swarm, hero, army, cues } = this.host;
    if (this.lost) {
      if (now >= this.endsAt) this.again();
      return;
    }
    for (let k = this.waiting.length - 1; k >= 0; k--) {
      const { uid, id } = this.waiting[k];
      const i = swarm.indexOf(uid);
      if (i >= 0 && swarm.isAlive(i) && swarm.asleep(i)) continue;
      this.waiting.splice(k, 1);
      if (i >= 0 && swarm.isAlive(i)) this.host.enter(id, i);
    }
    if (this.waiting.length === 0 && !army.hunts) {
      army.hunts = true;
      cues?.emit("sandCharge", hero.position.x, hero.position.z);
    }
    if (this.tactics.includes("rise"))
      for (const s of army.list) {
        if (!s.fallen || this.risen.has(s.uid) || now < s.fallenAt + TACTIC.rise.after) continue;
        this.risen.add(s.uid);
        s.revive(TACTIC.rise.hp);
        cues?.emit("soldierRevive", s.position.x, s.position.z);
      }
    if (now - this.startedAt > SAND.starves) this.starve(dt, now);
    if (swarm.alive > 0 || this.waiting.length > 0) {
      this.endsAt = 0;
      return;
    }
    if (this.endsAt === 0) {
      this.endsAt = now + QUIET;
      cues?.emit("sandBroken", hero.position.x, hero.position.z, 0, this.wave);
      this.host.announce(`破了「${this.array.name}」！`);
    } else if (now >= this.endsAt) this.won();
  }

  /** Nobody holds out for ever. */
  private starve(dt: number, now: number): void {
    const { hero, army } = this.host;
    const share = SAND.hunger * dt;
    for (const s of army.list) if (s.alive) army.hurt(s, s.maxHp * share * 2, now);
    hero.hp = Math.max(1, hero.hp - hero.maxHp * share);
    if (hero.hp <= 1) hero.takeDamage(hero.maxHp, now);
  }

  /** The formation is broken: pay, a rest, and whatever comes next. */
  private won(): void {
    const { host, board } = this;
    const { hero, army } = host;
    army.renew();
    if (this.wave >= SAND.waves) {
      this.phase = "over";
      return;
    }
    board.gold +=
      SAND.pay + (this.wave - 1) * SAND.more + (this.tactics.includes("granary") ? TACTIC.granary : 0);
    hero.heal(hero.maxHp * SAND.mends);
    hero.extinguish();
    board.deal();
    const past = this.wave++;
    this.laid = false;
    if ((SAND.drafts as readonly number[]).includes(past)) host.draft("tactic");
    host.draft("plan");
  }

  /** The hero would fall: as long as one may try again, they only have to begin anew. */
  saved(): boolean {
    if (!this.on || this.phase !== "fight") return false;
    const { hero, swarm, cues, time } = this.host;
    if (!this.lost) {
      if (this.left <= 0) return false;
      this.left--;
      this.retried++;
      this.lost = true;
      this.endsAt = time.value + LOST;
      // (A hand comes down on the table: every figure stands still.)
      for (let i = 0; i < swarm.count; i++) swarm.rest(i, Infinity);
      cues?.emit("sandLost", hero.position.x, hero.position.z);
      this.host.announce(`擋不住！重擺這一陣（還能重擺 ${this.left} 次）`);
    }
    hero.hp = 1;
    return true;
  }

  /** The same formation once more, with everybody whole, something in the purse, and other faces at the market. */
  private again(): void {
    const { hero, army } = this.host;
    hero.extinguish();
    hero.hp = hero.maxHp;
    army.renew();
    this.board.gold += SAND.comfort;
    this.board.deal();
    this.host.draft("plan");
  }

  /** One of them has fallen. */
  fell(kind: number): void {
    if (!this.on || this.phase !== "fight") return;
    const def: EnemyDef = ENEMIES[ENEMY_IDS[kind]];
    if (def.elite && this.tactics.includes("bounty")) this.board.gold += TACTIC.bounty;
  }

  /** The cards after a formation: stratagems one does not have yet, and now and then a weapon. */
  offers(): Offer[] {
    const { loadout } = this.host;
    const rng = seededRng(deriveSeed(this.seed, `stratagem ${this.wave}`));
    const open = TACTIC_IDS.filter((id) => !this.tactics.includes(id));
    const out: Offer[] = shuffled(open, rng)
      .slice(0, SAND.choices)
      .map((id) => ({ kind: "tactic", id }));
    if (loadout.weapons.size >= WEAPONS_MOST) return out;
    // (烈焰足跡 is of no use to whoever does not walk.)
    const arms = loadout
      .upgradeCandidates()
      .filter((o) => o.kind === "weapon" && o.level === 1 && o.id !== "trail");
    const one = shuffled(arms, rng)[0];
    if (one?.kind === "weapon") out[out.length - 1] = { ...one, level: this.arms };
    return out;
  }

  /** A stratagem has been chosen. */
  take(id: TacticId): void {
    const { board, tactics, host } = this;
    tactics.push(id);
    const { teaches } = TACTICS[id];
    if (teaches) host.loadout.master(teaches);
    if (id === "tent") board.extra += TACTIC.tent;
    if (id === "veterans") board.veterans = TACTIC.veterans;
    if (id !== "salve") return;
    this.salved = true;
    host.sync();
    host.hero.heal(host.hero.maxHp);
  }

  /** What the stratagems make of the hero's life. */
  get vigour(): number {
    return this.salved ? 1 + TACTIC.salve : 1;
  }

  /** Nobody steps off the table, and the hero not off their square. */
  confine(): void {
    if (!this.on) return;
    const { swarm, army, hero } = this.host;
    const own = spotOf(this.board.heroAt);
    hero.position.x = own.x;
    hero.position.z = own.z;
    const edge = SAND.half - 0.35;
    for (let i = 0; i < swarm.count; i++) {
      swarm.x[i] = Math.min(edge, Math.max(-edge, swarm.x[i]));
      swarm.z[i] = Math.min(edge, Math.max(-edge, swarm.z[i]));
    }
    for (const { position: p } of army.list) {
      p.x = Math.min(edge, Math.max(-edge, p.x));
      p.z = Math.min(edge, Math.max(-edge, p.z));
    }
  }

  record(seconds: number): SandRecord | undefined {
    if (!this.on) return undefined;
    const { card, board, retried } = this;
    return {
      grade: card.grade,
      lands: card.lands,
      broken: this.broken,
      retries: retried,
      seconds,
      lineup: board.fielded
        .toSorted((a, b) => b.star - a.star || a.uid - b.uid)
        .map(({ type, star }) => ({ type, star })),
      tactics: [...this.tactics],
    };
  }

  /** They go for the nearest of ours, and for the hero where nobody is in the way. */
  private readonly toward = (i: number, way: Heading): void => {
    const { swarm, army, hero } = this.host;
    const x = swarm.x[i];
    const z = swarm.z[i];
    let dx = hero.position.x - x;
    let dz = hero.position.z - z;
    // (The hero is as good as anybody who is as near.)
    let least = Math.min(SAND.sees * SAND.sees, dx * dx + dz * dz);
    for (const s of army.list) {
      if (!s.alive || s.apart) continue;
      const ax = s.position.x - x;
      const az = s.position.z - z;
      const shield = s.def.class === "guardian" ? SAND.shield * SAND.shield : 1;
      const d = (ax * ax + az * az) / shield;
      if (d >= least) continue;
      least = d;
      dx = ax;
      dz = az;
    }
    const far = Math.hypot(dx, dz) || 1;
    way.x = dx / far;
    way.z = dz / far;
  };
}
