import { enemyHpAt } from "../../content/balance";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyDef, type EnemyId } from "../../content/enemies";
import type { HeroId } from "../../content/heroes";
import {
  ART_IDS,
  CARD_IDS,
  CARDS,
  EDICT,
  EDICT_IDS,
  EDICTS,
  GRADES,
  HOSTS,
  PREY,
  SHAPES,
  THRONE,
  TRICKS,
  type CardId,
  type EdictId,
  type GradeDef,
  type HostDef,
  type RoleId,
  type Shape,
} from "../../content/throne";
import type { PloyId } from "../../content/ploys";
import type { StageId } from "../../content/stages";
import { defaultRng, deriveSeed, seededRng, shuffled, type Rng } from "../../util/rng";
import { Bot } from "../Bot";
import { MAX_CHESTS, type Chests } from "../Chests";
import type { Cues } from "../cues";
import { MODE, type EnemySwarm, type Heading } from "../EnemySwarm";
import type { Gems } from "../Gems";
import type { Hazards } from "../Hazards";
import type { Hero } from "../Hero";
import type { MoveVector } from "../Input";
import type { DraftKind, Offer } from "../progression";
import type { Session } from "../Session";
import { perform, type ArtCall, type Stride } from "./arts";
import { Hand } from "./Hand";
import { onGrid, type Orders } from "../replay/orders";

/** What a night on the throne sets out with (the land is the run's stage, the prey its hero). */
export interface ThroneCard {
  /** 對手的來頭: its place in GRADES. */
  grade: number;
}

/** What the throne needs of the run; the session hands it over. */
export interface ThroneHost {
  readonly orders?: Orders;
  readonly hero: Hero;
  readonly swarm: EnemySwarm;
  readonly gems: Gems;
  readonly hazards: Hazards;
  readonly chests: Chests;
  readonly time: { readonly value: number };
  readonly cues?: Cues;
  /** An elite or a boss has been put on the field as enemy `i`: its ways, its bar. */
  enter(id: EnemyId, i: number): number;
  /** Queue a draft; it opens at the end of the step. */
  draft(kind: DraftKind): void;
  /** Play stratagem `id`; whether one is being played now. */
  scheme(id: PloyId): void;
  scheming(): boolean;
  announce(text: string): void;
}

/** none: no such run; night: it is on; fallen: the hero is down; dawn: he has seen the sun rise. */
export type NightPhase = "none" | "night" | "fallen" | "dawn";

/** What the hero has a word for. */
export type Moment =
  | "start"
  | "blood"
  | "learnt"
  | "bitten"
  | "snared"
  | "sealed"
  | "captain"
  | "master"
  | "masterFell"
  | "low"
  | "dawnNear"
  | "dawn"
  | "fell";

/** A band on its way out of the ground. */
export interface Rising {
  readonly card: CardId;
  /** Whose doing it is (those who jump out of a 假寶箱 are its own). */
  readonly by: Culprit;
  readonly enemy: EnemyId;
  readonly x: number;
  readonly z: number;
  /** Where each of them lands (x, z pairs), and how far from the middle the farthest does. */
  readonly spots: readonly number[];
  readonly reach: number;
  readonly from: number;
  readonly at: number;
}

export interface Trap {
  readonly x: number;
  readonly z: number;
  readonly at: number;
}

/** 荊棘籠: thorns all round (x, z), but for a gap that way (rad). They grow and wither at these moments. */
export interface Cage {
  readonly x: number;
  readonly z: number;
  readonly gap: number;
  readonly from: number;
  readonly until: number;
}

/** How a night went, for the camp. */
export interface ThroneRecord {
  grade: number;
  land: StageId;
  hero: HeroId;
  /** The hero has fallen, or the sun has risen on him (neither: the player got up from the throne). */
  felled: boolean;
  dawn: boolean;
  seconds: number;
  /** In which watch it ended (0 = the first). */
  watch: number;
  /** What the hero had left of his HP (0–1), and how far he had come. */
  left: number;
  level: number;
  /** Cards played, and how many of the horde were sent out. */
  cards: number;
  sent: number;
  /** The master went out himself; and he was there when the hero fell. */
  called: boolean;
  inPerson: boolean;
  /** What each card has taken of the hero's HP, the most first ("master": he himself; "burst": 屍爆). */
  harm: readonly { by: Culprit; hp: number }[];
}

