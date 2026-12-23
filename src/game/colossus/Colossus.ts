import { ARMY, SOLDIERS, type FactionId } from "../../content/army";
import { BLOWS, COLOSSI, COLOSSUS, COLOSSUS_IDS, strengthOf } from "../../content/colossi";
import { turnToward } from "../angles";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import type { DamageMeter } from "../DamageMeter";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import type { Tower } from "../tower/Tower";
import { biggest, densest } from "../weapons/evolved/targeting";
import { GroundZones } from "../weapons/zones";
import { GREAT_MOVES, type Giant } from "./greatMoves";

/** What the colossus needs of the run; the session hands it over. */
export interface ColossusHost {
  hero: Hero;
  army: Army;
  swarm: EnemySwarm;
  cues?: Cues;
  meter: DamageMeter;
  /** Its walls, while the army is inside. */
  tower: Pick<Tower, "inside" | "x" | "z" | "radius">;
  /** HP of a common enemy, here and now. */
  baseHp(): number;
  /** The run is on: nothing is being chosen, and it is neither won nor lost. */
  playing(): boolean;
  /** Announce something. False when something else is being announced: try again later. */
  tell(text: string): boolean;
}

/** none: the soldiers are themselves; rising: they are flying together; standing: it fights. */
export type ColossusPhase = "none" | "rising" | "standing";
export type ColossusAct = "none" | "sweep" | "great";

/** Seconds each act takes from the start of its swing (the blow lands after COLOSSUS.windup). */
export const ACT_SECONDS = { none: 0, sweep: 0.85, great: 1.15 } as const;
/** How often it looks round for whom to strike (s). */
const LOOK = 0.2;
/** How fast it turns (per second). */
const TURN = 9;
/** Seconds between two ticks of the ground its breath has set on fire. */
const BURN_TICK = 0.5;
/** It sets off once it is this far from its place, and has arrived this close to it (m). */
const SET_OFF = 0.5;
const ARRIVED = 0.05;
/** Too far from the hero, it is drawn in at this many times their speed. */
const DRAWN_IN = 4;
/** An enemy this near the hero is thrown back from the hero, not from the giant behind (m). */
const NEAR_HERO = 3;

const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));

interface Ring {
  x: number;
  z: number;
  far: number;
  runs: number;
  /** Seconds it has run. */
  t: number;
  share: number;
  shove: number;
  /** Whom it has struck: the push must not carry anybody along with it, blow after blow. */
  struck: Set<number>;
}

/**
 * 萬軍化身: 軍勢 fills from what the soldiers do; when it is full the player may call the whole army
 * together into one giant. It walks with the hero, sweeps the crowd aside and lands a great move
 * every third blow, until its time is up and the soldiers step out of it again. Simulation only:
 * render/ColossusView draws it, content/colossi has the numbers, ./greatMoves what each faction's does.
 */
export class Colossus implements Giant {
  /** Whether armies can do this at all (the balance sim can play without it). */
  enabled = true;
  /** 軍勢 (0–1). */
  gauge: number = COLOSSUS.start;
  phase: ColossusPhase = "none";
  /** Seconds until it has risen (rising), or until it bursts (standing). */
  left = 0;
  /** Whose it is, or was the last time. */
  faction: FactionId = "kingdom";
  x = 0;
  z = 0;
  aim = -Math.PI / 2;
  /** Its height next to a soldier's, and the radius of its body (enemies cannot walk through it). */
  size: number = COLOSSUS.size[0];
  radius: number = COLOSSUS.radius;
  walking = false;
  /** What it is doing, for how long (s, its own time), and which way this sweep goes. */
  act: ColossusAct = "none";
  actFor = 0;
  swing: 1 | -1 = 1;
  /** How high it is above the ground (m), while it leaps. */
  lift = 0;
  now = 0;
  /** The faction of every one called this run, in order. */
  readonly called: FactionId[] = [];

