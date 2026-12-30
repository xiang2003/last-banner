import type { EnemyId } from "../../content/enemies";
import {
  CREEDS,
  GENERAL,
  GENERAL_IDS,
  generalName,
  GENERALS,
  isGeneral,
  type GeneralId,
} from "../../content/generals";
import { turnToward } from "../angles";
import type { Army } from "../army/Army";
import type { Chests } from "../Chests";
import { Aftermath } from "../colossus/Aftermath";
import type { Cues } from "../cues";
import type { DamageMeter } from "../DamageMeter";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import type { Tower } from "../tower/Tower";
import { biggest, densest } from "../weapons/evolved/targeting";
import type { Hazards } from "../Hazards";
import { pirouette } from "./bladeDancer";
import { GENERAL_MOVES, type Captain } from "./generalMoves";
import { standOff } from "./standOff";

/** What the generals need of the run; the session hands it over. */
export interface GeneralsHost {
  hero: Hero;
  army: Army;
  swarm: EnemySwarm;
  cues?: Cues;
  /** What the enemies shoot, and what stands on the field. */
  hazards: Pick<Hazards, "takeShots" | "shotCount" | "frost">;
  meter: DamageMeter;
  chests: Pick<Chests, "has" | "take">;
  /** Its walls, while the army is inside. */
  tower: Pick<Tower, "inside" | "x" | "z" | "radius">;
  /** HP of a common enemy, here and now. */
  baseHp(): number;
  /** Announce something: in place of what is being announced, or (`tell`) only if nothing is. */
  announce(text: string): void;
  tell(text: string): boolean;
  /** Whoever fell at (x, z) leaves another `share` of its experience. */
  loot(x: number, z: number, kind: number, share: number): void;
}

/** A beaten mini-boss on one knee, waiting for an answer. */
export interface Offer {
  id: GeneralId;
  x: number;
  z: number;
  yaw: number;
  /** Seconds he still waits (at first a little more: while he goes down). */
  left: number;
  /** How far the hero has taken his word (0–1). */
  pledge: number;
  /** The serial of his treasure (0: there is none). */
  chest: number;
}

export type GeneralPhase = "none" | "rising" | "serving" | "down";
export type GeneralAct = "none" | "sweep" | "great";

/** Seconds each act takes from the start of its swing. */
export const GENERAL_ACTS = { none: 0, sweep: 0.72, great: 1.2 } as const;
/** How often he looks round for whom to strike (s), and how fast he turns (per second). */
const LOOK = 0.2;
const TURN = 11;
/** He sets off once he is this far from his place, and has arrived this close to it (m). */
const SET_OFF = 0.45;
const ARRIVED = 0.06;
/** Too far from the hero, he is drawn in at this many times their speed; farther than this (m), at once. */
const DRAWN_IN = 3;
const LOST = 16;
/** How near he goes to whom he strikes (m, from their edge), and from how far a great move may start. */
const ARM = 1.3;
const GREAT_FROM = 5.5;
/**
 * 降將: a stage's beaten mini-boss kneels between his treasure and the hero, who may have one of the
 * two. In service he fights at the hero's side until the run ends: he strikes what is biggest, has a
 * great move of his own, brings his creed, and can be beaten down for a while. Simulation only:
 * render/GeneralView draws him, content/generals has the numbers, ./generalMoves the great moves.
 */
export class Generals implements Captain {
  /** Whether anybody kneels at all (the balance sim can play without it). */
  enabled = true;
  offer: Offer | null = null;
  /** Who serves. */
  id: GeneralId | null = null;
  phase: GeneralPhase = "none";
  /** 1, and one more for everybody who has served before him. */
  rank = 1;
  /** What he can still take (0–1), and when he was last struck. */
  hp = 1;
  hurtAt = -Infinity;
  /** Seconds until he is up again, or ready to fight; and how many that was when he went down. */
  left = 0;
  private lies = 1;
  x = 0;
  z = 0;
  aim = Math.PI / 2;
  walking = false;
  act: GeneralAct = "none";
  actFor = 0;
  swing: 1 | -1 = 1;
  /** How high he is above the ground (m). */
  lift = 0;
  now = 0;
  readonly reach = 1;
  readonly radius = GENERAL.body;
  /** Everybody taken into service this run, in order. */
  readonly served: GeneralId[] = [];

