import { KEG, KEG_HINT, KEG_NEWS, kegDamage, kegEvery, linkMul, linkReach } from "../../content/sapper";
import { deriveSeed, seededRng, type Rng } from "../../util/rng";
import type { Soldier } from "../army/Soldier";
import type { CueName, Cues } from "../cues";
import type { DamageMeter } from "../DamageMeter";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";

/** What the kegs need of the run; the session hands it over. */
export interface KegHost {
  hero: Hero;
  swarm: EnemySwarm;
  army?: { readonly list: readonly Soldier[] };
  cues?: Cues;
  meter: DamageMeter;
  /** 通天塔: where its floor lies, while the hero stands on it. */
  tower?: { readonly inside: boolean; readonly x: number; readonly z: number; readonly radius: number };
  /** HP of a common (1×) enemy now. */
  baseHp(): number;
  level(): number;
  /** How much farther than usual the hero's blows reach. */
  area(): number;
  /** How wide the hero is, on foot or in the saddle (m). */
  body(): number;
  /** The soldiers are at hand (not in a duel, nor one giant). */
  open(): boolean;
  /** 鏡中之我: what goes off here goes off on the other side of the mirror too (it runs along x at `line`). */
  mirror?(): Readonly<{ line: number; uid: number }> | null;
  /** Say it on the screen, unless something else is still being said there (then: false). */
  tell?(text: string): boolean;
}

/** What a keg is about: it lies there, its fuse burns, or it rolls with its fuse burning. */
export const KEG_STATE = { lies: 0, lit: 1, rolls: 2 } as const;

/** The hero's blows that burst, and how wide those are that do not say so themselves (m). */
const BURSTS: Partial<Record<CueName, number>> = {
  fireballBlast: 1.6,
  clusterBlast: 2.3,
  meteor: 3.8,
  shootingStar: 2.6,
  firestorm: 2,
  stormBolt: 1.4,
  thunder: 0.6,
  overload: 1.6,
  turnBurst: 1.5,
  turnBolt: 0.6,
  diceLand: 2.2,
  diceTriple: 9.5,
  windfall: 10,
  dragonTip: 1.4,
  voidBurst: 3,
  serpentBurst: 2.2,
  phoenixLoop: 2.5,
  gemThunder: 1.6,
  shellBlast: 2.8,
};
/** 烈焰噴射's cone burns to this side and that (radians). */
const FLAME_HALF = 0.5;

/** Slower than this (m/s) the hero kicks nothing; and faster than this he does not run: he was put there. */
const RUNS = 0.6;
const LEAP = 40;
/** Room for the small ones of so many bursts at once. */
export const MOST_SCRAPS = 8 * KEG.bomblets.count;

/**
 * 連環引信: of those who fall near the sapper every so many leaves a powder keg. It lies there until a blow
 * of his bursts beside it or he runs into it: then it rolls, and goes off where it stops. A burst lights the
 * others about it, and each of a chain is harder than the one before. Rules only; render/KegView draws them.
 */
export class Kegs {
  /** This run's hero is the sapper. */
  on = false;
  count = 0;
  /** The kegs' own clock: it stands still when they do. */
  t = 0;
  readonly x = new Float32Array(KEG.most);
  readonly z = new Float32Array(KEG.most);
  /** Where it was thrown from (where it lies, if it was not). */
  readonly fromX = new Float32Array(KEG.most);
  readonly fromZ = new Float32Array(KEG.most);
  readonly vx = new Float32Array(KEG.most);
  readonly vz = new Float32Array(KEG.most);
  readonly state = new Uint8Array(KEG.most);
  readonly large = new Uint8Array(KEG.most);
  /** When it was laid, and when it goes off. */
  readonly since = new Float32Array(KEG.most);
  readonly at = new Float32Array(KEG.most);
  private readonly columns = [
    this.x,
    this.z,
    this.fromX,
    this.fromZ,
    this.vx,
    this.vz,
    this.state,
    this.large,
    this.since,
    this.at,
  ];