  /** Of what has been earned, what the limit on how fast it fills still holds back. */
  private reserve = 0;
  /** HP the soldiers have taken off since the last step, and their kills until then. */
  private fed = 0;
  private kills = 0;
  private told = false;
  /** Those who lay on the ground when it was called: they rise in it, but lend it no strength. */
  private readonly carried = new Set<number>();
  /** Its own time (s): it runs faster while the soldiers are in a fury (靜默). */
  private clock = 0;
  private nextIn = 0;
  private landed = false;
  private blows = 0;
  /** What a blow of share 1 takes off, and whether the one landing now is a spell. */
  private power = 0;
  private spell = false;
  /** Whom it is after: where, and until when it need not look again (its own time). */
  private preyX = 0;
  private preyZ = 0;
  private hasPrey = false;
  private lookAt = 0;
  private inTower = false;
  private readonly pending: { at: number; act: () => void }[] = [];
  private readonly rings: Ring[] = [];
  private readonly fires = new GroundZones(12);
  private burnAt = 0;
  private flight: { fromX: number; fromZ: number; x: number; z: number; t: number; end: () => void } | null =
    null;

  constructor(private readonly host: ColossusHost) {}

  get swarm(): EnemySwarm {
    return this.host.swarm;
  }

  get hero(): Hero {
    return this.host.hero;
  }

  get cues(): Cues | undefined {
    return this.host.cues;
  }

  get reach(): number {
    return 0.75 + this.size / 12;
  }

  /** The army is one giant now. */
  get stands(): boolean {
    return this.phase !== "none";
  }

  /** There are soldiers enough for it, or it is there (the button shows). */
  get possible(): boolean {
    return this.enabled && (this.stands || this.host.army.living >= COLOSSUS.soldiers);
  }

  get ready(): boolean {
    return this.phase === "none" && this.gauge >= 1 && this.possible && this.host.hero.alive;
  }

  /** Whose colossus this army becomes: that of the faction most of it is of, then of the most stars. */
  get next(): FactionId {
    const { army } = this.host;
    let best = army.heroEmblem;
    let most = 0;
    for (const id of COLOSSUS_IDS) {
      let score = 0;
      for (const s of army.list) if (SOLDIERS[s.type].faction === id) score += 100 + s.star;
      // The hero's own emblem settles a tie.
      if (id === army.heroEmblem) score += 0.5;
      if (score <= most) continue;
      most = score;
      best = id;
    }
    return best;
  }

  /** A new run. */
  reset(): void {
    this.gauge = COLOSSUS.start;
    this.phase = "none";
    this.act = "none";
    this.left = 0;
    this.lift = 0;
    this.reserve = 0;
    this.fed = 0;
    this.kills = 0;
    this.told = false;
    this.called.length = 0;
    this.carried.clear();
    this.clock = 0;
    this.lookAt = 0;
    this.inTower = false;
    this.drop();
  }

  /** The soldiers have taken `amount` HP off the enemies. */
  feed(amount: number): void {
    this.fed += amount;
  }

  /** Call the army together. False when it is not the time for it. */
  call(): boolean {
    if (!this.ready || !this.host.playing()) return false;
    const { hero, army, cues } = this.host;
    const { x: hx, z: hz } = hero.position;
    this.faction = this.next;
    this.called.push(this.faction);
    this.gauge = this.reserve = 0;
    this.phase = "rising";
    this.left = COLOSSUS.rise;
    this.act = "none";
    this.blows = 0;
    this.nextIn = 0;
    this.lookAt = 0;
    this.hasPrey = false;
    this.join();
    this.carried.clear();
    for (const s of army.list) {
      if (s.alive) this.streak(s.position.x, s.position.z, this.x, this.z);
      else this.carried.add(s.uid);
    }
    this.grow();
    army.gather(this);
    cues?.emit("colossusCall", hx, hz, 0, COLOSSUS_IDS.indexOf(this.faction));
    return true;
  }

  /** It bursts into light, and the soldiers step out of it round the hero. */
  end(): void {
    if (this.phase === "none") return;
    const { hero, army, cues } = this.host;
    const { x: hx, z: hz } = hero.position;
    this.phase = "none";
    this.act = "none";
    this.left = 0;
    this.lift = 0;
    this.flight = null;
    army.release(hx, hz);
    for (const s of army.list) this.streak(this.x, this.z, s.position.x, s.position.z);
    this.throwBack();
    cues?.emit("colossusFall", this.x, this.z, COLOSSUS.burst.radius, COLOSSUS_IDS.indexOf(this.faction));
  }