/** Whose doing a wound is ("land": what the battlefield does to him by itself). */
export type Culprit = CardId | "master" | "burst" | "land";
/** What is no enemy signs its blows with a number of its own (an enemy's `uid` is above 0; 0: nobody). */
const SIGNED: readonly Culprit[] = [...CARD_IDS, "master", "burst"];
const sign = (by: Culprit) => -1 - SIGNED.indexOf(by);

interface Grave {
  x: number;
  z: number;
  kind: number;
  at: number;
}

/** The dead can be called for so long (s), and so many are remembered. */
const GRAVE_LASTS = 16;
const GRAVES = 60;
/** Bodies of a band stand so far apart (m), by how they stand. */
const APART: Readonly<Record<Shape, number>> = { heap: 0.85, front: 1, bow: 1.25, wedge: 1.35 };
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** Below this share of his HP the hero knows it; so many seconds before sunrise he sees it coming. */
const LOW = 0.3;
const SUN_IN = 20;
/** No more than so many of the fallen burst in one step. */
const BURSTS = 6;
/** How fast what the bot does is taken for the way the hero goes (per second). */
const GOES = 6;

const DEFS = ENEMIES as Readonly<Record<EnemyId, EnemyDef>>;

/** Where `n` bodies stand round (0, 0), for whom the hero is along (ux, uz). */
export function formation(shape: Shape, n: number, ux: number, uz: number): number[] {
  const apart = APART[shape];
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    // `side`: along the front; `deep`: back from the hero.
    let side = 0;
    let deep = 0;
    if (shape === "heap") {
      const r = apart * 0.62 * Math.sqrt(k) * (n > 1 ? 1 : 0);
      side = Math.cos(k * GOLDEN) * r;
      deep = Math.sin(k * GOLDEN) * r;
    } else if (shape === "wedge") {
      const rank = Math.ceil(k / 2);
      side = (k % 2 === 1 ? 1 : -1) * rank * apart * 0.75;
      deep = rank * apart * 0.9;
    } else {
      side = (k - (n - 1) / 2) * apart;
      if (shape === "bow") deep = -((side / 3) ** 2);
    }
    out.push(-uz * side - ux * deep, ux * side - uz * deep);
  }
  return out;
}

/**
 * 換你當魔王: a night on the throne of one of the lands. The bot plays the hero who has ridden in; the player's
 * 魔氣 gathers and is spent on the cards of a hand. This keeps the clock, the vessel, the hand and the traps,
 * and puts on the field what is played; everything on the field goes by the rules it always goes by.
 * Simulation only: ui/throne asks it what can be done, render/ThroneView draws what it has laid out.
 */
export class Throne {
  phase: NightPhase = "none";
  grade: GradeDef = GRADES[0];
  realm: HostDef = HOSTS.graveyard;
  /** Seconds of the night gone by, and the watch it is (0 = the first). */
  seconds = 0;
  watch = 0;
  /** 魔氣. */
  power = 0;
  readonly hand = new Hand();
  readonly edicts = new Set<EdictId>();
  /** Bands on their way out of the ground. */
  readonly rising: Rising[] = [];
  /** 陷坑 that nobody has stepped into yet. */
  readonly snares: Trap[] = [];
  /** 假寶箱, by the serial of the chest. */
  readonly baits = new Map<number, Trap>();
  /** 荊棘籠 that stand, or are about to grow. */
  readonly cages: Cage[] = [];
  /** The master in person, while he is there; whether he has been. */
  master: { uid: number; until: number } | null = null;
  called = false;
  /** Until when (shared clock) the hero's weapons are dumb, and the drums go. */
  sealedUntil = 0;
  drumUntil = 0;
  /** What the hero has just had a word for, and when (shared clock). */
  word: { moment: Moment; at: number } | null = null;
  /** What he has learnt, the last first. */
  readonly learnt: { offer: Offer; at: number }[] = [];

  /** Counts the nights: whoever shows one knows by it that another has begun. */
  nights = 0;