  /** What the bursts scatter: from where to where, when they land, and how hard they are. */
  scraps = 0;
  readonly sx = new Float32Array(MOST_SCRAPS);
  readonly sz = new Float32Array(MOST_SCRAPS);
  readonly sFromX = new Float32Array(MOST_SCRAPS);
  readonly sFromZ = new Float32Array(MOST_SCRAPS);
  readonly lands = new Float32Array(MOST_SCRAPS);
  private readonly power = new Float32Array(MOST_SCRAPS);
  private readonly scrapColumns = [this.sx, this.sz, this.sFromX, this.sFromZ, this.lands, this.power];

  /** How many have gone off in this run, and the most in one chain. */
  bursts = 0;
  longest = 0;
  /** How many of the chain under way have gone off, and where the last one did. */
  chain = 0;
  private restAt = 0;
  private lastX = 0;
  private lastZ = 0;

  private due = 0;
  private source = "";
  private rng: Rng = seededRng(1);
  private inTower = false;
  private towerIn = 0;
  private helpIn = 0;
  /** The quarters of its life every boss has left, by uid. */
  private readonly quarters = new Map<number, number>();
  /** Where the hero was, one step ago. */
  private heroX = NaN;
  private heroZ = NaN;
  /** The burst or the rolling keg at work just now. */
  private hitX = 0;
  private hitZ = 0;
  private amount = 0;
  private push = 0;
  /** In the mirror: whom it does not hurt again, for they stood too near the burst on this side; and the reflection. */
  private hadZ = NaN;
  private had = 0;
  private spared = 0;
  private bursting = false;
  private struckBig = false;
  private readonly one = new Int32Array(1);
  /** What the player has been told in this run: how to kick one, and so many of `KEG_NEWS`. */
  private hinted = false;
  private news = 0;
  /** The run is over: what still burns goes off and hurts nobody. */
  private over = false;

  constructor(private readonly host: KegHost) {}

  /** A new run, with the sapper or without him. */
  reset(on: boolean, source: string, seed: number): void {
    this.on = on;
    this.source = source;
    this.rng = seededRng(deriveSeed(seed, "kegs"));
    this.t = this.due = this.bursts = this.longest = 0;
    this.inTower = this.hinted = false;
    this.news = 0;
    this.quarters.clear();
    this.clear();
  }

  /** They stay behind: another field, or the way into the tower. */
  clear(): void {
    this.count = this.chain = this.scraps = 0;
    this.towerIn = KEG.tower;
    this.helpIn = KEG.brothers.every;
    this.heroX = NaN;
  }

  /** How wide keg `k` is (m). */
  wide(k: number): number {
    return KEG.radius * (this.large[k] ? KEG.large.radius : 1);
  }

  /** Enemy `i` has fallen at (x, z). True when it leaves a keg instead of a corpse. */
  fell(x: number, z: number, i: number): boolean {
    if (!this.on || i < 0) return false;
    const { hero, swarm, level } = this.host;
    if (Math.hypot(x - hero.position.x, z - hero.position.z) > KEG.reach) return false;
    if (!swarm.common(i)) {
      // Somebody big drops it beside him: he may still be there, on his knee.
      this.drop(i);
      return false;
    }
    // (Those the kegs themselves fell do not count, or one chain would feed the next for ever.)
    if (this.bursting || ++this.due < kegEvery(level())) return false;
    this.due = 0;
    return this.lay(x, z, false);
  }

  /** Elite or boss `i` has lost `amount`: a boss drops a keg at every quarter of its life. */
  struck(i: number, amount: number): void {
    if (!this.on) return;
    const { swarm } = this.host;
    if (!swarm.kinds[swarm.kind[i]].staggers || swarm.hp[i] <= 0) return;
    const quarter = swarm.maxHp[i] / KEG.quarters;
    const uid = swarm.uid[i];
    let had =
      this.quarters.get(uid) ??
      Math.ceil(Math.min(1, (swarm.hp[i] + amount) / swarm.maxHp[i]) * KEG.quarters);
    const has = Math.ceil(swarm.hp[i] / quarter);
    if (has >= had) return;
    for (; had > has; had--) this.drop(i);
    this.quarters.set(uid, has);
  }