  /** A step of the run, before the army's own. */
  update(dt: number, now: number): void {
    if (!this.enabled) return;
    this.now = now;
    const { army, tower, meter } = this.host;
    if (tower.inside !== this.inTower) {
      // On another field now: what it had going on the last one stays behind.
      this.inTower = tower.inside;
      this.drop();
      this.join();
    }
    const own = this.stands ? dt * army.fury : dt;
    this.clock += own;
    this.runOut(own);
    if (this.phase === "none") {
      this.fill(dt);
      return;
    }
    this.fed = 0;
    this.kills = army.kills;
    this.left -= dt;
    this.walk(dt);
    if (this.phase === "rising") {
      if (this.left > 0) return;
      this.phase = "standing";
      this.left += COLOSSUS.seconds;
      this.throwBack();
      const whose = COLOSSUS_IDS.indexOf(this.faction);
      this.cues?.emit("colossusRise", this.x, this.z, COLOSSUS.burst.radius, whose);
      return;
    }
    meter.tick("colossus", this.faction, dt);
    // Its time is up, or (the last of the soldiers has fallen) there is nothing left of it.
    if ((this.left <= 0 && !this.flight) || army.living === 0) {
      this.end();
      return;
    }
    this.fight(own);
  }

  hit(i: number, share: number, shove = 0, fromX?: number, fromZ?: number): void {
    const { swarm, hero, army } = this.host;
    if (!swarm.isAlive(i)) return;
    if (fromX === undefined || fromZ === undefined) {
      const { x, z } = hero.position;
      const near = Math.hypot(swarm.x[i] - x, swarm.z[i] - z) < NEAR_HERO;
      fromX = near ? x : this.x;
      fromZ = near ? z : this.z;
    }
    if (shove > 0) swarm.shove(i, fromX, fromZ, shove);
    const big = swarm.kinds[swarm.kind[i]].raisable ? 1 : BLOWS.big;
    swarm.sourceKind = "colossus";
    swarm.source = this.faction;
    swarm.damageType = this.spell ? "magic" : "physical";
    if (swarm.damage(i, this.power * share * big, fromX, fromZ)) army.kills++;
    swarm.sourceKind = "weapon";
    swarm.source = "";
    swarm.damageType = "physical";
  }

  faces(i: number, half: number): boolean {
    const { swarm } = this;
    const dx = swarm.x[i] - this.x;
    const dz = swarm.z[i] - this.z;
    // Whoever stands at its feet is struck whichever way it looks.
    if (Math.hypot(dx, dz) < this.radius + swarm.kinds[swarm.kind[i]].radius + 0.2) return true;
    const off = Math.atan2(dz, dx) - this.aim;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= half;
  }

  later(delay: number, act: () => void): void {
    this.pending.push({ at: this.clock + delay, act });
  }

  ring(x: number, z: number, far: number, runs: number, share: number, shove: number): void {
    this.rings.push({ x, z, far, runs, t: 0, share, shove, struck: new Set() });
    this.cues?.emit("colossusRing", x, z, far, runs);
  }

  burn(x: number, z: number, radius: number, seconds: number): void {
    this.fires.add(x, z, radius, this.clock + seconds);
    this.cues?.emit("colossusEmber", x, z, radius, seconds);
  }

  leap(x: number, z: number, end: () => void): void {
    const { hero } = this.host;
    const { x: hx, z: hz } = hero.position;
    const d = Math.hypot(x - hx, z - hz);
    const k = Math.min(1, BLOWS.lizard.leash / (d || 1));
    const spot = { x: hx + (x - hx) * k, z: hz + (z - hz) * k };
    this.keepIn(spot);
    this.flight = { fromX: this.x, fromZ: this.z, x: spot.x, z: spot.z, t: 0, end };
    const [dx, dz] = [spot.x - this.x, spot.z - this.z];
    this.cues?.emit("colossusLeap", this.x, this.z, Math.hypot(dx, dz), Math.atan2(dz, dx));
  }

  /** The strength of those in it: the soldiers who stood when it was called, or have joined since. */
  private get strength(): number {
    let stars = 0;
    for (const s of this.host.army.list)
      if (s.alive && !this.carried.has(s.uid)) stars += ARMY.starMul[s.star - 1];
    return strengthOf(stars);
  }