  private readonly after: Aftermath;
  private falls = 0;
  private blows = 0;
  private nextIn = 0;
  private landed = false;
  private power = 0;
  private lookAt = 0;
  /** 引信未熄: when the last of the fallen goes off. */
  private fuseAt = 0;
  private creedAt = 0;
  private shownAt = 0;
  private heroHp = 0;
  private pressure = 0;
  private inTower = false;
  private hasPrey = false;
  private preyX = 0;
  private preyZ = 0;
  private preyRadius = 0;
  /** What is still to be told, as soon as nothing else is. */
  private unsaid = "";
  private lord = -1;
  private flight: {
    fromX: number;
    fromZ: number;
    x: number;
    z: number;
    t: number;
    seconds: number;
    high: number;
    end?: () => void;
  } | null = null;

  constructor(private readonly host: GeneralsHost) {
    this.after = new Aftermath(host, (i, ...blow) => this.hit(i, ...blow), 0.5);
  }

  get swarm(): EnemySwarm {
    return this.host.swarm;
  }

  get hero(): Hero {
    return this.host.hero;
  }

  get cues(): Cues | undefined {
    return this.host.cues;
  }

  get field(): GeneralsHost["hazards"] {
    return this.host.hazards;
  }

  /** He is on his feet, and can be struck. */
  get stands(): boolean {
    return this.phase === "serving";
  }

  /** Beaten down, how near he is to getting up again (0–1). */
  get recovered(): number {
    return 1 - Math.min(1, this.left / this.lies);
  }

  /** A new run. */
  reset(): void {
    this.offer = null;
    this.id = null;
    this.phase = "none";
    this.served.length = 0;
    this.unsaid = "";
    this.lord = -1;
    this.inTower = false;
    this.after.clock = 0;
    this.lookAt = this.fuseAt = this.creedAt = this.shownAt = 0;
    this.host.army.recall = 1;
    this.drop();
  }

  /**
   * A mini-boss has fallen at (x, z). True when he goes down on one knee instead of dying: then his body
   * is no longer the swarm's, and what he leaves belongs `beside` him.
   */
  fell(enemy: EnemyId, x: number, z: number, yaw = 0): boolean {
    if (!this.enabled || !isGeneral(enemy) || this.host.tower.inside || this.offer) return false;
    this.offer = { id: enemy, x, z, yaw, left: GENERAL.kneels + GENERAL.waits, pledge: 0, chest: 0 };
    this.throwBack(x, z);
    this.cues?.emit("generalKneel", x, z, 0, GENERAL_IDS.indexOf(enemy));
    this.unsaid = `${generalName(enemy)}降伏：站進光圈收他為將，或拿走寶箱`;
    return true;
  }

  /** To one `side` (1 or -1) of the one on his knee, as the hero sees him: out of his ring. */
  beside(side: number): { x: number; z: number } {
    const { x, z } = this.offer!;
    const dx = x - this.hero.position.x;
    const dz = z - this.hero.position.z;
    const far = (side * GENERAL.aside) / (Math.hypot(dx, dz) || 1);
    return { x: x - dz * far, z: z + dx * far };
  }

  /** The stage's last boss is here: whoever served him has a word for him. */
  meets(enemy: EnemyId, kind: number): void {
    if (!this.id || GENERALS[this.id].lord !== enemy) return;
    this.lord = kind;
    this.unsaid = `${generalName(this.id)}：「${GENERALS[this.id].line}」`;
  }

  /** The hero has gone on to another field (遠征): he comes along, whoever still kneels does not. */
  follow(): void {
    this.offer = null;
    this.drop();
    this.join();
  }