  /** Somebody big loses a big one: to the hero's side, so that he has both before him when he turns round. */
  private drop(i: number): void {
    const { swarm, hero } = this.host;
    const x = swarm.x[i];
    const z = swarm.z[i];
    const { near, over, half } = KEG.drops;
    const a = Math.atan2(hero.position.z - z, hero.position.x - x) + (this.rng() * 2 - 1) * half;
    const off = swarm.kinds[swarm.kind[i]].radius + near + this.rng() * over;
    this.lay(x + Math.cos(a) * off, z + Math.sin(a) * off, true, x, z);
  }

  /** One more comes to lie at (x, z), thrown from (fromX, fromZ). */
  lay(x: number, z: number, large: boolean, fromX = x, fromZ = z): boolean {
    if (this.count >= KEG.most && !this.fizzle()) return false;
    const k = this.count++;
    this.x[k] = x;
    this.z[k] = z;
    this.fromX[k] = fromX;
    this.fromZ[k] = fromZ;
    this.vx[k] = this.vz[k] = 0;
    this.state[k] = KEG_STATE.lies;
    this.large[k] = large ? 1 : 0;
    this.since[k] = this.t;
    this.at[k] = Infinity;
    if (this.host.tower?.inside) this.fence(k);
    this.host.cues?.emit("kegDrop", this.x[k], this.z[k], this.wide(k));
    return true;
  }

  /** A blow of the hero's has landed: what bursts lights the kegs it reaches. */
  heard(name: CueName, x = 0, z = 0, size = 0, value = 0): void {
    if (!this.on || this.count === 0) return;
    if (name === "flamethrower") {
      this.light(x, z, size, false, value);
      return;
    }
    const wide = BURSTS[name];
    if (wide !== undefined) this.light(x, z, size || wide, false);
  }

  /** A step of the run. Once it is `over` whatever burns still goes off, but hurts nobody any more. */
  update(dt: number, over = false): void {
    if (!this.on) return;
    this.t += dt;
    this.over = over;
    if (!over) this.live(dt);
    const { x: hx, z: hz } = this.host.hero.position;
    for (let k = this.count - 1; k >= 0; k--) {
      if (this.state[k] === KEG_STATE.rolls) this.roll(k, dt);
      if (this.t >= this.at[k]) this.burst(k);
      else if (Math.hypot(this.x[k] - hx, this.z[k] - hz) > KEG.leash) this.take(k);
    }
    for (let s = this.scraps - 1; s >= 0; s--) if (this.t >= this.lands[s]) this.scatter(s);
    this.settle();
  }

  /** What only goes on while the hero does. */
  private live(dt: number): void {
    const { meter, tower } = this.host;
    meter.tick("trait", this.source, dt);
    const inTower = tower?.inside ?? false;
    if (inTower !== this.inTower) this.clear();
    this.inTower = inTower;
    if (inTower) this.supply(dt);
    this.help(dt);
    this.kick(dt);
    this.inform();
  }

  /** The first one lies there, or a level has made more of them: the player is told as soon as there is room. */
  private inform(): void {
    const { tell, level } = this.host;
    if (!tell) return;
    if (!this.hinted && this.count > 0) this.hinted = tell(KEG_HINT);
    if (this.news < KEG_NEWS.length && level() >= KEG_NEWS[this.news].from && tell(KEG_NEWS[this.news].text))
      this.news++;
  }

  /** The chain is over once nothing burns or rolls any more, and a breath later. */
  private settle(): void {
    if (this.chain === 0 || this.t < this.restAt || this.scraps > 0) return;
    for (let k = 0; k < this.count; k++) if (this.state[k] !== KEG_STATE.lies) return;
    const n = this.chain;
    this.chain = 0;
    if (n >= KEG.link.told) this.host.cues?.emit("kegChain", this.lastX, this.lastZ, 0, n);
  }

