import { ARMY } from "../../content/army";
import {
  ARENA,
  ARMY_PRIZES,
  BEAST,
  BEASTS,
  CHAMPION,
  CHAMPION_NAME,
  FAVOUR,
  GIFT,
  GIFT_IDS,
  GIFTS,
  Lineup,
  PRIZE,
  PRIZE_IDS,
  PRIZES,
  REFLECTION_NAME,
  TIERS,
  VOW,
  type Champion,
  type PrizeId,
  type VowId,
} from "../../content/arena";
import { ENEMIES, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { HEROES, type HeroId } from "../../content/heroes";
import type { ScriptedId } from "../../content/stageEnemies";
import type { WeaponId } from "../../content/upgrades";
import { defaultRng, deriveSeed, seededRng, shuffled, type Rng } from "../../util/rng";
import { BossRing, HERO_EDGE, type RingHost } from "../BossRing";
import type { BossContext } from "../enemies/bosses";
import type { DraftKind } from "../progression";
import { ChampionBrain, type MirrorFloor } from "./ChampionBrain";
import { Crowd, type Gift } from "./Crowd";

/** What a run in the ring sets out with. */
export interface ArenaCard {
  /** 自縛: what the hero has taken upon themselves. */
  vows: readonly VowId[];
  /** Who won here last (null: nobody yet; the hero meets the reflection of what they are today). */
  champion: Champion | null;
}

/** What the arena needs of the run; the session hands it over. */
export interface ArenaHost extends RingHost {
  readonly time: { readonly value: number };
  announce(text: string): void;
  /** Queue a draft; it opens at the end of the step. */
  draft(kind: DraftKind): void;
  /** The hero rises `n` levels at once. */
  rise(n: number): void;
  /** Somebody of the army could still gain a star. */
  promotes(): boolean;
  /** The hero's max HP grows by `share`. */
  feast(share: number): void;
  /** The hero strikes and walks faster for a while. */
  hasten(seconds: number, cooldownMul: number, speedMul: number): void;
  /** Whatever lies on the floor comes flying to the hero. */
  gather(): void;
  /** The shades are delighted with the hero. */
  cheered(): void;
  /** The hero's weapons, the one that has dealt the most damage first. */
  weapons(): WeaponId[];
}

/** One of the two (or the last one) waiting before a round. */
export interface Gate {
  /** Who stands there (nobody: the hero's own reflection). */
  readonly foes: readonly ScriptedId[];
  readonly prize: PrizeId | null;
  /** Where they stand, and the plate before them. */
  readonly x: number;
  readonly z: number;
  readonly plateX: number;
  readonly plateZ: number;
  /** How far the hero has decided for it (0–1), and whether standing there counts yet. */
  share: number;
  armed: boolean;
}

/** A round as it was fought: who came (nobody: the hero's own reflection), and for what. */
export interface Bout {
  readonly foes: readonly ScriptedId[];
  readonly prize: PrizeId | null;
}

/** How a run in the ring went, for the camp. */
export interface ArenaRecord {
  /** Rounds won. */
  rounds: number;
  /** Seconds fought (the breathers do not count). */
  seconds: number;
  vows: readonly VowId[];
  /** How often the shades were delighted. */
  cheers: number;
  /** Whom the hero fell to (null: nobody). */
  fell: readonly EnemyId[] | null;
  /** The last round was reached: somebody came to challenge whoever holds the ring. */
  challenged: boolean;
  /** What the hero fought with, the best first. */
  arms: readonly WeaponId[];
}

/** none: no such run; rest: a round is over; gates: the next two wait; fight; done: nobody is left to beat. */
export type ArenaPhase = "none" | "rest" | "gates" | "fight" | "done";

/**
 * 鏡中擂台: ten rounds on a floor that is a mirror. The whole run is fought in here: the session hands it
 * every step, and there is no field, no crowd and no experience; the hero rises by winning. Simulation
 * only; render/ArenaView draws it.
 */
export class Arena extends BossRing implements MirrorFloor {
  phase: ArenaPhase = "none";
  /** The round being fought, or the next one to be (from 1). */
  round = 1;
  /** Seconds fought so far. */
  seconds = 0;
  readonly crowd = new Crowd();
  /** Who waits, while they do. */
  readonly gates: Gate[] = [];
  /** When they rose (shared clock). */
  gatesAt = 0;
  /** Every round so far, the one being fought last. */
  readonly path: Bout[] = [];
  /** The prize of the round being fought. */
  prize: PrizeId | null = null;
  vows: ReadonlySet<VowId> = new Set();
  champion: Champion | null = null;
  /** The last one, while he fights. */
  last: ChampionBrain | null = null;
  /** The riders they let in when they are bored: one kind a run. */
  beast: EnemyId = BEASTS[0];
  /** Are the looks of these there yet? (The page asks for them as soon as it is known who comes.) */
  ready: (ids: readonly EnemyId[]) => boolean = () => true;

  protected readonly ctx: BossContext;
  private seed = 0;
  private rng: Rng = defaultRng;
  private lineup = new Lineup(0);
  private startedAt = 0;
  private payAt = 0;
  private paid = false;
  private challenged = false;
  /** All the HP of the round's opponents, and how much of it was left when the shades looked last. */
  private whole = 1;
  private seen = 0;
  private hpSeen = 0;

  constructor(private readonly host: ArenaHost) {
    super(host, ARENA.radius);
    this.ctx = {
      swarm: host.swarm,
      hazards: host.hazards,
      effects: host.effects,
      rng: () => this.rng(),
      dt: 0,
      now: 0,
      hx: 0,
      hz: 0,
      baseHp: 0,
      announce: (text) => host.announce(text),
    };
    this.crowd.onCheer = () => this.cheer();
    this.crowd.onBoo = () => this.boo();
  }

  /** This run is one. */
  get inside(): boolean {
    return this.phase !== "none";
  }

  get fighting(): boolean {
    return this.phase === "fight";
  }

  get commonHp(): number {
    return ARENA.hp[this.round - 1] ?? ARENA.hp.at(-1)!;
  }

  /** Rounds won. */
  get won(): number {
    return this.phase === "done" ? ARENA.rounds : this.round - 1;
  }

  /** 斷藥. */
  get healMul(): number {
    return this.vows.has("dry") ? VOW.healMul : 1;
  }

  /** 孤身: nobody comes along. */
  get alone(): boolean {
    return this.vows.has("alone");
  }

  /** Whom the last round is against, and with what. */
  get holder(): { hero: HeroId | null; arms: readonly WeaponId[]; held: number } {
    const { champion } = this;
    return champion ?? { hero: null, arms: this.host.weapons().slice(0, CHAMPION.arms), held: 0 };
  }

  /** His name. */
  get holderName(): string {
    const { champion } = this;
    return champion ? `${CHAMPION_NAME}　${HEROES[champion.hero].name}` : REFLECTION_NAME;
  }

  /** Everybody who may be needed next. */
  get coming(): EnemyId[] {
    if (!this.inside || this.phase === "done") return [];
    const next = this.phase === "fight" ? this.round + 1 : this.round;
    const foes = next <= ARENA.rounds ? this.lineup.offer(next).flat() : [];
    return [...new Set<EnemyId>([...foes, this.beast])];
  }

  /** The one whose plate the hero stands nearest to, within reach of an eye. */
  get faced(): Gate | null {
    const { x, z } = this.host.hero.position;
    let best: Gate | null = null;
    let least: number = ARENA.gate.x;
    for (const g of this.gates) {
      const d = Math.hypot(g.plateX - x, g.plateZ - z);
      if (d >= least) continue;
      least = d;
      best = g;
    }
    return best;
  }

  /** Seconds until one steps forward by himself (0: nobody waits). */
  get patience(): number {
    if (this.phase !== "gates") return 0;
    return Math.max(0, this.gatesAt + ARENA.gate.patience - this.host.time.value);
  }

  /** The name of the last one, and of his images (they are not told apart by it). */
  nameOf(uid: number): string | null {
    return this.last?.bodies.some((b) => b.uid === uid) ? this.holderName : null;
  }

  /** How it went (undefined: this run was none). */
  record(dead: boolean): ArenaRecord | undefined {
    if (!this.inside) return undefined;
    const { swarm } = this.host;
    const up = this.bosses.map((uid) => swarm.indexOf(uid)).filter((i) => i >= 0 && swarm.isAlive(i));
    const kinds = Object.keys(ENEMY_INDEX) as EnemyId[];
    return {
      rounds: this.won,
      seconds: this.seconds,
      vows: [...this.vows],
      cheers: this.crowd.cheers,
      fell: dead && this.fighting ? up.map((i) => kinds[swarm.kind[i]]) : null,
      challenged: this.challenged,
      arms: this.host.weapons().slice(0, CHAMPION.arms),
    };
  }

  /** A new run: in the ring with `card`, or an ordinary one (null). */
  reset(seed: number, card: ArenaCard | null): void {
    const { hazards, hero } = this.host;
    this.phase = "none";
    this.lift();
    this.crowd.reset();
    this.gates.length = this.path.length = this.bosses.length = this.brains.length = 0;
    this.last = null;
    this.round = 1;
    this.seconds = 0;
    this.prize = null;
    this.challenged = false;
    if (hazards.bounds === this) hazards.bounds = null;
    hazards.onMiss = null;
    this.vows = new Set(card?.vows);
    this.champion = card?.champion ?? null;
    this.ai.renew();
    if (!card) return;
    this.seed = seed;
    this.rng = seededRng(deriveSeed(seed, "arena"));
    this.lineup = new Lineup(seed);
    this.beast = BEASTS[Math.floor(this.rng() * BEASTS.length)];
    this.x = this.z = 0;
    hero.position.x = ARENA.start.x;
    hero.position.z = ARENA.start.z;
    hazards.bounds = this;
    hazards.onMiss = {
      within: FAVOUR.hair,
      tell: () => {
        if (this.fighting && this.crowd.hair(this.host.time.value))
          this.host.cues?.emit("arenaHair", hero.position.x, hero.position.z);
      },
    };
    this.phase = "rest";
    this.payAt = 0;
    this.paid = false;
  }

  /** The floor as it is between two rounds: whole, and lit. */
  private lift(): void {
    this.radius = ARENA.radius;
    this.host.swarm.veil = 0;
  }

  update(dt: number, now: number, hx: number, hz: number): void {
    const c = this.ctx;
    c.dt = dt;
    c.now = now;
    c.hx = hx;
    c.hz = hz;
    c.baseHp = this.commonHp;
    if (this.phase === "rest") this.rest(now);
    else if (this.phase === "gates") this.wait(dt, now, hx, hz);
    else if (this.phase === "fight") this.fight(dt, now, hx, hz);
    for (const g of this.crowd.gifts)
      if (g.lands > now - dt && g.lands <= now)
        this.host.cues?.emit("arenaGift", g.x, g.z, 0, GIFT_IDS.indexOf(g.id));
    for (const gift of this.crowd.take(now, hx, hz)) this.take(gift, now);
  }

  /** The rewards, and then whoever may come next. */
  private rest(now: number): void {
    if (now < this.payAt) return;
    if (!this.paid) {
      this.paid = true;
      this.host.rise(this.round === 1 ? ARENA.opening : ARENA.levels);
      if (this.prize) this.give(this.prize);
      this.prize = null;
      return;
    }
    if (this.ready(this.coming)) this.open(now);
  }

  /** 彩頭. */
  private give(prize: PrizeId): void {
    const { host } = this;
    if (prize === "skill" || prize === "recruit")
      for (let k = 0; k < PRIZE.drafts; k++) host.draft(prize === "skill" ? "upgrade" : "recruit");
    else if (prize === "chest") host.draft("chest");
    else if (prize === "star") host.draft("promote");
    else if (prize === "feast") {
      host.feast(PRIZE.life);
      host.hero.heal(host.hero.maxHp);
    } else this.crowd.fame++;
  }

  /** What may be won this time: two different things, nothing that is of no use to this hero. */
  private prizes(): PrizeId[] {
    const rng = seededRng(deriveSeed(this.seed, `prize ${this.round}`));
    const fit = PRIZE_IDS.filter(
      (id) =>
        !(this.alone && ARMY_PRIZES.has(id)) &&
        !(id === "star" && !this.host.promotes()) &&
        !(id === "fame" && this.crowd.fame > 1),
    );
    return shuffled(fit, rng).slice(0, 2);
  }

  /** They rise out of the mirror. */
  private open(now: number): void {
    const { hero, cues } = this.host;
    const { gate } = ARENA;
    this.phase = "gates";
    this.gatesAt = now;
    const offers = this.lineup.offer(this.round);
    const prizes = this.prizes();
    offers.forEach((foes, k) => {
      const lone = offers.length === 1;
      const x = this.x + (lone ? 0 : (k === 0 ? -1 : 1) * gate.x);
      const z = this.z + (lone ? gate.last : gate.z);
      const [plateX, plateZ] = [x, z + gate.before];
      const { x: hx, z: hz } = hero.position;
      this.gates.push({
        foes,
        prize: lone ? null : prizes[k],
        x,
        z,
        plateX,
        plateZ,
        share: 0,
        // Whoever stands there already has picked nobody.
        armed: Math.hypot(plateX - hx, plateZ - hz) > gate.plate,
      });
      cues?.emit("arenaRise", x, z, 0, this.round);
    });
  }

  /** The hero looks them over, and walks up to one of them. */
  private wait(dt: number, now: number, hx: number, hz: number): void {
    const { gate } = ARENA;
    let called: Gate | undefined;
    for (const g of this.gates) {
      const on = Math.hypot(g.plateX - hx, g.plateZ - hz) <= gate.plate;
      if (!on) g.armed = true;
      g.share = Math.min(1, Math.max(0, g.share + (on && g.armed ? dt : -2 * dt) / gate.fill));
      if (g.share >= 1) called = g;
    }
    if (!called && this.patience <= 0) called = this.nearest(hx, hz);
    if (called && now >= this.gatesAt + gate.rise) this.call(called, now);
  }

  private nearest(hx: number, hz: number): Gate {
    const far = (g: Gate) => Math.hypot(g.plateX - hx, g.plateZ - hz);
    return this.gates.reduce((a, b) => (far(b) < far(a) ? b : a));
  }

  /** `gate` it is: they step forward, the others sink back. */
  private call(gate: Gate, now: number): void {
    const { host, commonHp } = this;
    const left = this.gates.filter((g) => g !== gate).flatMap((g) => g.foes);
    this.lineup.pick(gate.foes, left);
    this.path.push({ foes: gate.foes, prize: gate.prize });
    this.gates.length = 0;
    this.phase = "fight";
    this.startedAt = now;
    this.overture = true;
    this.prize = gate.prize;
    this.hurt = ARENA.hurt[this.round - 1];
    this.bosses.length = this.brains.length = 0;
    host.cues?.emit("arenaCall", gate.x, gate.z, 0, this.round);
    if (gate.foes.length === 0) this.meet(gate);
    else {
      const n = gate.foes.length;
      gate.foes.forEach((id, k) => {
        const hp = commonHp * ENEMIES[id].hpMul * (n > 1 ? ARENA.pairHp : 1);
        this.addBoss(id, gate.x + (k - (n - 1) / 2) * 2 * ARENA.gate.pair, gate.z, hp);
      });
      if (this.vows.has("twins") && this.round >= VOW.twinsFrom) {
        const id = this.lineup.second(gate.foes);
        this.addBoss(id, -gate.x || ARENA.gate.x, gate.z, commonHp * ENEMIES[id].hpMul * VOW.twinHp);
      }
      host.announce(`第 ${this.round} 回合　${gate.foes.map((id) => ENEMIES[id].name).join("與")}`);
    }
    this.whole = this.left();
    this.seen = this.whole;
    this.hpSeen = host.hero.hp;
  }

  /** The hero's own reflection steps out of the floor. */
  private meet(gate: Gate): void {
    const { arms, held } = this.holder;
    this.challenged = true;
    const level = 1 + CHAMPION.hpPer * Math.min(CHAMPION.most, held);
    const hp = this.commonHp * CHAMPION.hp * level;
    this.addBoss("reflection", gate.x, gate.z, hp, (uid) => {
      this.last = new ChampionBrain(uid, arms, held, this);
      return this.last;
    });
    this.host.announce(`最後一回合　${this.holderName}`);
  }

  image(x: number, z: number): number {
    const { swarm } = this.host;
    const hp = this.commonHp * CHAMPION.hp * CHAMPION.imageHp;
    const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX.reflection, this.ctx.hx, this.ctx.hz);
    return i < 0 ? -1 : swarm.uid[i];
  }

  dismiss(uid: number): void {
    const { swarm } = this.host;
    const i = swarm.indexOf(uid);
    if (i >= 0) swarm.dismiss(i);
  }

  /** HP the round's opponents have left together. */
  private left(): number {
    const { swarm } = this.host;
    let sum = 0;
    for (const uid of this.bosses) {
      const i = swarm.indexOf(uid);
      if (i >= 0 && swarm.isAlive(i)) sum += swarm.hp[i];
    }
    return sum;
  }

  private fight(dt: number, now: number, hx: number, hz: number): void {
    const { hero, swarm } = this.host;
    this.seconds += dt;
    const since = now - this.startedAt;
    if (this.vows.has("dark")) swarm.veil = VOW.sees;
    if (this.vows.has("narrow"))
      this.radius = ARENA.radius - (ARENA.radius - VOW.least) * Math.min(1, since / VOW.shrinks);
    this.ai.update(dt, now, hx, hz, this.ctx.baseHp);
    if (since >= ARENA.overture) {
      if (this.overture) this.wake();
      this.think();
    }
    // What the shades see of it.
    const left = this.left();
    this.crowd.please((FAVOUR.blows * Math.max(0, this.seen - left)) / this.whole);
    this.seen = left;
    if (hero.hp < this.hpSeen - 1) this.crowd.hurt(now);
    this.hpSeen = hero.hp;
    if (!this.overture) this.crowd.watch(dt, now, this.close(hx, hz));
    if (!this.standing) this.clear(now);
  }

  /** The hero is at close quarters with one of them. */
  private close(hx: number, hz: number): boolean {
    const { swarm } = this.host;
    return this.bosses.some((uid) => {
      const i = swarm.indexOf(uid);
      if (i < 0 || !swarm.isAlive(i)) return false;
      const d = Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz);
      return d - swarm.kinds[swarm.kind[i]].radius <= FAVOUR.near;
    });
  }

  /** The round is won: the floor empties, the hero is mended and the fallen get up. */
  private clear(now: number): void {
    const { hero, swarm, army, hazards, cues } = this.host;
    const { round } = this;
    this.last = null;
    this.lift();
    swarm.crumble(true);
    hazards.clear();
    hero.extinguish();
    this.host.gather();
    this.crowd.please(FAVOUR.win);
    this.crowd.stir("cheer", now);
    cues?.emit("arenaWin", hero.position.x, hero.position.z, ARENA.radius, round);
    if (round >= ARENA.rounds) {
      this.phase = "done";
      return;
    }
    hero.heal((hero.maxHp - hero.hp) * ARENA.heal);
    army.raiseFallen(ARMY.reviveHp);
    this.host.announce(
      this.prize ? `第 ${round} 回合勝！彩頭：${PRIZES[this.prize].name}` : `第 ${round} 回合勝！`,
    );
    this.round++;
    this.phase = "rest";
    this.paid = false;
    this.payAt = now + ARENA.restFor;
  }

  /** One of the last one's images, or he himself, is broken. True: it leaves no body. */
  fell(uid: number, x: number, z: number): boolean {
    if (!this.last) return false;
    if (uid !== this.last.uid) {
      this.host.cues?.emit("arenaBreak", x, z);
      this.crowd.please(FAVOUR.dodge);
    }
    return true;
  }

  /** They are delighted: something comes flying in from the nearest seats. */
  private cheer(): void {
    const { hero, cues, time } = this.host;
    this.host.cheered();
    const { x: hx, z: hz } = hero.position;
    const a = this.rng() * Math.PI * 2;
    const d = GIFT.near + (GIFT.far - GIFT.near) * this.rng();
    let [x, z] = [hx + Math.cos(a) * d - this.x, hz + Math.sin(a) * d - this.z];
    const k = Math.min(1, (this.radius - HERO_EDGE - 0.6) / (Math.hypot(x, z) || 1));
    [x, z] = [x * k, z * k];
    const off = Math.hypot(x, z) || 1;
    const rim = ARENA.radius + 2;
    const from = off > 0.5 ? [(x / off) * rim, (z / off) * rim] : [0, -rim];
    const [atX, atZ] = [this.x + x, this.z + z];
    const now = time.value;
    const { id } = this.crowd.throw(now, atX, atZ, this.x + from[0], this.z + from[1], this.rng);
    cues?.emit("arenaCheer", atX, atZ, 0, GIFT_IDS.indexOf(id));
  }

  private take({ id, x, z }: Gift, now: number): void {
    const { host } = this;
    const { hero, swarm, cues } = host;
    host.announce(GIFTS[id].text);
    cues?.emit("arenaTake", x, z, 0, GIFT_IDS.indexOf(id));
    if (id === "fruit") hero.heal(hero.maxHp * GIFT.fruit);
    else if (id === "garland") hero.addShield(hero.maxHp * GIFT.garland);
    else if (id === "drum") host.hasten(GIFT.drum.seconds, GIFT.drum.cooldownMul, GIFT.drum.speedMul);
    else if (id === "cup") host.draft("upgrade");
    else
      for (const uid of this.bosses) {
        const i = swarm.indexOf(uid);
        if (i < 0 || !swarm.isAlive(i)) continue;
        swarm.chill(i, now + GIFT.net.seconds);
        swarm.expose(i, now + GIFT.net.seconds);
        cues?.emit("arenaNet", swarm.x[i], swarm.z[i], swarm.kinds[swarm.kind[i]].radius + 0.6);
      }
  }

  /** They have had enough: riders come in from across the ring. */
  private boo(): void {
    const { hero, swarm, cues } = this.host;
    const { x: hx, z: hz } = hero.position;
    const way = Math.atan2(this.z - hz, this.x - hx);
    const hp = this.commonHp * ENEMIES[this.beast].hpMul * BEAST.hp;
    for (let k = 0; k < BEAST.count; k++) {
      const a = way + (k - (BEAST.count - 1) / 2) * 0.5;
      const r = this.radius - 1;
      const [x, z] = [this.x + Math.cos(a) * r, this.z + Math.sin(a) * r];
      const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX[this.beast], hx, hz);
      if (i < 0) continue;
      this.ai.arrived(i, hx, hz);
      cues?.emit("arenaBoo", x, z);
    }
    this.host.announce("觀眾看膩了，放了騎兵進場！");
  }

  /** The tier of round `n`, for the row of rounds. */
  static tier(n: number): (typeof TIERS)[number] {
    return TIERS[n - 1];
  }
}