  /** A step of the run, once the hero has moved. */
  update(dt: number, now: number): void {
    this.now = now;
    const { army, tower, meter } = this.host;
    if (tower.inside !== this.inTower) {
      // Another field: he comes along, whoever was still kneeling does not.
      this.inTower = tower.inside;
      this.offer = null;
      this.drop();
      this.join();
    }
    const own = dt * army.fury;
    this.after.run(own);
    if (this.offer) this.wait(this.offer, dt);
    if (this.unsaid && this.host.tell(this.unsaid)) this.unsaid = "";
    army.recall = this.id === "deathKnight" && this.stands ? CREEDS.deathKnight.recall : 1;
    const hurt = this.hero.hp < this.heroHp - 0.5;
    this.heroHp = this.hero.hp;
    if (!this.id) return;
    if (!this.stands) {
      this.left -= dt;
      if (this.left <= 0) this.stand();
      return;
    }
    meter.tick("general", this.id, dt);
    this.walk(dt);
    this.suffer(dt);
    if (!this.stands) return;
    this.creed(hurt);
    this.fight(own);
  }

  /** The crowd touches him: with so much damage a hit (the army says so, a step later). */
  pressed(damage: number): void {
    this.pressure = damage;
  }

  /** A blow of the enemies has met him. */
  hurt(amount: number): void {
    if (!this.stands) return;
    this.hurtAt = this.now;
    const { off, least } = GENERAL.armour;
    this.lose(Math.max(amount - off, amount * least));
  }

  hit(i: number, share: number, shove = 0, fromX = this.x, fromZ = this.z): void {
    const { swarm, host } = this;
    if (!swarm.isAlive(i) || !this.id) return;
    if (shove > 0) swarm.shove(i, fromX, fromZ, shove);
    const kind = swarm.kind[i];
    const big = swarm.common(i) ? 1 : GENERAL.big;
    const grudge = kind === this.lord ? GENERAL.grudge : 1;
    if (this.id === "featheredChief") swarm.expose(i, this.now + CREEDS.featheredChief.seconds);
    this.strike(i, this.power * share * big * grudge, fromX, fromZ);
    if (this.id === "ogreMercenary" && !swarm.isAlive(i))
      host.loot(swarm.x[i], swarm.z[i], kind, CREEDS.ogreMercenary.loot);
    if (this.id === "demolitionMaster" && !swarm.isAlive(i)) this.light(swarm.x[i], swarm.z[i]);
  }

  faces(i: number, half: number): boolean {
    const { swarm } = this;
    const dx = swarm.x[i] - this.x;
    const dz = swarm.z[i] - this.z;
    if (Math.hypot(dx, dz) < GENERAL.body + swarm.kinds[swarm.kind[i]].radius + 0.2) return true;
    const off = Math.atan2(dz, dx) - this.aim;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= half;
  }

  later(delay: number, act: () => void): void {
    this.after.later(delay, act);
  }

  ring(x: number, z: number, far: number, runs: number, share: number, shove: number): void {
    this.after.ring(x, z, far, runs, share, shove);
  }

  burn(x: number, z: number, radius: number, seconds: number): void {
    this.after.burn(x, z, radius, seconds);
  }

  rush(x: number, z: number, seconds: number, high: number, end?: () => void): { x: number; z: number } {
    const { x: hx, z: hz } = this.hero.position;
    const d = Math.hypot(x - hx, z - hz);
    const k = Math.min(1, GENERAL.leash / (d || 1));
    const spot = { x: hx + (x - hx) * k, z: hz + (z - hz) * k };
    this.keepIn(spot);
    this.flight = { fromX: this.x, fromZ: this.z, ...spot, t: 0, seconds, high, end };
    return spot;
  }