  /** The hero runs into one: it rolls off the way he goes. */
  private kick(dt: number): void {
    const { hero, body, cues } = this.host;
    const { x, z } = hero.position;
    const runX = (x - this.heroX) / dt;
    const runZ = (z - this.heroZ) / dt;
    this.heroX = x;
    this.heroZ = z;
    const speed = Math.hypot(runX, runZ);
    // (NaN when he has only just got here.)
    if (!(speed >= RUNS && speed < LEAP)) return;
    for (let k = 0; k < this.count; k++) {
      if (this.state[k] === KEG_STATE.rolls || this.t - this.since[k] < KEG.hop) continue;
      const dx = this.x[k] - x;
      const dz = this.z[k] - z;
      const d = Math.hypot(dx, dz);
      if (d > body() + this.wide(k) + KEG.kick.toe) continue;
      // He runs at it, not away from it.
      if (dx * runX + dz * runZ < 0) continue;
      const { aim } = KEG.kick;
      const ux = runX / speed + (aim * dx) / (d || 1);
      const uz = runZ / speed + (aim * dz) / (d || 1);
      const heading = this.bend(k, Math.atan2(uz, ux));
      this.vx[k] = Math.cos(heading) * KEG.kick.speed;
      this.vz[k] = Math.sin(heading) * KEG.kick.speed;
      this.state[k] = KEG_STATE.rolls;
      cues?.emit("kegKick", this.x[k], this.z[k], this.wide(k), heading);
    }
  }