  private seed = 0;
  private card: ThroneCard | null = null;
  private land: StageId = "graveyard";
  private prey: HeroId = "commander";
  private rng: Rng = defaultRng;
  private bot = new Bot(1);
  /** What the bot does with the hero, and the way he has gone lately. */
  private readonly steps: MoveVector = { x: 0, z: 0 };
  private readonly goes = { x: 0, z: 0 };
  /** Which way the player sends the master. */
  private readonly stick: MoveVector = { x: 0, z: 0 };
  private hp = 0;
  private bled = 0;
  /** The stratagem played last. */
  private scheme: CardId | null = null;
  private cards = 0;
  private sent = 0;
  private bursts = 0;
  private now = 0;
  private readonly graves: Grave[] = [];
  /** The `uid` of those the hero learns nothing from; and of those among them who got up again. */
  private readonly bare = new Set<number>();
  private readonly hollow = new Set<number>();
  private pending: { at: number; act: (now: number) => void }[] = [];
  /** Which card has brought whom (by `uid`), and what each of them has done to the hero (HP). */
  private readonly sentBy = new Map<number, Culprit>();
  private readonly harm = new Map<Culprit, number>();
  /** Whose doing the last blow was that hurt him: what burns or poisons him afterwards is theirs, too. */
  private blame: Culprit = "land";
  /** What a blow on the hero is worth, by the card that has brought it. */
  private readonly weigh = (foe: number): number => {
    const by = (this.blame = this.culprit(foe));
    return by === "master" || by === "burst" || by === "land" ? 1 : (CARDS[by].might ?? 1);
  };
  private readonly guide = (i: number, way: Heading) => {
    if (this.master?.uid !== this.host.swarm.uid[i]) return;
    if (this.stick.x === 0 && this.stick.z === 0) return;
    way.x = this.stick.x;
    way.z = this.stick.z;
  };

  constructor(private readonly host: ThroneHost) {
    host.chests.onBite = (x, z, serial) => this.bite(x, z, serial);
  }

  get swarm(): EnemySwarm {
    return this.host.swarm;
  }

  /** The run is one of these. */
  get on(): boolean {
    return this.phase !== "none";
  }

  /** A new run (`card` null: not one of these). */
  reset(seed: number, card: ThroneCard | null, land: StageId, prey: HeroId): void {
    if (this.host.swarm.heading === this.guide) this.host.swarm.heading = undefined;
    this.card = card;
    this.phase = card ? "night" : "none";
    this.nights++;
    this.seed = seed;
    this.land = land;
    this.prey = prey;
    this.realm = HOSTS[land];
    this.grade = GRADES[card?.grade ?? 0];
    this.seconds = this.watch = 0;
    this.power = THRONE.power;
    this.edicts.clear();
    this.rising.length = this.snares.length = this.learnt.length = this.graves.length = 0;
    this.cages.length = 0;
    this.baits.clear();
    this.bare.clear();
    this.hollow.clear();
    this.sentBy.clear();
    this.harm.clear();
    this.pending = [];
    this.master = null;
    this.called = false;
    this.scheme = null;
    this.blame = "land";
    this.sealedUntil = this.drumUntil = 0;
    this.word = null;
    this.steps.x = this.steps.z = this.stick.x = this.stick.z = this.goes.x = this.goes.z = 0;
    this.bled = this.cards = this.sent = this.bursts = 0;
    this.now = this.host.time.value;
    this.host.hero.weigh = card ? this.weigh : null;
    if (!card) return;
    this.rng = seededRng(deriveSeed(seed, "horde"));
    this.hand.reset(seededRng(deriveSeed(seed, "hand")));
    this.bot = new Bot(deriveSeed(seed, "prey") % 4096);
    this.bot.wits = this.grade.sees ? "half" : "none";
    const { swarm } = this.host;
    swarm.heading = this.guide;
    swarm.rouseHaste = TRICKS.drum.haste;
    swarm.rouseDamage = TRICKS.drum.might;
  }

  /** The hero stands on the field, with all he begins with. */
  begin(): void {
    this.hp = this.host.hero.hp;
    this.say("start");
  }

  /** How much HP the hero has, next to the same hero in a run of the player's own. */
  get life(): number {
    return this.on ? this.grade.life * (PREY[this.prey] ?? 1) : 1;
  }

  /** What his weapons' damage is multiplied by. */
  get might(): number {
    return this.on ? this.grade.power : 1;
  }

  /** What the horde's blows on him are multiplied by. */
  get hurt(): number {
    return this.grown(THRONE.hurt) * this.realm.hurt * (this.edicts.has("blades") ? EDICT.blades : 1);
  }