  /** On his knee: the hero stands by him, takes the treasure, or does neither. */
  private wait(offer: Offer, dt: number): void {
    offer.left -= dt;
    this.aweBy(offer, dt);
    if (offer.left > GENERAL.waits) return;
    const { hero, chests } = this.host;
    const near = Math.hypot(offer.x - hero.position.x, offer.z - hero.position.z) <= GENERAL.reach;
    offer.pledge = Math.max(0, offer.pledge + (near ? dt : -dt) / GENERAL.pledge);
    if (offer.pledge >= 1) this.take(offer);
    else if (offer.left <= 0 || (offer.chest > 0 && !chests.has(offer.chest))) {
      this.offer = null;
      this.unsaid = "";
      this.cues?.emit("generalGone", offer.x, offer.z, 0, GENERAL_IDS.indexOf(offer.id));
    }
  }

  /** The common crowd dares not come near him while he kneels. */
  private aweBy({ x, z }: Offer, dt: number): void {
    const { swarm } = this.host;
    const { radius, drives } = GENERAL.awe;
    standOff(swarm, x, z, radius, drives * dt, (i) => swarm.common(i));
  }

  /** He gives his word; his treasure was the price of his life. */
  private take({ id, x, z, chest }: Offer): void {
    this.offer = null;
    this.unsaid = "";
    if (chest > 0) this.host.chests.take(chest);
    const again = this.id === id;
    if (this.id && !again) this.cues?.emit("generalGone", this.x, this.z, 0, GENERAL_IDS.indexOf(this.id));
    this.id = id;
    this.served.push(id);
    this.rank = Math.min(GENERAL.ranks, this.served.length);
    this.drop();
    this.x = x;
    this.z = z;
    this.hp = 1;
    this.falls = this.blows = 0;
    this.phase = "rising";
    this.left = GENERAL.rises;
    this.throwBack(x, z);
    this.cues?.emit("generalJoin", x, z, GENERAL.awe.radius, GENERAL_IDS.indexOf(id));
    this.host.announce(
      again
        ? `${generalName(id)}晉升：更強，也更耐打`
        : `${generalName(id)}歸順・${GENERALS[id].creed}：${GENERALS[id].text}`,
    );
  }

  /** On his feet, or on them again. */
  private stand(): void {
    if (this.phase === "down") {
      this.hp = GENERAL.down.share;
      const { x, z } = this.hero.position;
      if (Math.hypot(this.x - x, this.z - z) > LOST) this.join();
      this.cues?.emit("generalUp", this.x, this.z, 0, GENERAL_IDS.indexOf(this.id!));
    }
    this.phase = "serving";
    this.left = 0;
    this.nextIn = 0.3;
  }

  private lose(amount: number): void {
    this.hp -= amount / (GENERAL.health * this.might);
    if (this.hp > 0) return;
    this.hp = 0;
    this.phase = "down";
    const { first, more, most } = GENERAL.down;
    this.left = this.lies = Math.min(most, first + more * this.falls++);
    this.act = "none";
    this.flight = null;
    this.lift = 0;
    this.walking = false;
    this.cues?.emit("generalDown", this.x, this.z, 0, GENERAL_IDS.indexOf(this.id!));
  }

  /** What his rank makes of him. */
  private get might(): number {
    return 1 + GENERAL.promoted * (this.rank - 1);
  }

  /** The crowd presses on him; left alone, he recovers. */
  private suffer(dt: number): void {
    if (this.pressure > 0) this.lose(this.pressure * GENERAL.press * dt);
    else this.hp = Math.min(1, this.hp + (GENERAL.regen * dt) / GENERAL.health);
    this.pressure = 0;
  }

