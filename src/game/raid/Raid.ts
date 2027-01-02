import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyDef, type EnemyId } from "../../content/enemies";
import { HERO_IDS } from "../../content/heroes";
import {
  guardBooked,
  POST_IDS,
  POSTS,
  RAID,
  RAID_GRADES,
  WATCH_CALLS,
  WATCH_NAMES,
  WAYS_IN,
  type PostId,
  type RaidCard,
  type RaidGrade,
  type WayIn,
} from "../../content/raid";
import { SAND_LANDS } from "../../content/sand";
import type { StageId } from "../../content/stages";
import { HOSTS } from "../../content/throne";
import { seededRng, type Rng } from "../../util/rng";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import type { Blockers, EnemySwarm, Heading } from "../EnemySwarm";
import type { Guest, Hazards } from "../Hazards";
import type { Hero } from "../Hero";
import { Guards, type Guard, type GuardsHost } from "./Guards";
import { FIRE, layNight, type Band } from "./night";
import { Place } from "./Place";

/** What the raid needs of the run; the session hands it over. */
export interface RaidHost {
  swarm: EnemySwarm;
  hero: Hero;
  army: Army;
  hazards: Hazards;
  cues?: Cues;
  time: { readonly value: number };
  /** One of `id` is on the field as enemy `i`, and begins to act. */
  enter(id: EnemyId, i: number): void;
  announce(text: string): void;
}

/** none: no such run; night; dawn: the fire still burned; out: it does not; won and lost: it is over. */
export type RaidPhase = "none" | "night" | "dawn" | "out" | "won" | "lost";

/** How a night went, for the camp. */
export interface RaidRecord {
  grade: number;
  lands: readonly StageId[];
  /** How many heroes fought along, and how many places there were. */
  guards: number;
  posts: number;
  /** The watch it came to (1–5), and what still stood then. */
  watch: number;
  won: boolean;
  stood: PostId[];
  /** How much of the fire was left (0–1), and how often the hero was carried to it. */
  fire: number;
  carried: number;
  /** Their master came, and fell. */
  felled: boolean;
  seconds: number;
}

/** What still comes: an arrow of the rain, a bolt, and so on. */
interface Coming {
  at: number;
  act: () => void;
}

const { fire: HEARTH, post: POST } = RAID;
const NIGHT = RAID.watches * RAID.watch;
/** So long one sees how it ended (s). */
const ENDING = { dawn: 3, out: 2 } as const;
/** They jump over the wall so long (s), and need as long as this to get up again. */
const LEAP = { air: 0.75, daze: 0.25 } as const;
/** So far they are spread where they come in (m). */
const SPREAD = 2.2;
/** So long a place that was struck is seen to be attacked (s). */
const ALARM = 1.6;
/** North of this one is still outside the gate (m), and so far from its middle one gets through. */
const GATE = { z: -9.6, half: 1.1 } as const;
/** In so many parts the arrows come down; so many are struck by the scholar's lightning. */
const VOLLEY = 6;
/** For fewer of them nobody beats the drum or sharpens the blades. */
const FEW = 6;
const BOLTS = 7;
/** How wide the hero and a man are, where they meet what stands in the camp (m). */
const HERO = 0.4;
const MAN = 0.3;
/** Whether they shoot, or strike from afar (by kind). */
const FAR_ONES: ReadonlySet<string> = new Set(["shooter", "lancer", "charger", "summoner"]);
const AIMS: readonly boolean[] = ENEMY_IDS.map((id) => FAR_ONES.has(ENEMIES[id].behavior));