  /** Be as big as its strength makes it. */
  private grow(): void {
    const [least, most] = COLOSSUS.size;
    this.size = least + (most - least) * Math.min(1, this.strength / strengthOf(COLOSSUS.sizeAt));
    this.radius = (COLOSSUS.radius * this.size) / least;
  }

  /** 軍勢 gathers while there are soldiers enough. */
  private fill(dt: number): void {
    const { army, baseHp, tell } = this.host;
    const earned = (this.fed / baseHp()) * COLOSSUS.perHp + (army.kills - this.kills) * COLOSSUS.perKill;
    this.fed = 0;
    this.kills = army.kills;
    if (army.living < COLOSSUS.soldiers) {
      this.reserve = 0;
      return;
    }
    if (this.gauge < 1) {
      this.reserve = Math.min(COLOSSUS.reserve, this.reserve + earned);
      const gain = Math.min(this.reserve, dt / COLOSSUS.fastest);
      this.reserve -= gain;
      this.gauge = Math.min(1, this.gauge + gain);
    }
    if (this.gauge >= 1 && !this.told) this.told = tell("軍勢已滿，全軍可以合體！");
  }

  /** Be at the hero's side at once, on the far side as the camera sees it. */
  private join(): void {
    const { x, z } = this.host.hero.position;
    this.x = x;
    this.z = z - COLOSSUS.behind[0] - 0.4;
    this.aim = -Math.PI / 2;
    this.keepIn(this);
  }

  /** Go where it should stand: with the hero, on the far side as the camera sees it, toward its prey. */
  private walk(dt: number): void {
    if (this.flight) {
      this.fly(dt * this.host.army.fury);
      return;
    }
    const { hero } = this.host;
    const { x: hx, z: hz } = hero.position;
    const { aside, behind, leash, pace } = COLOSSUS;
    const toX = this.hasPrey ? this.preyX : this.x;
    const toZ = this.hasPrey ? this.preyZ : hz;
    const dx = hx + clamp(toX - hx, -aside, aside) - this.x;
    const dz = hz + clamp(toZ - hz, -behind[1], -behind[0]) - this.z;
    const d = Math.hypot(dx, dz);
    this.walking = d > (this.walking ? ARRIVED : SET_OFF);
    if (this.walking) {
      const step = Math.min(1, (hero.speed * hero.speedMul * pace * dt) / d);
      this.x += dx * step;
      this.z += dz * step;
    }
    const off = Math.hypot(this.x - hx, this.z - hz);
    if (off > leash) {
      // After a leap it may be farther out: it is drawn in quickly, not all at once.
      const to = Math.max(leash, off - hero.speed * hero.speedMul * DRAWN_IN * dt);
      this.x = hx + ((this.x - hx) / off) * to;
      this.z = hz + ((this.z - hz) / off) * to;
    }
    this.keepIn(this);
    if (this.act !== "none" || !this.hasPrey) return;
    this.aim = turnToward(this.aim, this.bearing(), 1 - Math.exp(-dt * TURN));
  }

  /** Inside 通天塔 it stays on the floor. */
  private keepIn(p: { x: number; z: number }): void {
    const { tower } = this.host;
    if (!tower.inside) return;
    const most = Math.max(0, tower.radius - this.radius);
    const d = Math.hypot(p.x - tower.x, p.z - tower.z);
    if (d <= most) return;
    p.x = tower.x + ((p.x - tower.x) / d) * most;
    p.z = tower.z + ((p.z - tower.z) / d) * most;
  }

  private bearing(): number {
    return Math.atan2(this.preyZ - this.z, this.preyX - this.x);
  }

  /** Through the air. */
  private fly(dt: number): void {
    const f = this.flight!;
    f.t = Math.min(1, f.t + dt / BLOWS.lizard.air);
    this.x = f.fromX + (f.x - f.fromX) * f.t;
    this.z = f.fromZ + (f.z - f.fromZ) * f.t;
    this.lift = Math.sin(f.t * Math.PI) * 3;
    if (f.t < 1) return;
    this.flight = null;
    this.lift = 0;
    f.end();
  }