  /** What he brings besides his arm (the rest is in `update`, `hit` and the army's `recall`). */
  private creed(hurt: boolean): void {
    const { swarm, now } = this;
    if (this.id === "abyssExecutioner" && now >= this.creedAt) {
      const { below, radius, every } = CREEDS.abyssExecutioner;
      this.creedAt = now + every;
      swarm.forEachAliveInRadius(this.x, this.z, radius, (i) => {
        if (swarm.kinds[swarm.kind[i]].staggers || swarm.hp[i] > swarm.maxHp[i] * below) return;
        this.strike(i, swarm.hp[i] * 4, this.x, this.z);
        if (now < this.shownAt) return;
        this.shownAt = now + every;
        this.cues?.emit("generalExecute", swarm.x[i], swarm.z[i]);
      });
    }
    if (this.id === "bladeDancer" && now >= this.creedAt) {
      this.muster();
      if (pirouette(this, this.host.hazards)) this.creedAt = now + CREEDS.bladeDancer.every;
    }
    if (this.id !== "avenger" || !hurt || now < this.creedAt) return;
    const { every, radius, damage, shove } = CREEDS.avenger;
    const { x, z } = this.hero.position;
    this.creedAt = now + every;
    this.muster();
    swarm.forEachAliveInRadius(x, z, radius, (i) => this.hit(i, damage, shove, x, z));
    this.cues?.emit("generalAvenge", x, z, radius);
  }

  /** Go to whom he strikes, or where he waits, and never far from the hero. */
  private walk(dt: number): void {
    if (this.flight) {
      this.fly(dt * this.host.army.fury);
      return;
    }
    const { hero } = this;
    const { x: hx, z: hz } = hero.position;
    const pace = hero.speed * hero.speedMul;
    let toX = hx + (this.x < hx ? -1 : 1) * GENERAL.aside2;
    let toZ = hz - GENERAL.behind;
    if (this.hasPrey) {
      const dx = this.x - this.preyX;
      const dz = this.z - this.preyZ;
      const k = (this.preyRadius + ARM) / (Math.hypot(dx, dz) || 1);
      toX = this.preyX + dx * k;
      toZ = this.preyZ + dz * k;
    }
    const d = Math.hypot(toX - this.x, toZ - this.z);
    this.walking = this.act === "none" && d > (this.walking ? ARRIVED : SET_OFF);
    if (this.walking) {
      const step = Math.min(1, (pace * GENERAL.pace * dt) / d);
      this.x += (toX - this.x) * step;
      this.z += (toZ - this.z) * step;
    }
    const off = Math.hypot(this.x - hx, this.z - hz);
    if (off > LOST) this.join();
    else if (off > GENERAL.leash) {
      const to = Math.max(GENERAL.leash, off - pace * DRAWN_IN * dt);
      this.x = hx + ((this.x - hx) / off) * to;
      this.z = hz + ((this.z - hz) / off) * to;
      this.walking = true;
    }
    this.keepIn(this);
    if (this.act !== "none") return;
    const way = this.hasPrey ? this.bearing() : Math.atan2(toZ - this.z, toX - this.x);
    if (this.hasPrey || this.walking) this.aim = turnToward(this.aim, way, 1 - Math.exp(-dt * TURN));
  }

  private fly(dt: number): void {
    const f = this.flight!;
    f.t = Math.min(1, f.t + dt / f.seconds);
    this.x = f.fromX + (f.x - f.fromX) * f.t;
    this.z = f.fromZ + (f.z - f.fromZ) * f.t;
    this.lift = Math.sin(f.t * Math.PI) * f.high;
    if (f.t < 1) return;
    this.flight = null;
    this.lift = 0;
    f.end?.();
  }

  private fight(own: number): void {
    if (this.after.clock >= this.lookAt) {
      this.lookAt = this.after.clock + LOOK;
      this.look();
    }
    this.nextIn -= own;
    if (this.act !== "none") {
      this.actFor += own;
      if (!this.landed && this.actFor >= GENERAL.windup) {
        this.landed = true;
        this.muster();
        if (this.act === "great") GENERAL_MOVES[this.id!](this);
        else this.sweep();
      }
      if (this.actFor >= GENERAL_ACTS[this.act] && !this.flight) this.act = "none";
    }
    if (this.nextIn > 0 || this.act !== "none" || !this.hasPrey) return;
    const great = (this.blows + 1) % GENERAL.great === 0;
    const far = Math.hypot(this.preyX - this.x, this.preyZ - this.z) - this.preyRadius;
    if (far > (great ? GREAT_FROM : GENERAL.sweep.reach - 0.4)) return;
    this.nextIn = GENERAL.every;
    this.blows++;
    this.act = great ? "great" : "sweep";
    this.actFor = 0;
    this.landed = false;
    this.swing = this.swing === 1 ? -1 : 1;
    this.aim = this.bearing();
  }