/** 夜襲營地: who comes, what they go for, and what everybody in the camp does about it. */
export class Raid {
  card: RaidCard = { grade: 0, lands: ["graveyard", "graveyard", "graveyard"], guards: [], posts: {} };
  phase: RaidPhase = "none";
  /** Seconds of the night. */
  t = 0;
  /** What somebody keeps, in the order of POST_IDS, and the fire last. */
  readonly places: readonly Place[];
  readonly posts: readonly Place[];
  readonly fire: Place;
  readonly guards = new Guards();
  /** How often the hero was carried to the fire. */
  carried = 0;
  /** Until when everybody hits harder (磨刀; shared clock). */
  edgeUntil = -Infinity;
  private edge = 0;
  private bands: Band[] = [];
  private next = 0;
  private told = 0;
  /** Their master, by uid (0: he has not come), and whether he has fallen. */
  private master = 0;
  broken = false;
  private coming: Coming[] = [];
  private endsAt = 0;
  /** What lies about and flies is to be gone by the next step (one cannot sweep it away in the middle of it). */
  private sweep = false;
  private rng: Rng = Math.random;
  /** Where each of them was sent, by uid. */
  private readonly goals = new Map<number, number>();
  /** Whom or what each of them is after in this step, by their place in the swarm, and who that was. */
  private readonly prey: { x: number; z: number }[] = [];
  private readonly after: number[] = [];
  private readonly found = new Int32Array(16);
  /** How many of those who stand in their way are the army's. */
  private own = 0;
  private dt = 0;
  private readonly eyes: GuardsHost;

  constructor(private readonly host: RaidHost) {
    const { swarm, time, cues } = host;
    const struck = (place: Place, share: number) => this.struck(place, share);
    this.posts = POST_IDS.map((id) => new Place(id, false, struck));
    this.fire = new Place(null, false, struck);
    this.places = [...this.posts, this.fire];
    this.eyes = {
      get now() {
        return time.value;
      },
      places: this.places,
      nearest: (x, z, reach) => (swarm.nearestAlive(x, z, 1, reach, this.found) > 0 ? this.found[0] : -1),
      at: (i) => ({ x: swarm.x[i], z: swarm.z[i] }),
      many: (x, z, reach) => this.crowd(x, z, reach),
      hit: (g, i) => this.as(guardBooked(g.id), () => swarm.damage(i, this.worth * g.way.hit, g.x, g.z)),
      art: (g, x, z) => this.art(g, x, z),
      fell: (g) => cues?.emit("raidDown", g.x, g.z, 0, HERO_IDS.indexOf(g.id)),
      rose: (g) => cues?.emit("raidUp", g.x, g.z, 0, HERO_IDS.indexOf(g.id)),
    };
  }

  get on(): boolean {
    return this.phase !== "none";
  }

  get grade(): RaidGrade {
    return RAID_GRADES[this.card.grade];
  }

  /** Which watch it is (from 0). */
  get watch(): number {
    return Math.min(RAID.watches - 1, Math.floor(this.t / RAID.watch));
  }

  /** How far the night has gone (0: evening, 1: daybreak). */
  get hour(): number {
    return Math.min(1, this.t / NIGHT);
  }

  /** The night is over, and the fire still burned. */
  get morning(): boolean {
    return this.phase === "dawn" || this.phase === "won";
  }

  get land(): StageId {
    return this.card.lands[this.watch < 2 ? 0 : this.watch < 4 ? 1 : 2];
  }

  /** The life of a common enemy by now. */
  get commonHp(): number {
    return RAID.life[this.watch] * this.grade.hp;
  }

  /** What their blows are worth. */
  get hurt(): number {
    return this.grade.hurt;
  }

  /** …and ours. */
  get might(): number {
    return this.on && this.host.time.value < this.edgeUntil ? 1 + this.edge : 1;
  }

  /** What one of the heroes round the fire takes off an enemy with a whole blow. */
  private get worth(): number {
    return this.commonHp * this.guards.worth * this.might;
  }

  /** `place` is being attacked just now. */
  alarmed(place: Place): boolean {
    return place.stands && this.host.time.value - place.struckAt < ALARM;
  }