  /** The HP of a common enemy at this minute. */
  get commonHp(): number {
    const hides = this.edicts.has("hides") ? EDICT.hides : 1;
    return enemyHpAt(this.seconds) * this.grown(THRONE.hp) * this.realm.hp * hides;
  }

  /** What stands in `steps` for this moment: one number for the beginning of each watch, and one for sunrise. */
  private grown(steps: readonly number[]): number {
    const at = Math.min(this.seconds / THRONE.watch, steps.length - 1);
    const from = Math.min(Math.floor(at), steps.length - 2);
    return steps[from] + (steps[from + 1] - steps[from]) * (at - from);
  }

  /** How much of what the fallen leave the hero learns from (1 in any other run). */
  get worth(): number {
    if (!this.on) return 1;
    return THRONE.xp * (this.edicts.has("famine") ? EDICT.famine : 1);
  }

  /** The most the vessel holds, and what flows into it in a second. */
  get vessel(): number {
    return this.edicts.has("vessel") ? EDICT.vessel : THRONE.vessel;
  }

  get flow(): number {
    return THRONE.flow[this.watch] * (this.edicts.has("spring") ? EDICT.spring : 1);
  }

  /** Where the hero is, and the way he has gone lately. */
  get stride(): Stride {
    const { x, z } = this.host.hero.position;
    return { x, z, vx: this.goes.x, vz: this.goes.z };
  }

  /** How long the night is (s), and how much of it is left. */
  get night(): number {
    return THRONE.watches * THRONE.watch + (this.edicts.has("longNight") ? EDICT.longNight : 0);
  }

  get left(): number {
    return Math.max(0, this.night - this.seconds);
  }

  /** How far the night has gone (0 … 1): a fifth of it with every watch, and in a 長夜 the last one takes longer. */
  get hour(): number {
    const { watches, watch } = THRONE;
    const rest = this.seconds - (watches - 1) * watch;
    if (rest <= 0) return this.seconds / (watches * watch);
    return (watches - 1 + Math.min(1, rest / (this.night - (watches - 1) * watch))) / watches;
  }

  /** The hero's weapons are dumb. */
  get sealed(): boolean {
    return this.on && this.host.time.value < this.sealedUntil;
  }

  /** How near to the hero one may put something down (m). */
  get near(): number {
    return this.edicts.has("close") ? EDICT.close : THRONE.near;
  }

  /** What `id` costs now. */
  price(id: CardId): number {
    const { price } = CARDS[id];
    const { from, off } = EDICT.thrift;
    return this.edicts.has("thrift") && price >= from ? price - off : price;
  }

  /** Why the card in `slot` cannot be played just now (null: it can). */
  barred(slot: number): "gone" | "power" | "scheme" | "crowd" | "snares" | null {
    const id = this.hand.slots[slot];
    if (this.phase !== "night" || !id) return "gone";
    if (this.power < this.price(id)) return "power";
    if ((id === "gate" || id === "chain" || id === "feint") && this.host.scheming()) return "scheme";
    if (id === "snare" && this.snares.length >= TRICKS.snare.most) return "snares";
    if (id === "mimic" && this.host.chests.count >= MAX_CHESTS) return "crowd";
    if (CARDS[id].band && this.host.swarm.alive >= THRONE.most) return "crowd";
    return null;
  }