  /** What a blow of share 1 is worth now. */
  private muster(): void {
    this.power = this.host.baseHp() * GENERAL.damage * this.might * this.host.army.damageMul;
  }

  /** The biggest elite or boss near the hero, else the thickest part of the crowd. */
  private look(): void {
    const { swarm } = this;
    const { x, z } = this.hero.position;
    let i = biggest(swarm, x, z, GENERAL.sight);
    if (i < 0) i = densest(swarm, x, z, GENERAL.sight - 1.5);
    this.hasPrey = i >= 0;
    if (i < 0) return;
    this.preyX = swarm.x[i];
    this.preyZ = swarm.z[i];
    this.preyRadius = swarm.kinds[swarm.kind[i]].radius;
  }

  private sweep(): void {
    const { reach, half, shove } = GENERAL.sweep;
    const { x, z, swarm } = this;
    swarm.forEachAliveInRadius(x, z, reach + 0.6, (i) => {
      const edge = Math.hypot(swarm.x[i] - x, swarm.z[i] - z) - swarm.kinds[swarm.kind[i]].radius;
      if (edge <= reach && this.faces(i, half)) this.hit(i, 1, shove);
    });
    const way = Math.atan2(Math.sin(this.aim), Math.cos(this.aim));
    this.cues?.emit("generalSweep", x, z, reach, way + (this.swing < 0 ? Math.PI * 2 : 0));
  }

  /** 引信未熄: one he has felled goes off, one after another; whom that fells, nothing follows. */
  private light(x: number, z: number): void {
    const { fuse, apart, most, radius, damage, shove } = CREEDS.demolitionMaster;
    const { swarm, after } = this;
    const at = Math.max(after.clock + fuse, this.fuseAt + apart);
    if (at > after.clock + most) return;
    this.fuseAt = at;
    this.later(at - after.clock, () => {
      this.cues?.emit("generalStamp", x, z, radius);
      swarm.forEachAliveInRadius(x, z, radius, (i) => {
        swarm.shove(i, x, z, shove);
        this.strike(i, this.power * damage, x, z);
      });
    });
  }

  private strike(i: number, amount: number, fromX: number, fromZ: number): void {
    const { swarm, army } = this.host;
    swarm.sourceKind = "general";
    swarm.source = this.id!;
    if (swarm.damage(i, amount, fromX, fromZ)) army.kills++;
    swarm.sourceKind = "weapon";
    swarm.source = "";
  }

  /** Be at the hero's side at once. */
  private join(): void {
    const { x, z } = this.hero.position;
    this.x = x + GENERAL.aside2;
    this.z = z - GENERAL.behind;
    this.hasPrey = false;
    this.keepIn(this);
  }

  /** Inside 通天塔 he stays on the floor. */
  private keepIn(p: { x: number; z: number }): void {
    const { tower } = this.host;
    if (!tower.inside) return;
    const most = Math.max(0, tower.radius - GENERAL.body);
    const d = Math.hypot(p.x - tower.x, p.z - tower.z);
    if (d <= most) return;
    p.x = tower.x + ((p.x - tower.x) / d) * most;
    p.z = tower.z + ((p.z - tower.z) / d) * most;
  }

  private bearing(): number {
    return Math.atan2(this.preyZ - this.z, this.preyX - this.x);
  }

  private throwBack(x: number, z: number): void {
    const { swarm } = this.host;
    const { radius, shove } = GENERAL.awe;
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      if (swarm.common(i)) swarm.shove(i, x, z, shove);
    });
  }

  private drop(): void {
    this.after.clear();
    this.flight = null;
    this.lift = 0;
    this.act = "none";
    this.walking = false;
    this.hasPrey = false;
    this.nextIn = 0;
  }
}