  reset(card: RaidCard | null, seed: number): void {
    const { swarm, hero, hazards, time } = this.host;
    if (this.on) {
      swarm.heading = undefined;
      hazards.hosts = [];
      hero.onLast = undefined;
    }
    this.phase = "none";
    this.goals.clear();
    this.coming = [];
    this.prey.length = this.after.length = 0;
    if (!card) return;
    this.card = card;
    this.phase = "night";
    this.rng = seededRng(seed);
    this.t = this.next = this.told = this.carried = this.endsAt = this.master = 0;
    this.broken = false;
    this.edgeUntil = -Infinity;
    this.sweep = false;
    for (const p of this.places) p.reset(p.id === null || p.id in card.posts);
    this.bands = layNight(card, this.rng);
    this.guards.reset(card.guards, time.value, (share) => share / (RAID.guard.life / this.hurt));
    swarm.heading = this.toward;
    hazards.hosts = [...this.places, ...this.guards.list] satisfies Guest[];
    hero.onLast = () => this.carry();
    hero.position.set(0, 0, 2.4);
  }

  /** In place of the director: a step, before the enemies move. */
  update(dt: number, now: number): void {
    this.dt = dt;
    if (this.sweep) this.host.hazards.clear();
    this.sweep = false;
    if (this.phase === "dawn" || this.phase === "out") {
      if (now >= this.endsAt) this.phase = this.phase === "dawn" ? "won" : "lost";
      if (this.phase === "dawn") this.guards.update(dt, this.eyes);
      return;
    }
    if (this.phase !== "night") return;
    const { watch } = this;
    const { cues } = this.host;
    const begins = this.t === 0;
    this.t += dt;
    if (this.t >= NIGHT) {
      this.dawn(now);
      return;
    }
    if (begins || this.watch !== watch) this.call();
    for (; (this.bands[this.told]?.at ?? Infinity) <= this.t + RAID.warns; this.told++) {
      const { way, who } = this.bands[this.told];
      const { to } = WAYS_IN[way];
      cues?.emit("raidSign", to.x, to.z, 0, who.length);
    }
    for (; (this.bands[this.next]?.at ?? Infinity) <= this.t; this.next++) this.send(this.bands[this.next]);
    this.look();
    for (const c of this.coming) if (c.at <= now) c.act();
    this.coming = this.coming.filter((c) => c.at > now);
    for (const p of this.posts) this.keep(p, dt, now);
    this.guards.update(dt, this.eyes);
    this.warm(dt);
  }

  /** The next watch: it is called out, and the craftsman has put something up again. */
  private call(): void {
    const { host, watch } = this;
    host.announce([WATCH_NAMES[watch], WATCH_CALLS[watch]].filter(Boolean).join("："));
    host.cues?.emit("raidWatch", 0, 0, 0, watch + 1);
    const smithy = this.posts[POST_IDS.indexOf("smithy")];
    if (watch === 0 || !smithy.stands) return;
    const [first] = this.posts.filter((p) => p.there && p.hp <= 0).toSorted((a, b) => a.lostAt - b.lostAt);
    if (!first) return;
    first.reset(true);
    first.hp = POST.rises;
    host.cues?.emit("raidRises", first.x, first.z, 0, this.posts.indexOf(first));
  }

  /** Some of them come in together. */
  private send({ way, goal, who }: Band): void {
    const { swarm, cues } = this.host;
    const { from, to, over } = WAYS_IN[way];
    const { master, roles } = HOSTS[this.land];
    const come = this.broken && who.length > 1 ? Math.ceil(who.length * RAID.broken.comes) : who.length;
    cues?.emit("raidBand", from.x, from.z, 0, come);
    for (const part of who.slice(0, come)) {
      if (swarm.alive >= RAID.most && who.length > 1) return;
      const id: EnemyId = part === "master" ? master : roles[part];
      const def: EnemyDef = ENEMIES[id];
      const life = this.commonHp * def.hpMul * (part === "master" ? SAND_LANDS[this.land].master : 1);
      const a = this.rng() * Math.PI * 2;
      const r = Math.sqrt(this.rng()) * (who.length > 1 ? SPREAD : 0);
      const [ox, oz] = [Math.cos(a) * r, Math.sin(a) * r];
      const i = swarm.spawnAt(from.x + ox, from.z + oz, life, ENEMY_INDEX[id], to.x, to.z);
      if (i < 0) return;
      this.goals.set(swarm.uid[i], this.places[goal].stands ? goal : FIRE);
      if (part === "master") this.master = swarm.uid[i];
      this.host.enter(id, i);
      if (over) swarm.toss(i, to.x + ox * 0.7, to.z + oz * 0.7, LEAP.air + this.rng() * 0.3, LEAP.daze);
    }
  }