  /** The place nearest to (x, z) where something can be put down. */
  spot(x: number, z: number): { x: number; z: number } {
    const { x: hx, z: hz } = this.host.hero.position;
    const dx = x - hx;
    const dz = z - hz;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) return { x: hx, z: hz + this.near };
    const far = Math.min(THRONE.far, Math.max(this.near, d));
    return { x: hx + (dx / d) * far, z: hz + (dz / d) * far };
  }

  /** How many a band of `role` has now. */
  people(role: RoleId): number {
    const n = CARDS[role].band!;
    if (role !== "mob" && role !== "line" && role !== "archers") return n;
    const more = role === "archers" && this.edicts.has("quiver") ? EDICT.quiver : 0;
    return Math.round(n * (this.edicts.has("crowd") ? EDICT.crowd : 1)) + more;
  }

  /** Where those of `role` would land if they were put down at (x, z) (x, z pairs). */
  spots(role: RoleId, x: number, z: number): number[] {
    const { x: hx, z: hz } = this.host.hero.position;
    const d = Math.hypot(hx - x, hz - z) || 1;
    return formation(SHAPES[role], this.people(role), (hx - x) / d, (hz - z) / d).map((v, k) =>
      k % 2 === 0 ? x + v : z + v,
    );
  }

  /** Play the card in `slot` at (x, z), or as near to it as may be. Whether it was. */
  play(slot: number, x: number, z: number): boolean {
    if (this.barred(slot) !== null) return false;
    [x, z] = [onGrid(x), onGrid(z)];
    this.host.orders?.note("card", slot, x, z);
    const id = this.hand.slots[slot]!;
    const at = this.spot(x, z);
    this.power -= this.price(id);
    this.hand.spend(slot);
    this.cards++;
    const { hero, cues } = this.host;
    const { x: hx, z: hz } = hero.position;
    const { now } = this;
    switch (id) {
      case "snare":
        this.snares.push({ ...at, at: now });
        cues?.emit("throneDig", at.x, at.z, TRICKS.snare.radius);
        break;
      case "mimic":
        this.bait(at.x, at.z);
        break;
      case "drum":
        this.drum();
        break;
      case "seal":
        this.sealedUntil = now + TRICKS.seal.seconds;
        cues?.emit("throneSeal", hx, hz, 0, TRICKS.seal.seconds);
        this.say("sealed");
        break;
      case "art":
        this.perform(at.x, at.z);
        break;
      case "gate":
      case "chain":
      case "feint":
        this.scheme = id;
        this.host.scheme(id);
        break;
      default:
        this.send(id, at.x, at.z);
    }
    return true;
  }

  /** Whether the master can come now. */
  get ready(): boolean {
    return (
      this.phase === "night" &&
      !this.called &&
      this.watch >= THRONE.master.from &&
      this.power >= THRONE.master.price
    );
  }

  /** The master rises from his throne and comes in person, once a night. Whether he does. */
  summon(x: number, z: number): boolean {
    if (!this.ready) return false;
    [x, z] = [onGrid(x), onGrid(z)];
    this.host.orders?.note("master", 0, x, z);
    const at = this.spot(x, z);
    const { hero, swarm, cues } = this.host;
    const { master, price, stays, hp, speed } = { ...THRONE.master, master: this.realm.master };
    const i = swarm.spawnAt(
      at.x,
      at.z,
      this.commonHp * DEFS[master].hpMul * hp,
      ENEMY_INDEX[master],
      hero.position.x,
      hero.position.z,
    );
    if (i < 0) return false;
    this.power -= price;
    this.called = true;
    this.sent++;
    swarm.hasten(i, speed / swarm.speedOf(i));
    this.master = { uid: this.host.enter(master, i), until: this.now + stays };
    this.sentBy.set(this.master.uid, "master");
    cues?.emit("throneMaster", at.x, at.z, 0, ENEMY_INDEX[master]);
    this.say("master");
    return true;
  }

  /**
   * What the hero does in this step: the bot decides. `stick` is the player's: while the master is on the
   * field it is he who goes that way; left alone he goes for the hero by himself.
   */
  drive(session: Session, stick: MoveVector, dt: number): MoveVector {
    this.stick.x = stick.x;
    this.stick.z = stick.z;
    const { steps, goes } = this;
    if (this.phase === "night") this.bot.steer(session, this.host.swarm, this.host.gems, steps, dt);
    else steps.x = steps.z = 0;
    const share = 1 - Math.exp(-dt * GOES);
    const { speed } = this.host.hero;
    goes.x += (steps.x * speed - goes.x) * share;
    goes.z += (steps.z * speed - goes.z) * share;
    return steps;
  }

  /** Which card of an open draft the hero takes. */
  choose(session: Session): number {
    const k = this.bot.pick(session);
    const offer = session.offers[k];
    this.learnt.unshift({ offer, at: this.now });
    this.learnt.length = Math.min(this.learnt.length, 8);
    // (A word only for something altogether new.)
    if (offer.kind === "evolve" || (offer.kind === "weapon" && offer.level === 1)) this.say("learnt");
    return k;
  }

  /** A step of the night, before the enemies move. */
  update(dt: number, now: number): void {
    if (this.phase !== "night") return;
    this.now = now;
    this.bursts = 0;
    const { hero, cues } = this.host;
    const { x: hx, z: hz } = hero.position;
    this.seconds += dt;
    const watch = Math.min(THRONE.watches - 1, Math.floor(this.seconds / THRONE.watch));
    if (watch > this.watch) {
      this.watch = watch;
      this.hand.open(watch);
      cues?.emit("throneWatch", hx, hz, 0, watch);
      this.host.draft("edict");
    }
    this.power = Math.min(this.vessel, this.power + this.flow * dt);
    this.bleed();
    this.hand.update(dt);
    for (let k = this.rising.length - 1; k >= 0; k--)
      if (now >= this.rising[k].at) this.leap(this.rising.splice(k, 1)[0]);
    for (const { act } of this.pending.filter(({ at }) => now >= at)) act(now);
    this.pending = this.pending.filter(({ at }) => now < at);
    this.watchTraps(hx, hz);
    while (this.cages.length > 0 && now >= this.cages[0].until) this.cages.shift();
    this.escort(now);
    if (this.sealedUntil > 0 && now >= this.sealedUntil) {
      this.sealedUntil = 0;
      cues?.emit("throneUnseal", hx, hz);
    }
    if (this.left < SUN_IN && this.left + dt >= SUN_IN) this.say("dawnNear");
    if (this.left <= 0) {
      this.phase = "dawn";
      this.say("dawn");
      cues?.emit("throneDawn", hx, hz);
    }
  }

  /** After the boss brains have had their say: he goes where he is sent, whatever he had in mind. */
  guideMaster(): void {
    const { master, stick } = this;
    if (!master || (stick.x === 0 && stick.z === 0)) return;
    const { swarm } = this.host;
    const i = swarm.indexOf(master.uid);
    if (i >= 0 && swarm.mode[i] === MODE.goal) swarm.mode[i] = MODE.chase;
  }

  /** The hero is down: the night is won, even if the sun rises in that very moment. */
  fall(): void {
    if (this.phase === "none" || this.phase === "fallen") return;
    this.book();
    this.phase = "fallen";
    const { x, z } = this.host.hero.position;
    this.say("fell");
    this.host.cues?.emit("throneWon", x, z);
  }

  /** Enemy `i` has died at (x, z). Whether it leaves nothing. */
  fell(i: number, x: number, z: number): boolean {
    if (!this.on) return false;
    const { swarm, hazards, cues } = this.host;
    const uid = swarm.uid[i];
    if (this.master?.uid === uid) {
      this.master = null;
      this.say("masterFell");
    }
    const bare = this.bare.delete(uid);
    // (Nobody gets up twice.)
    const hollow = this.hollow.delete(uid);
    if (!swarm.common(i)) return bare;
    if (!hollow) {
      this.graves.push({ x, z, kind: swarm.kind[i], at: this.now });
      if (this.graves.length > GRAVES) this.graves.shift();
    }
    if (this.edicts.has("burst") && this.bursts < BURSTS) {
      this.bursts++;
      const { warn, radius, damage } = EDICT.burst;
      this.signed("burst", () => hazards.strike(this.now, warn, damage, { shape: "circle", x, z, radius }));
      cues?.emit("throneBurst", x, z, radius);
    }
    return bare;
  }

  /** What a new watch offers the horde: three of those it has not got yet. */
  offers(): Offer[] {
    const open = EDICT_IDS.filter((id) => !this.edicts.has(id));
    return shuffled(open, seededRng(deriveSeed(this.seed, `edict ${this.watch}`)))
      .slice(0, EDICT.choices)
      .map((id): Offer => ({ kind: "edict", id }));
  }

  /** The player has chosen `id`. */
  decree(id: EdictId): void {
    this.edicts.add(id);
    const { hero, swarm, cues } = this.host;
    if (id === "march") swarm.speedMul = EDICT.march;
    if (id === "vessel") this.power = this.vessel;
    this.host.announce(`魔令：${EDICTS[id].name}`);
    cues?.emit("throneEdict", hero.position.x, hero.position.z, 0, EDICT_IDS.indexOf(id));
  }

  /** How it went (undefined: the run was none of these). */
  record(level: number): ThroneRecord | undefined {
    if (!this.card) return undefined;
    const { hero } = this.host;
    return {
      grade: this.card.grade,
      land: this.land,
      hero: this.prey,
      felled: this.phase === "fallen",
      dawn: this.phase === "dawn",
      seconds: this.seconds,
      watch: this.watch,
      left: Math.max(0, hero.hp / hero.maxHp),
      level,
      cards: this.cards,
      sent: this.sent,
      called: this.called,
      inPerson: this.phase === "fallen" && this.master !== null,
      harm: [...this.harm].map(([by, hp]) => ({ by, hp })).toSorted((a, b) => b.hp - a.hp),
    };
  }

  /** The hero has a word for it. */
  private say(moment: Moment): void {
    this.word = { moment, at: this.host.time.value };
  }

  private later(seconds: number, act: (now: number) => void): void {
    this.pending.push({ at: this.now + seconds, act });
  }

  /** Whatever `act` puts on the ground is the doing of `by`. */
  private signed(by: Culprit, act: () => void): void {
    const { hazards } = this.host;
    const { actor } = hazards;
    hazards.actor = sign(by);
    act();
    hazards.actor = actor;
  }

  /** Whose doing a blow of `foe` is: whoever is not of the hand belongs to a stratagem. */
  private culprit(foe: number): Culprit {
    if (foe === 0) return this.host.scheming() ? (this.scheme ?? "land") : "land";
    if (foe < 0) return SIGNED[-1 - foe] ?? "art";
    return this.sentBy.get(foe) ?? this.scheme ?? "mob";
  }

  /** What he has lost since the last step goes down to whoever took it (HP). */
  private book(): number {
    const { hp } = this.host.hero;
    const lost = this.hp - hp;
    this.hp = hp;
    if (lost > 0) this.harm.set(this.blame, (this.harm.get(this.blame) ?? 0) + lost);
    return lost;
  }

  /** What he loses comes to the vessel. */
  private bleed(): void {
    const { hero, cues } = this.host;
    const was = this.hp / hero.maxHp;
    const lost = this.book();
    if (lost <= 0) return;
    if (this.bled === 0) this.say("blood");
    if (was >= LOW && hero.hp < hero.maxHp * LOW) this.say("low");
    const { share, power } = THRONE.wound;
    const before = Math.floor(this.bled / share);
    this.bled += lost / hero.maxHp;
    const wounds = Math.floor(this.bled / share) - before;
    if (wounds <= 0) return;
    const gain = wounds * (power + (this.edicts.has("blood") ? EDICT.blood : 0));
    this.power = Math.min(this.vessel, this.power + gain);
    cues?.emit("throneBlood", hero.position.x, hero.position.z, 0, gain);
  }

  /** A band is on its way. */
  private send(card: RoleId, x: number, z: number, n = 0, by: Culprit = card): void {
    const all = this.spots(card, x, z);
    const spots = n > 0 ? all.slice(0, n * 2) : all;
    let reach = 0.8;
    for (let k = 0; k < spots.length; k += 2)
      reach = Math.max(reach, Math.hypot(spots[k] - x, spots[k + 1] - z));
    const { now } = this;
    this.rising.push({
      card,
      by,
      enemy: this.realm.roles[card],
      x,
      z,
      spots,
      reach,
      from: now,
      at: now + THRONE.warn,
    });
    this.host.cues?.emit("thronePool", x, z, reach + 0.5, CARD_IDS.indexOf(card));
    if (card === "captain") this.say("captain");
  }

  /** Out of the ground, each to his place. */
  private leap(band: Rising): void {
    const { swarm, hero, cues } = this.host;
    const { card, enemy, x, z, spots } = band;
    const def = DEFS[enemy];
    const kind = ENEMY_INDEX[enemy];
    const hp = this.commonHp * def.hpMul;
    const { haste = 1, bare } = CARDS[card];
    const { x: hx, z: hz } = hero.position;
    for (let k = 0; k < spots.length; k += 2) {
      const i = swarm.spawnAt(x, z, hp, kind, hx, hz);
      if (i < 0) break;
      swarm.hasten(i, haste);
      if (bare) this.bare.add(swarm.uid[i]);
      this.sent++;
      this.sentBy.set(swarm.uid[i], band.by);
      if (this.drumUntil > this.now) swarm.rouse(i, this.drumUntil);
      if (swarm.common(i)) swarm.toss(i, spots[k], spots[k + 1], THRONE.leap, 0);
      else this.host.enter(enemy, i);
    }
    cues?.emit("throneLeap", x, z, band.reach, CARD_IDS.indexOf(card));
  }

  private bait(x: number, z: number): void {
    const { chests, cues } = this.host;
    const serial = chests.drop(x, z);
    if (serial === 0) return;
    chests.baits.add(serial);
    this.baits.set(serial, { x, z, at: this.now });
    cues?.emit("throneBait", x, z);
  }

  /** The chest was none. */
  private bite(x: number, z: number, serial: number): void {
    this.baits.delete(serial);
    const { seconds, share, mob } = TRICKS.mimic;
    this.hold(x, z, seconds, share, "mimic");
    this.host.cues?.emit("throneBite", x, z);
    this.say("bitten");
    // They come from behind him.
    const { x: gx, z: gz } = this.goes;
    const d = Math.hypot(gx, gz) || 1;
    this.send("mob", x - (gx / d) * 2.4, z - (gz / d || 1) * 2.4, mob, "mimic");
  }

  /** The hero is held where he stands. */
  private hold(x: number, z: number, seconds: number, share: number, by: Culprit): void {
    const { hazards, hero } = this.host;
    const long = seconds * (this.edicts.has("deep") ? EDICT.deep : 1);
    hazards.zone(this.now, long, 0, { shape: "circle", x, z, radius: 1.4, color: 0x6a3a8a });
    hero.foe = sign(by);
    hero.takeDamage((hero.maxHp * share) / hero.hurtMul, this.now);
  }

  private watchTraps(hx: number, hz: number): void {
    const { radius, seconds, share } = TRICKS.snare;
    for (let k = this.snares.length - 1; k >= 0; k--) {
      const { x, z } = this.snares[k];
      if (Math.hypot(x - hx, z - hz) > radius) continue;
      this.snares.splice(k, 1);
      this.hold(hx, hz, seconds, share, "snare");
      this.host.cues?.emit("throneSnare", hx, hz, radius);
      this.say("snared");
    }
  }

  private drum(): void {
    const { swarm, hero, cues } = this.host;
    this.drumUntil = this.now + TRICKS.drum.seconds;
    for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i)) swarm.rouse(i, this.drumUntil);
    cues?.emit("throneDrum", hero.position.x, hero.position.z);
  }

  private perform(x: number, z: number): void {
    const { hazards, hero, cues } = this.host;
    const { x: hx, z: hz } = hero.position;
    const call: ArtCall = {
      hazards,
      cues,
      realm: this.realm,
      rng: this.rng,
      now: this.now,
      x,
      z,
      hx,
      hz,
      hero: () => this.stride,
      later: (seconds, act) => this.later(seconds, (now) => this.signed("art", () => act(now))),
      raise: () => this.raise(x, z),
    };
    this.signed("art", () => perform(call));
    if (this.realm.art === "thorns") {
      const { warn, seconds } = TRICKS.thorns;
      const from = this.now + warn;
      this.cages.push({ x: hx, z: hz, gap: Math.atan2(z - hz, x - hx), from, until: from + seconds });
    }
    cues?.emit("throneArt", x, z, 2, ART_IDS.indexOf(this.realm.art));
  }

  /** 開墳: who would get up if the graves were opened at (x, z). */
  risers(x: number, z: number): readonly Grave[] {
    const { radius, most } = TRICKS.graves;
    return this.graves
      .filter((g) => this.now - g.at < GRAVE_LASTS && Math.hypot(g.x - x, g.z - z) <= radius)
      .slice(-most);
  }

  private raise(x: number, z: number): void {
    const { swarm, hero, cues } = this.host;
    for (const grave of this.risers(x, z)) {
      const def = DEFS[ENEMY_IDS[grave.kind]];
      const { x: hx, z: hz } = hero.position;
      const i = swarm.spawnAt(grave.x, grave.z, this.commonHp * def.hpMul, grave.kind, hx, hz);
      if (i < 0) break;
      this.bare.add(swarm.uid[i]);
      this.hollow.add(swarm.uid[i]);
      this.sentBy.set(swarm.uid[i], "art");
      this.sent++;
      this.graves.splice(this.graves.indexOf(grave), 1);
      cues?.emit("throneRise", grave.x, grave.z);
    }
  }

  /** The master's time on the field. */
  private escort(now: number): void {
    const { master } = this;
    if (!master || now < master.until) return;
    this.master = null;
    const { swarm, hazards, cues } = this.host;
    const i = swarm.indexOf(master.uid);
    if (i < 0) return;
    cues?.emit("throneLeaves", swarm.x[i], swarm.z[i], 0, swarm.kind[i]);
    hazards.withdraw(master.uid);
    swarm.dismiss(i);
  }
}