  /** A kick goes for somebody big who is about where it was aimed, or else for another keg there. */
  private bend(k: number, heading: number): number {
    const { swarm } = this.host;
    const { bends, sees } = KEG.kick;
    let best = Infinity;
    let way = heading;
    const look = (x: number, z: number, less: number) => {
      const dx = x - this.x[k];
      const dz = z - this.z[k];
      const d = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx);
      if (d > sees || d - less >= best || Math.abs(turned(a, heading)) > bends) return;
      best = d - less;
      way = a;
    };
    for (let i = 0; i < swarm.count; i++)
      if (swarm.isAlive(i) && !swarm.common(i)) look(swarm.x[i], swarm.z[i], sees);
    for (let j = 0; j < this.count; j++) if (j !== k) look(this.x[j], this.z[j], 0);
    return way;
  }

  private roll(k: number, dt: number): void {
    const { swarm, tower } = this.host;
    const { drag, stops } = KEG.kick;
    const v = Math.hypot(this.vx[k], this.vz[k]);
    const slower = Math.max(0, v - drag * dt);
    this.vx[k] *= slower / (v || 1);
    this.vz[k] *= slower / (v || 1);
    this.x[k] += this.vx[k] * dt;
    this.z[k] += this.vz[k] * dt;
    this.knock(k);
    this.hitX = this.x[k];
    this.hitZ = this.z[k];
    this.struckBig = false;
    swarm.forEachAliveInRadius(this.hitX, this.hitZ, this.wide(k), this.bump);
    const wall = tower?.inside === true && this.fence(k);
    if (slower <= stops || this.struckBig || wall) this.at[k] = this.t;
  }

  /** Enemy `i` stands in the way of the one that rolls. */
  private readonly bump = (i: number): void => {
    const { swarm } = this.host;
    if (swarm.common(i)) swarm.shove(i, this.hitX, this.hitZ, KEG.kick.shove);
    else this.struckBig = true;
  };

  /** Keg `k` rolls into another one, and pushes it along. */
  private knock(k: number): void {
    for (let j = 0; j < this.count; j++) {
      if (j === k || this.t - this.since[j] < KEG.hop) continue;
      const dx = this.x[j] - this.x[k];
      const dz = this.z[j] - this.z[k];
      const d = Math.hypot(dx, dz) || 1;
      if (d > this.wide(k) + this.wide(j)) continue;
      const into = ((this.vx[k] - this.vx[j]) * dx + (this.vz[k] - this.vz[j]) * dz) / d;
      if (into <= KEG.kick.stops) continue;
      const { gives, keeps } = KEG.knock;
      this.vx[j] += (dx / d) * into * gives;
      this.vz[j] += (dz / d) * into * gives;
      this.vx[k] -= (dx / d) * into * (1 - keeps);
      this.vz[k] -= (dz / d) * into * (1 - keeps);
      this.state[j] = KEG_STATE.rolls;
      this.host.cues?.emit("kegKnock", this.x[j], this.z[j], this.wide(j), Math.atan2(dz, dx));
    }
  }

  /** Hold keg `k` inside the tower's floor. True when it has come to its edge. */
  private fence(k: number): boolean {
    const { tower } = this.host;
    if (!tower) return false;
    const dx = this.x[k] - tower.x;
    const dz = this.z[k] - tower.z;
    const d = Math.hypot(dx, dz);
    const most = tower.radius - this.wide(k);
    if (d <= most) return false;
    this.x[k] = tower.x + (dx / d) * most;
    this.z[k] = tower.z + (dz / d) * most;
    return true;
  }

  /**
   * Something has burst at (x, z): every keg within `reach` is lit. From keg to keg a spark runs along the
   * ground; a flame (`heading`) only burns before the hero.
   */
  private light(x: number, z: number, reach: number, spark: boolean, heading?: number): void {
    const { cues } = this.host;
    for (let k = 0; k < this.count; k++) {
      if (this.state[k] === KEG_STATE.lit || this.t - this.since[k] < KEG.settle) continue;
      const dx = this.x[k] - x;
      const dz = this.z[k] - z;
      const d = Math.hypot(dx, dz);
      if (d > reach + this.wide(k)) continue;
      const way = Math.atan2(dz, dx);
      if (heading !== undefined && Math.abs(turned(way, heading)) > FLAME_HALF) continue;
      const wait = KEG.spark.wait + (spark ? d / KEG.spark.speed : 0);
      this.at[k] = Math.min(this.at[k], this.t + wait);
      if (spark) cues?.emit("kegSpark", x, z, d, way);
      if (this.state[k] === KEG_STATE.rolls) continue;
      this.state[k] = KEG_STATE.lit;
      cues?.emit("kegLit", this.x[k], this.z[k], this.wide(k), wait);
    }
  }

  private burst(k: number): void {
    const { level, baseHp, area, cues } = this.host;
    const x = this.x[k];
    const z = this.z[k];
    const large = this.large[k] === 1;
    this.take(k);
    const n = ++this.chain;
    this.bursts++;
    this.longest = Math.max(this.longest, n);
    this.restAt = this.t + KEG.link.rest;
    this.lastX = x;
    this.lastZ = z;
    // First the kegs, then the enemies: whoever falls now may leave another one.
    this.light(x, z, KEG.spark.reach, true);
    const amount = kegDamage(level()) * baseHp() * linkMul(n) * (large ? KEG.large.damage : 1);
    const reach = KEG.blast * (large ? KEG.large.blast : 1) * linkReach(n) * area();
    if (level() >= KEG.bomblets.from) this.throwScraps(x, z, amount * KEG.bomblets.damage);
    this.strike(x, z, reach, amount, KEG.shove);
    cues?.emit("kegBlast", x, z, reach, n);
    const glass = this.host.mirror?.();
    if (!glass) return;
    const beyond = 2 * glass.line - z;
    this.hadZ = z;
    this.had = reach;
    this.spared = glass.uid;
    this.strike(x, beyond, reach, amount, KEG.shove);
    this.hadZ = NaN;
    this.spared = 0;
    cues?.emit("kegBlast", x, beyond, reach, n);
  }

  /** What a burst scatters round about: small ones that go off where they land. */
  private throwScraps(x: number, z: number, power: number): void {
    const { count, reach, seconds } = KEG.bomblets;
    const turn = this.rng() * Math.PI * 2;
    for (let n = 0; n < count && this.scraps < MOST_SCRAPS; n++) {
      const s = this.scraps++;
      const a = turn + (n * Math.PI * 2) / count;
      this.sFromX[s] = x;
      this.sFromZ[s] = z;
      this.sx[s] = x + Math.cos(a) * reach;
      this.sz[s] = z + Math.sin(a) * reach;
      this.lands[s] = this.t + seconds;
      this.power[s] = power;
    }
  }

  private scatter(s: number): void {
    const x = this.sx[s];
    const z = this.sz[s];
    const power = this.power[s];
    const last = --this.scraps;
    for (const column of this.scrapColumns) column[s] = column[last];
    const reach = KEG.bomblets.blast * this.host.area();
    this.light(x, z, reach, false);
    this.strike(x, z, reach, power, KEG.shove / 2);
    this.host.cues?.emit("kegBomblet", x, z, reach);
  }

  private strike(x: number, z: number, reach: number, amount: number, push: number): void {
    if (this.over) return;
    const { swarm } = this.host;
    this.hitX = x;
    this.hitZ = z;
    this.amount = amount;
    this.push = push;
    this.bursting = true;
    swarm.sourceKind = "trait";
    swarm.source = this.source;
    swarm.forEachAliveInRadius(x, z, reach, this.blow);
    swarm.sourceKind = "weapon";
    swarm.source = "";
    this.bursting = false;
  }

  private readonly blow = (i: number): void => {
    const { swarm } = this.host;
    // (NaN on this side of the mirror: nobody is left out.)
    if (Math.hypot(swarm.x[i] - this.hitX, swarm.z[i] - this.hadZ) <= this.had) return;
    if (this.spared !== 0 && swarm.uid[i] === this.spared) return;
    swarm.damage(i, swarm.common(i) ? this.amount : this.amount * KEG.big, this.hitX, this.hitZ);
    swarm.shove(i, this.hitX, this.hitZ, this.push);
  };

  /** In the tower nobody falls but bosses: one rolls out of the dark every so often. */
  private supply(dt: number): void {
    const { hero, swarm } = this.host;
    if (swarm.alive === 0) return;
    this.towerIn -= dt;
    if (this.towerIn > 0) return;
    this.towerIn += KEG.tower;
    const a = this.rng() * Math.PI * 2;
    const { near, over } = KEG.drops;
    const off = near + this.rng() * over;
    const x = hero.position.x + Math.cos(a) * off;
    const z = hero.position.z + Math.sin(a) * off;
    this.lay(x, z, false, x + Math.cos(a) * near, z + Math.sin(a) * near);
  }

  /** The dwarves among the soldiers know what he needs: one of them throws a keg before the enemy's feet. */
  private help(dt: number): void {
    const { army, swarm, cues, open } = this.host;
    if (!army || !open()) return;
    let dwarves = 0;
    for (const s of army.list) if (s.alive && s.def.faction === "dwarf") dwarves++;
    if (dwarves === 0) return;
    this.helpIn -= dt;
    if (this.helpIn > 0 || this.count > KEG.most - KEG.brothers.spare) return;
    let who = Math.floor(this.rng() * dwarves);
    const { every, less, least, ahead } = KEG.brothers;
    for (const s of army.list) {
      if (!s.alive || s.def.faction !== "dwarf" || who-- > 0) continue;
      const { x, z } = s.position;
      if (swarm.nearestAlive(x, z, 1, KEG.reach, this.one) === 0) break;
      const i = this.one[0];
      const way = Math.atan2(swarm.z[i] - z, swarm.x[i] - x);
      const off = Math.min(ahead, Math.hypot(swarm.x[i] - x, swarm.z[i] - z));
      this.helpIn = Math.max(least, every - less * (dwarves - 1));
      if (this.lay(x + Math.cos(way) * off, z + Math.sin(way) * off, false, x, z))
        cues?.emit("kegThrow", x, z, off, way);
      return;
    }
    // Nobody to throw it at: he looks again in a moment.
    this.helpIn = 1;
  }

  /** The oldest one goes out to make room. False: all of them burn. */
  private fizzle(): boolean {
    let old = -1;
    for (let k = 0; k < this.count; k++)
      if (this.state[k] === KEG_STATE.lies && (old < 0 || this.since[k] < this.since[old])) old = k;
    if (old < 0) return false;
    this.host.cues?.emit("kegFizzle", this.x[old], this.z[old], this.wide(old));
    this.take(old);
    return true;
  }

  /** Keg `k` is gone; the last one takes its place. */
  private take(k: number): void {
    const last = --this.count;
    for (const column of this.columns) column[k] = column[last];
  }
}

/** How far heading `a` is turned from heading `b` (−π…π). */
function turned(a: number, b: number): number {
  const d = a - b;
  return Math.atan2(Math.sin(d), Math.cos(d));
}