  /** One blow after another, for as long as there is somebody to strike. */
  private fight(own: number): void {
    if (this.clock >= this.lookAt) {
      this.lookAt = this.clock + LOOK;
      this.look();
    }
    this.nextIn -= own;
    if (this.act !== "none") {
      this.actFor += own;
      if (!this.landed && this.actFor >= COLOSSUS.windup) {
        this.landed = true;
        this.strike();
      }
      if (this.actFor >= ACT_SECONDS[this.act] && !this.flight) this.act = "none";
    }
    if (this.nextIn > 0 || this.act !== "none") return;
    this.look();
    // Nobody near, or no time left for another: it waits.
    if (!this.hasPrey || this.left * this.host.army.fury <= ACT_SECONDS.great) {
      this.nextIn = 0;
      return;
    }
    this.nextIn += COLOSSUS.every;
    this.blows++;
    this.act = this.blows % COLOSSUS.great === 0 ? "great" : "sweep";
    this.actFor = 0;
    this.landed = false;
    this.swing = this.swing === 1 ? -1 : 1;
    this.aim = this.bearing();
  }

  /** The biggest elite or boss in sight, else the thickest part of the crowd. */
  private look(): void {
    const { swarm, x, z } = this;
    const range = COLOSSUS.sight * this.reach;
    let i = biggest(swarm, x, z, range);
    if (i < 0) i = densest(swarm, x, z, range);
    this.hasPrey = i >= 0;
    if (i < 0) return;
    this.preyX = swarm.x[i];
    this.preyZ = swarm.z[i];
  }

  /** The blow lands. */
  private strike(): void {
    this.power = this.host.baseHp() * BLOWS.damage * this.strength * this.host.army.damageMul;
    this.grow();
    const great = this.act === "great";
    this.spell = great && COLOSSI[this.faction].magic === true;
    if (great) GREAT_MOVES[this.faction](this);
    else this.sweep();
    this.spell = COLOSSI[this.faction].magic === true;
  }

  private sweep(): void {
    const { damage, half, shove } = BLOWS.sweep;
    const reach = BLOWS.sweep.reach * this.reach;
    this.swarm.forEachAliveInRadius(this.x, this.z, reach, (i) => {
      if (this.faces(i, half)) this.hit(i, damage, shove);
    });
    const heading = Math.atan2(Math.sin(this.aim), Math.cos(this.aim));
    const turn = this.swing < 0 ? Math.PI * 2 : 0;
    this.cues?.emit("colossusSweep", this.x, this.z, reach, heading + turn);
  }

  /** What its blows have left behind runs its course, also once it has gone. */
  private runOut(own: number): void {
    const { pending, rings, fires, swarm } = this;
    for (let k = 0; k < pending.length; k++) {
      if (this.clock < pending[k].at) continue;
      const [{ act }] = pending.splice(k--, 1);
      act();
    }
    for (let k = rings.length - 1; k >= 0; k--) {
      const r = rings[k];
      const from = (r.t / r.runs) * r.far;
      r.t = Math.min(r.runs, r.t + own);
      const to = (r.t / r.runs) * r.far;
      swarm.forEachAliveInRadius(r.x, r.z, to, (i) => {
        if (r.struck.has(swarm.uid[i]) || Math.hypot(swarm.x[i] - r.x, swarm.z[i] - r.z) < from) return;
        r.struck.add(swarm.uid[i]);
        this.hit(i, r.share, r.shove, r.x, r.z);
      });
      if (r.t >= r.runs) rings.splice(k, 1);
    }
    if (fires.count === 0 || this.clock < this.burnAt) return;
    this.burnAt = this.clock + BURN_TICK;
    fires.expire(this.clock);
    fires.forEachInside(swarm, (i) => this.hit(i, BLOWS.demon.burn * BURN_TICK, 0, swarm.x[i], swarm.z[i]));
  }

  private drop(): void {
    this.pending.length = 0;
    this.rings.length = 0;
    this.fires.clear();
    this.flight = null;
    this.lift = 0;
    this.burnAt = 0;
  }

  /** The crowd is thrown back from the hero: nobody is overrun while the soldiers go in or come out. */
  private throwBack(): void {
    const { swarm, hero } = this.host;
    const { x, z } = hero.position;
    const { radius, shove } = COLOSSUS.burst;
    swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.shove(i, x, z, shove));
  }

  private streak(x: number, z: number, toX: number, toZ: number): void {
    const [dx, dz] = [toX - x, toZ - z];
    this.cues?.emit("colossusStreak", x, z, Math.hypot(dx, dz), Math.atan2(dz, dx));
  }
}