  /** Somebody has fallen at (x, z): was it their master? */
  fell(uid: number, x: number, z: number): void {
    if (this.phase !== "night" || uid !== this.master) return;
    const { host } = this;
    const { swarm } = host;
    this.broken = true;
    const until = host.time.value + RAID.broken.lost;
    for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i)) swarm.root(i, until);
    host.announce("頭目倒下，敵人亂了陣腳");
    host.cues?.emit("raidBroken", x, z);
  }

  /** Whoever fights by now: the keeper of every place that stands, and the guards on their feet. */
  awake(): string[] {
    if (this.phase !== "night") return [];
    const keepers = this.posts.filter((p) => p.there && p.stands).map((p): string => p.id!);
    return [...keepers, ...this.guards.list.filter((g) => g.up).map((g) => guardBooked(g.id))];
  }

  /** The ways by which they will come in any moment now. */
  get signs(): WayIn[] {
    return this.bands.slice(this.next, this.told).map(({ way }) => way);
  }

  /** Who is round what, and whom each of them is after. */
  private look(): void {
    const { swarm } = this.host;
    const near = RAID.guard.near * RAID.guard.near;
    for (const p of this.places) p.round = 0;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const x = swarm.x[i];
      const z = swarm.z[i];
      for (const p of this.places) if ((x - p.x) ** 2 + (z - p.z) ** 2 < near) p.round++;
      this.choose(i, x, z);
    }
  }

  /** Whoever of ours is nearest, if near enough; else where it was sent; and through the gate first. */
  private choose(i: number, x: number, z: number): void {
    const { swarm, army, hero } = this.host;
    const prey = (this.prey[i] ??= { x: 0, z: 0 });
    this.after[i] = swarm.uid[i];
    let least = (AIMS[swarm.kind[i]] ? RAID.aims : RAID.sees) ** 2;
    let met = false;
    const meets = (px: number, pz: number) => {
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d >= least) return;
      least = d;
      met = true;
      prey.x = px;
      prey.z = pz;
    };
    meets(hero.position.x, hero.position.z);
    for (const s of army.list) if (s.alive && !s.apart) meets(s.position.x, s.position.z);
    for (const g of this.guards.list) if (g.up) meets(g.x, g.z);
    if (met) return;
    if (z < GATE.z) {
      prey.x = Math.max(-GATE.half, Math.min(GATE.half, x));
      prey.z = GATE.z + 0.4;
      return;
    }
    const goal = this.places[this.goals.get(swarm.uid[i]) ?? FIRE];
    const to = goal.stands ? goal : this.fire;
    prey.x = to.x;
    prey.z = to.z;
  }

  /** Whoever keeps a place does what they can, sooner with the hero beside them. */
  private keep(p: Place, dt: number, now: number): void {
    const { hero, cues } = this.host;
    const d = Math.hypot(hero.position.x - p.x, hero.position.z - p.z);
    p.beside = p.stands && d < p.radius + POST.beside;
    if (!p.stands) return;
    p.ready = Math.min(1, p.ready + (dt * (p.beside ? POST.haste : 1)) / POSTS[p.id!].every);
    if (p.ready < 1 || !this.help(p, now)) return;
    p.ready = 0;
    p.helpedAt = now;
    cues?.emit("raidHelp", p.x, p.z, 0, this.posts.indexOf(p));
  }

  /** What place `p` does; false: there is nothing for it to do now. */
  private help(p: Place, now: number): boolean {
    const { swarm, hero, army } = this.host;
    const { help, reach, wide, lasts } = POSTS[p.id!];
    const worth = POSTS[p.id!].worth * POST.grown[(this.card.posts[p.id!] ?? 1) - 1];
    const which = this.posts.indexOf(p);
    switch (help) {
      case "edge":
        if (swarm.alive < FEW) return false;
        this.edgeUntil = now + lasts;
        this.edge = worth;
        return true;
      case "mend": {
        const worn = this.places.filter((q) => q.stands && q.hp < 1).toSorted((a, b) => a.hp - b.hp);
        for (const q of worn.slice(0, 2)) {
          q.mend(q === this.fire ? worth * HEARTH.mended : worth);
          this.show(q.x, q.z, q.radius + 0.6, which);
        }
        return worn.length > 0;
      }
      case "drum":
        if (swarm.alive < FEW) return false;
        swarm.forEachAliveInRadius(0, 0, reach, (i) => swarm.chill(i, now + lasts));
        return true;
      case "bless": {
        const worn =
          hero.hp < hero.maxHp * 0.85 ||
          army.list.some((s) => s.alive && s.hp < s.maxHp * 0.7) ||
          this.guards.list.some((g) => g.up && g.hp < 0.7);
        if (worn) this.heal(worth);
        return worn;
      }
      case "bolts": {
        const n = swarm.nearestAlive(p.x, p.z, BOLTS, reach, this.found);
        if (n < 2) return false;
        for (const i of this.found.slice(0, n)) {
          this.show(swarm.x[i], swarm.z[i], 0.8, which);
          this.as(p.id!, () => swarm.damage(i, worth * this.commonHp, p.x, p.z));
        }
        return true;
      }
      case "volley": {
        const spot = this.thick(p.x, p.z, reach, wide);
        if (!spot) return false;
        this.show(spot.x, spot.z, wide, which);
        for (let k = 0; k < VOLLEY; k++)
          this.later(0.35 + (k * lasts) / VOLLEY, () => this.strike(p, spot, wide, worth / VOLLEY));
        return true;
      }
      case "quake": {
        const spot = this.thick(p.x, p.z, reach, wide);
        if (!spot) return false;
        this.show(spot.x, spot.z, wide, which);
        this.later(0.4, () => this.strike(p, spot, wide, worth, lasts));
        return true;
      }
      case "dice": {
        const spot = this.thick(p.x, p.z, reach, wide);
        if (!spot) return false;
        const face = 1 + Math.floor(this.rng() * 6);
        this.host.cues?.emit("colossalDie", spot.x, spot.z, wide, face);
        this.later(0.3, () => this.strike(p, spot, wide, worth * (0.5 + face * 0.5)));
        return true;
      }
    }
  }

  /** The hero, the army and the heroes round the fire get well again by `share`. */
  private heal(share: number): void {
    const { hero, army } = this.host;
    hero.heal(hero.maxHp * share);
    for (const s of army.list) if (s.alive) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * share);
    for (const g of this.guards.list) if (g.up) g.hp = Math.min(1, g.hp + share);
  }

  /** Where most of them stand close together, within `reach` of (x, z) (null: nowhere are there enough). */
  private thick(x: number, z: number, reach: number, wide: number): { x: number; z: number } | null {
    const { swarm } = this.host;
    let best: { x: number; z: number } | null = null;
    let most = 2;
    const n = swarm.nearestAlive(x, z, this.found.length, reach, this.found);
    for (const i of this.found.slice(0, n)) {
      const many = this.crowd(swarm.x[i], swarm.z[i], wide);
      if (many <= most) continue;
      most = many;
      best = { x: swarm.x[i], z: swarm.z[i] };
    }
    return best;
  }

  private crowd(x: number, z: number, reach: number): number {
    let n = 0;
    this.host.swarm.forEachAliveInRadius(x, z, reach, () => n++);
    return n;
  }

  private later(delay: number, act: () => void): void {
    this.coming.push({ at: this.host.time.value + delay, act });
  }

  private show(x: number, z: number, size: number, which: number): void {
    this.host.cues?.emit("raidStrike", x, z, size, which);
  }

  /** Everybody within `wide` of there loses so many common `lives` (and stands still for so long). */
  private strike(p: Place, { x, z }: { x: number; z: number }, wide: number, lives: number, root = 0): void {
    const { swarm, time } = this.host;
    const amount = lives * this.commonHp;
    this.as(p.id!, () =>
      swarm.forEachAliveInRadius(x, z, wide, (i) => {
        if (root > 0) swarm.root(i, time.value + root);
        swarm.damage(i, amount, x, z);
      }),
    );
  }

  /** What one of the heroes round the fire is known for. */
  private art(g: Guard, x: number, z: number): void {
    const { swarm, cues, time } = this.host;
    const { art, value = 0, wide, lives, root = 0, chill = 0, shove = 0, mends = 0, heals = 0 } = g.way;
    cues?.emit("raidArt", g.x, g.z, wide, HERO_IDS.indexOf(g.id));
    cues?.emit(art, x, z, wide, art === "colossalDie" ? 1 + Math.floor(this.rng() * 6) : value);
    const amount = lives * this.worth;
    this.as(guardBooked(g.id), () =>
      swarm.forEachAliveInRadius(x, z, wide, (i) => {
        if (root > 0) swarm.root(i, time.value + root);
        if (chill > 0) swarm.chill(i, time.value + chill);
        if (shove > 0) swarm.shove(i, x, z, shove);
        swarm.damage(i, amount, x, z);
      }),
    );
    if (mends > 0 && g.post >= 0) this.places[g.post].mend(g.post === FIRE ? mends * HEARTH.mended : mends);
    if (heals > 0) this.heal(heals);
  }

  /** What `act` does is `id`'s doing, for the damage table. */
  private as(id: string, act: () => void): void {
    const { swarm } = this.host;
    const { sourceKind, source } = swarm;
    swarm.sourceKind = "raid";
    swarm.source = id;
    act();
    swarm.sourceKind = sourceKind;
    swarm.source = source;
  }

  /** Beside the fire the hero gets well again. */
  private warm(dt: number): void {
    const { hero } = this.host;
    const { x, z } = hero.position;
    if (Math.hypot(x, z) < HEARTH.warm && hero.hp < hero.maxHp) hero.heal(hero.maxHp * HEARTH.mends * dt);
  }

  /** Before the enemies move: places and heroes stand in their way, as the soldiers do. */
  stand(b: Blockers): void {
    this.own = b.count;
    if (this.phase !== "night") return;
    for (const p of this.places) {
      p.body = p.stands && b.count < b.bodies.length ? b.count++ : -1;
      if (p.body < 0) continue;
      const { x, z, radius } = p;
      Object.assign(b.bodies[p.body], { x, z, radius, weight: 2, cameX: 0, cameZ: 0, backX: 0, backZ: 0 });
    }
    this.guards.stand(b);
  }

  /** …and after that: what those who touch them have done. */
  suffer(b: Blockers): void {
    if (this.phase === "night") {
      for (const p of this.places) {
        const pressure = p.body < 0 ? 0 : b.pressure[p.body];
        if (pressure > 0) p.hurt(pressure * this.dt);
      }
      this.guards.suffer(b, this.dt);
    }
    b.count = this.own;
  }

  /** A blow has taken `share` off a place. */
  private struck(p: Place, share: number): void {
    if (this.phase !== "night") return;
    const now = this.host.time.value;
    p.struckAt = now;
    p.hp = Math.max(0, p.hp - share * this.hurt);
    if (p.hp > 0) return;
    if (p === this.fire) this.goOut(now);
    else this.fall(p, now);
  }

  private fall(p: Place, now: number): void {
    const which = this.posts.indexOf(p);
    p.ready = 0;
    p.lostAt = now;
    p.beside = false;
    this.host.cues?.emit("raidFalls", p.x, p.z, 0, which);
    // Whoever came for it goes on to whatever is nearest, or to the fire.
    const left = this.posts
      .filter((q) => q.stands)
      .toSorted((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    const next = left.length > 0 ? this.posts.indexOf(left[0]) : FIRE;
    for (const [uid, goal] of this.goals)
      if (goal === which) this.goals.set(uid, this.rng() < 0.5 ? FIRE : next);
  }

  /** The hero has fallen, and nobody else can help: the fire takes them in, for as long as it burns. */
  private carry(): void {
    if (this.phase !== "night") return;
    const { hero, swarm, cues, time } = this.host;
    this.carried++;
    hero.hp = Math.round(hero.maxHp * HEARTH.back);
    hero.extinguish();
    this.fire.hp = Math.max(0, this.fire.hp - HEARTH.carries);
    if (this.fire.hp <= 0) {
      this.goOut(time.value);
      return;
    }
    cues?.emit("raidCarried", hero.position.x, hero.position.z, HEARTH.body + 2.5);
    this.sweep = true;
    hero.position.set(0, 0, HEARTH.body + 0.9);
    hero.spare(time.value + HEARTH.safe);
    swarm.forEachAliveInRadius(0, 0, 4, (i) => swarm.shove(i, 0, 0, HEARTH.shove));
  }

  private goOut(now: number): void {
    if (this.phase !== "night") return;
    this.fire.hp = 0;
    this.phase = "out";
    this.endsAt = now + ENDING.out;
    this.host.hero.spare(Infinity);
    this.host.cues?.emit("raidOut", 0, 0);
  }

  private dawn(now: number): void {
    const { swarm, hazards, hero, cues } = this.host;
    this.phase = "dawn";
    this.endsAt = now + ENDING.dawn;
    this.coming = [];
    hazards.clear();
    hero.spare(Infinity);
    swarm.crumble(true);
    cues?.emit("raidDawn", 0, 0);
  }

  /** Nobody of ours walks into what stands there, nor out of the camp. */
  confine(): void {
    if (!this.on) return;
    const { hero, army } = this.host;
    this.keepIn(hero.position, HERO);
    for (const s of army.list) if (s.alive) this.keepIn(s.position, MAN);
    for (const g of this.guards.list) this.keepIn(g, MAN);
  }

  private keepIn(at: { x: number; z: number }, body: number): void {
    const { bounds } = RAID;
    for (const p of this.places) {
      if (!p.there) continue;
      const dx = at.x - p.x;
      const dz = at.z - p.z;
      const d = Math.hypot(dx, dz);
      const keep = p.radius + body;
      if (d >= keep) continue;
      at.x = p.x + (d > 1e-3 ? (dx / d) * keep : 0);
      at.z = p.z + (d > 1e-3 ? (dz / d) * keep : keep);
    }
    const out = Math.hypot(at.x / bounds.x, at.z / bounds.z);
    if (out <= 1) return;
    at.x /= out;
    at.z /= out;
  }

  /** For whoever plays by themselves: where the hero is needed most. */
  lure(): { x: number; z: number } {
    const need = (p: Place) => (p.stands ? p.round * (p === this.fire ? 1.4 : 1) * (1.5 - 0.5 * p.hp) : 0);
    let best = this.fire;
    for (const p of this.posts) if (need(p) > need(best)) best = p;
    if (best === this.fire) return { x: 0, z: 2.2 };
    const d = Math.hypot(best.x, best.z) || 1;
    return { x: best.x * (1 - 1.5 / d), z: best.z * (1 - 1.5 / d) };
  }

  record(seconds: number): RaidRecord | undefined {
    if (!this.on) return undefined;
    const { card, fire, carried } = this;
    return {
      grade: card.grade,
      lands: card.lands,
      guards: card.guards.length,
      posts: Object.keys(card.posts).length,
      watch: this.watch + 1,
      won: this.morning,
      stood: this.posts.filter((p) => p.stands).map(({ id }) => id!),
      fire: fire.hp,
      carried,
      felled: this.broken,
      seconds,
    };
  }

  /** Whom or what enemy `i` strikes at (null: the hero; the great ones come for nobody else). */
  readonly sees = (i: number): { x: number; z: number } | null => {
    const { swarm } = this.host;
    return this.phase === "night" && !swarm.named[i] && this.after[i] === swarm.uid[i] ? this.prey[i] : null;
  };

  /** …and that is where it goes. */
  private readonly toward = (i: number, way: Heading): void => {
    const to = this.sees(i);
    if (!to) return;
    const { swarm } = this.host;
    const dx = to.x - swarm.x[i];
    const dz = to.z - swarm.z[i];
    const far = Math.hypot(dx, dz) || 1;
    way.x = dx / far;
    way.z = dz / far;
  };
}
