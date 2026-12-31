import { PINBALL, RIFT } from "../../content/rifts";
import type { Heading } from "../EnemySwarm";
import { flipper, onTable, pinsOf, RIM, TABLES, type Table } from "./pinTable";
import type { RiftCue } from "./riftCues";
import { along, bridle, gap, off, offRail, type Ball } from "./roll";
import type { Panorama, RiftContext, Spot, World } from "./world";

const { arrow, bot, bow, drum, flies, flipper: FLIP, gate, gold, lion, pin, shield, springs } = PINBALL;
const LEFT = flipper(-1, FLIP.rests);
const RIGHT = flipper(1, FLIP.rests);
/** A blow against the rim that is worth hearing (m/s). */
const LOUD = 4;
/** The wave runs from here to there (m from the middle). */
const SWEEP = [8, -8] as const;

/** What rolls about: the hero's cage, or the ball of gold. */
export interface Roller extends Ball {
  readonly r: number;
  /** It comes up out of the pit: the flippers let it pass. */
  rises: boolean;
}

/** One who stands on the table: which triangle it belongs to, and where. */
interface Pin extends Spot {
  stand: number;
}

/** One who was knocked over: since when it flies, where to, and how hard it was hit (m/s). */
interface Flier {
  uid: number;
  at: number;
  ux: number;
  uz: number;
  speed: number;
}

/**
 * 彈珠台: the hero runs in a cage of bronze that rolls over a leaning table. The stick only pushes it. Drums and
 * lions throw it off, the crowd stands there like ninepins, two flippers and a crossbow bring it up again, and
 * whoever has woken the drums goes through the gate. Everything in here is in metres from the table's middle.
 */
export class Pinball implements World {
  /** (Nobody is squeezed aside: they are knocked over.) */
  readonly body = 0.01;
  /** The table's middle, and the seconds in there. */
  x = 0;
  z = 0;
  t = 0;
  table: Table = TABLES[0];
  readonly cage: Roller = { x: 0, z: bow.z, vx: 0, vz: 0, r: PINBALL.cage, rises: false };
  /** The ball of gold, and until when it rolls. */
  gold: Roller | null = null;
  goldUntil = 0;
  readonly eye: Spot = { x: 0, z: 0 };
  readonly panorama: Panorama = {
    share: 0,
    wide: 2 * (PINBALL.wide + PINBALL.around.wide),
    deep: PINBALL.arch - PINBALL.round + PINBALL.pit.z + PINBALL.around.deep,
    bare: 0,
  };
  /** The cage lies in the crossbow, since then; the crossbow is turned so far (radians, to the right: above 0). */
  lies = true;
  laidAt: number = -RIFT.overture;
  aim = 0;
  /** To which side it points by itself (−1, 1). */
  private side = 1;
  /** When each of them was touched last. */
  readonly drumAt: number[] = [];
  readonly lionAt: number[] = [];
  readonly arrowAt: number[] = [];
  readonly flipAt = [-9, -9];
  gateAt = -9;
  /** The shields: when each fell (below 0: it stands). */
  readonly fell: number[] = [];
  /** The wave of gold runs since then (below 0: it does not). */
  waveAt = -1;
  /** The gate burns until then. */
  litUntil = -9;
  /** Hits in a row, the most of them, and how often the cage fell through, went through the gate, was thrown up. */
  row = 0;
  best = 0;
  falls = 0;
  jackpots = 0;
  flips = 0;
  private rowAt = -9;
  /** When the last drums and lions were hit. */
  private readonly bumps: number[] = [];
  private readonly pins = new Map<number, Pin>();
  /** For each triangle: how many of it stand, and when the next ones come. */
  private readonly stands: { left: number; again: number }[] = [];
  private readonly fliers: Flier[] = [];
  /** The bot: when it looks up again, and what it is after. */
  private looksAt = -9;
  private target: Spot = { x: 0, z: 0 };

  start(c: RiftContext): void {
    this.x = c.hx;
    this.z = c.hz;
    this.t = c.t;
    Object.assign(this.eye, { x: this.x, z: this.z + PINBALL.eye });
    const { table } = this;
    this.table = TABLES[Math.floor(c.rng() * TABLES.length)] ?? table;
    if (c.rng() < 0.5) this.side = -1;
    this.drumAt.push(...this.table.drums.map(() => -9));
    this.lionAt.push(...this.table.lions.map(() => -9));
    this.arrowAt.push(...this.table.arrows.map(() => -9));
    this.fell.push(...this.table.shields.map(() => -1));
    this.table.stands.forEach((_, k) => {
      this.stands.push({ left: 0, again: 0 });
      this.set(c, k);
    });
    this.carry(c);
  }

  update(c: RiftContext): void {
    const { hero, dt, t } = c;
    this.t = t;
    // How far the hero got on its own feet says where the stick points.
    const pace = Math.max(1e-6, hero.speed * hero.speedMul * hero.slowMul * dt);
    let wx = (c.hx - this.x - this.cage.x) / pace;
    let wz = (c.hz - this.z - this.cage.z) / pace;
    const far = Math.max(1, Math.hypot(wx, wz));
    wx /= far;
    wz /= far;
    this.panorama.share = Math.min(1, (t + RIFT.overture) / PINBALL.draws);
    if (this.lies) this.wind(c, wx);
    const steps = Math.max(1, Math.ceil(dt / PINBALL.step - 1e-6));
    for (let k = 0; k < steps; k++) {
      if (!this.lies) this.roll(c, this.cage, dt / steps, wx, wz);
      if (this.gold) this.roll(c, this.gold, dt / steps, 0, 0);
      if (this.gold && !this.lies) clash(this.cage, this.gold);
    }
    if (!this.lies) this.bowl(c, this.cage);
    if (this.gold) this.bowl(c, this.gold);
    if (t > this.goldUntil) this.gold = null;
    this.fly(c);
    this.sweep(c);
    this.stand(c);
    if (this.t - this.rowAt > PINBALL.row) this.row = 0;
    this.carry(c);
  }

  /** How far the crossbow is drawn (0–1). */
  get drawn(): number {
    return this.lies ? Math.min(1, Math.max(0, (this.t - this.laidAt) / bow.draws)) : 0;
  }

  /** How many drums and lions have been hit lately: with one more than these the gate may light up. */
  get woken(): number {
    return this.bumps.filter((at) => this.t - at < gate.within).length;
  }

  get lit(): boolean {
    return this.t < this.litUntil;
  }

  /** The hero is where the cage is. */
  private carry(c: RiftContext): void {
    const { position } = c.hero;
    c.hx = position.x = this.x + this.cage.x;
    c.hz = position.z = this.z + this.cage.z;
  }

  private emit(c: RiftContext, cue: RiftCue, at: Spot, size = 1, value = 1): void {
    c.cues?.emit(cue, this.x + at.x, this.z + at.z, size, value);
  }

  /** One more hit, worth so much. How many in a row that makes. */
  private hit(c: RiftContext, worth: number): number {
    this.row++;
    this.rowAt = this.t;
    this.best = Math.max(this.best, this.row);
    c.score(worth);
    return this.row;
  }

  /** In the crossbow: it is drawn, the stick turns it, and then it lets go. */
  private wind(c: RiftContext, wx: number): void {
    const { cage, t } = this;
    const home = 1 - Math.exp(-c.dt * 12);
    cage.x -= cage.x * home;
    cage.z += (bow.z - cage.z) * home;
    const to = Math.abs(wx) > bow.heeds ? wx * bow.turns : this.side * this.table.past;
    const way = to - this.aim;
    this.aim += Math.sign(way) * Math.min(Math.abs(way), bow.slews * c.dt);
    if (t < 0 || t < this.laidAt + bow.draws) return;
    this.lies = false;
    this.side = -this.side;
    cage.rises = true;
    cage.vx = Math.sin(this.aim) * bow.throws;
    cage.vz = -Math.cos(this.aim) * bow.throws;
    this.emit(c, "pinShoot", cage, 1, this.falls);
  }

  /** A little way on, off whatever is in the way. */
  private roll(c: RiftContext, b: Roller, h: number, wx: number, wz: number): void {
    const { table } = this;
    const was = b.z;
    const keeps = Math.exp(-PINBALL.drags * h);
    b.vx = (b.vx + wx * PINBALL.pushes * h) * keeps;
    b.vz = (b.vz + (wz * PINBALL.pushes + PINBALL.leans) * h) * keeps;
    b.x += b.vx * h;
    b.z += b.vz * h;
    for (const rail of RIM) {
      const hard = offRail(b, rail, b.r, springs);
      if (hard > LOUD) this.emit(c, "pinRail", b, 1, hard);
    }
    for (const side of [-1, 1])
      off(b, table.gate.x + side * gate.half, table.gate.z, b.r + gate.post, springs);
    for (let k = 0; k < table.drums.length; k++) {
      const { x, z, r } = table.drums[k];
      if (off(b, x, z, b.r + r, springs, drum.kick) < 0) continue;
      stray(b, c.rng);
      this.drumAt[k] = this.t;
      this.emit(c, "pinDrum", table.drums[k], r, this.hit(c, drum.worth));
      this.bump(c);
    }
    for (let k = 0; k < table.lions.length; k++) {
      const { x, z, r } = table.lions[k];
      if (off(b, x, z, b.r + r, springs, lion.kick) < 0) continue;
      stray(b, c.rng);
      this.lionAt[k] = this.t;
      this.emit(c, "pinLion", table.lions[k], r, this.hit(c, lion.worth));
      this.bump(c);
    }
    for (let k = 0; k < table.shields.length; k++)
      if (this.fell[k] < 0 && offRail(b, table.shields[k], b.r, springs) >= 0) this.topple(c, k);
    this.speed(c, b, wx, wz);
    this.swing(c, b, wx);
    if ((was - table.gate.z) * (b.z - table.gate.z) < 0 && Math.abs(b.x - table.gate.x) < gate.half)
      this.pass(c, b);
    bridle(b, PINBALL.most);
    // (Nothing gets off the table; whatever did would lie in the pit like anybody else.)
    if ((b.z > bow.catches && !b.rises) || !onTable(b.x, b.z, 0.3)) this.fall(c, b);
  }

  /** Drums and lions wake the gate. */
  private bump(c: RiftContext): void {
    const { bumps, t } = this;
    bumps.push(t);
    if (bumps.length > gate.bumps) bumps.shift();
    if (this.lit || bumps.length < gate.bumps || t - bumps[0] > gate.within) return;
    this.litUntil = t + gate.burns;
    bumps.length = 0;
    this.emit(c, "pinLit", this.table.gate, gate.half);
  }

  /** Through the gate, from whichever side. */
  private pass(c: RiftContext, b: Roller): void {
    if (!this.lit) return;
    this.litUntil = -9;
    this.gateAt = this.t;
    this.jackpots++;
    this.emit(c, "pinJackpot", this.table.gate, gate.half, this.jackpots);
    this.hit(c, gate.worth);
    this.goldUntil = this.t + gold.lasts;
    if (this.gold) return;
    // It sets off to the other side.
    const side = b.vx > 0 ? -1 : 1;
    const { x, z } = this.table.gate;
    this.gold = { x, z: z - 0.4, vx: side * gold.speed, vz: -gold.speed / 2, r: gold.r, rises: false };
  }

  /** A shield falls. With the last one the wave comes. */
  private topple(c: RiftContext, k: number): void {
    const { ax, az, bx, bz } = this.table.shields[k];
    this.fell[k] = this.t;
    const middle = { x: (ax + bx) / 2, z: (az + bz) / 2 };
    this.emit(c, "pinShield", middle, 1, this.hit(c, shield.worth));
    if (this.fell.some((at) => at < 0)) return;
    this.waveAt = this.t;
    c.score(shield.all);
    this.emit(c, "pinWave", { x: 0, z: 0 }, PINBALL.wide);
  }

  /** The wave goes up the table and takes along whoever stands there. Then the shields are up again. */
  private sweep(c: RiftContext): void {
    if (this.waveAt < 0) return;
    const since = this.t - this.waveAt;
    const front = SWEEP[0] + (SWEEP[1] - SWEEP[0]) * Math.min(1, since / shield.sweeps);
    for (const [uid, { z }] of this.pins)
      if (z > front) this.knock(c, c.swarm.indexOf(uid), 0, -1, PINBALL.most / 2);
    if (since < shield.again) return;
    this.waveAt = -1;
    this.fell.fill(-1);
    this.emit(c, "pinRise", { x: 0, z: 0 });
  }

  /** Over an arrow, the way it points or pushed that way: on, and fast. */
  private speed(c: RiftContext, b: Roller, wx: number, wz: number): void {
    const { arrows } = this.table;
    for (let k = 0; k < arrows.length; k++) {
      const { x, z, dx, dz } = arrows[k];
      if (this.t - this.arrowAt[k] < 0.6 || Math.hypot(b.x - x, b.z - z) > arrow.near) continue;
      if (b.vx * dx + b.vz * dz < 0.5 && wx * dx + wz * dz < 0.4) continue;
      this.arrowAt[k] = this.t;
      b.vx = b.vx * 0.3 * Math.abs(dz) + dx * arrow.speed;
      b.vz = b.vz * 0.3 * Math.abs(dx) + dz * arrow.speed;
      this.emit(c, "pinArrow", arrows[k]);
    }
  }

  /** The flippers swing by themselves at whatever comes down to them; otherwise they are only in the way. */
  private swing(c: RiftContext, b: Roller, wx: number): void {
    if (b.rises) {
      b.rises = b.z > bow.clear && b.vz < 0;
      return;
    }
    if (b.z < PINBALL.joint.z - b.r - 0.5) return;
    for (let k = 0; k < 2; k++) {
      const rest = k === 0 ? LEFT : RIGHT;
      const u = along(rest, b.x, b.z);
      const above = b.z < rest.az + (rest.bz - rest.az) * u;
      const ready = above && this.t - this.flipAt[k] > FLIP.again;
      if (!ready || gap(rest, b.x, b.z) > b.r + FLIP.near) {
        offRail(b, rest, b.r, springs * 0.5);
        continue;
      }
      const [joint, tip] = FLIP.aims;
      const inward = k === 0 ? 1 : -1;
      const a = inward * (joint + (tip - joint) * u) + wx * FLIP.steers + (c.rng() - 0.5) * 0.14;
      b.vx = Math.sin(a) * FLIP.throws;
      b.vz = -Math.cos(a) * FLIP.throws;
      this.flipAt[k] = this.t;
      this.flips++;
      this.emit(c, "pinFlip", b, 1, k);
    }
  }

  /** Down between the flippers: the cage comes to lie in the crossbow, the ball of gold is gone. */
  private fall(c: RiftContext, b: Roller): void {
    if (b !== this.cage) {
      this.gold = null;
      return;
    }
    b.vx = b.vz = 0;
    this.lies = true;
    this.laidAt = this.t;
    this.row = 0;
    this.falls++;
    this.emit(c, "pinDrain", b, 1, this.falls);
  }

  /** Whoever stands in the way of `b` is knocked over, if it is fast enough. */
  private bowl(c: RiftContext, b: Roller): void {
    const { swarm } = c;
    swarm.forEachAliveInRadius(this.x + b.x, this.z + b.z, b.r + 0.3, (i) => {
      const speed = Math.hypot(b.vx, b.vz);
      const one = this.pins.get(swarm.uid[i]);
      if (!one || speed < pin.from) return;
      const [dx, dz] = [one.x - b.x, one.z - b.z];
      const d = Math.hypot(dx, dz) || 1;
      // Half the way the ball goes, half away from it.
      this.knock(c, i, b.vx / speed + dx / d, b.vz / speed + dz / d, speed);
      b.vx *= 1 - pin.costs;
      b.vz *= 1 - pin.costs;
    });
  }

  /** Enemy `i` flies that way. */
  private knock(c: RiftContext, i: number, wayX: number, wayZ: number, speed: number): void {
    const { swarm } = c;
    if (i < 0) return;
    const uid = swarm.uid[i];
    const one = this.pins.get(uid);
    if (!one) return;
    this.pins.delete(uid);
    const stand = this.stands[one.stand];
    if (--stand.left === 0) stand.again = this.t + pin.again;
    const d = Math.hypot(wayX, wayZ) || 1;
    const [ux, uz] = [wayX / d, wayZ / d];
    let far = flies.far + flies.more * speed;
    while (far > 0.2 && !onTable(one.x + ux * far, one.z + uz * far, -0.4)) far *= 0.7;
    const [x, z] = [this.x + one.x + ux * far, this.z + one.z + uz * far];
    swarm.toss(i, x, z, flies.seconds, 9);
    this.fliers.push({ uid, at: this.t, ux, uz, speed });
    this.emit(c, "pinKnock", one, 1, this.hit(c, pin.worth));
  }

  /** Those in the air knock over whom they meet, and stay where they come down. */
  private fly(c: RiftContext): void {
    const { swarm } = c;
    for (let k = this.fliers.length - 1; k >= 0; k--) {
      const { uid, at, ux, uz, speed } = this.fliers[k];
      const i = swarm.indexOf(uid);
      const u = (this.t - at) / flies.seconds;
      if (i < 0 || u >= 1) {
        this.fliers.splice(k, 1);
        if (i >= 0) swarm.damage(i, 1e9, swarm.x[i] - ux, swarm.z[i] - uz);
      } else if (u < 0.5 && speed > pin.from)
        swarm.forEachAliveInRadius(swarm.x[i], swarm.z[i], flies.takes, (j) =>
          this.knock(c, j, swarm.x[j] - swarm.x[i] + ux, swarm.z[j] - swarm.z[i] + uz, speed * flies.share),
        );
    }
  }

  /** They stand like ninepins; where all of a triangle are gone others come. */
  private stand(c: RiftContext): void {
    const { swarm } = c;
    for (const [uid, { x, z }] of this.pins) {
      const i = swarm.indexOf(uid);
      if (i < 0) continue;
      swarm.x[i] = this.x + x;
      swarm.z[i] = this.z + z;
    }
    for (let k = 0; k < this.stands.length; k++)
      if (this.stands[k].left === 0 && this.t >= this.stands[k].again) this.set(c, k);
  }

  private set(c: RiftContext, stand: number): void {
    const { swarm, crowd, rng } = c;
    const kind = crowd[Math.floor(rng() * crowd.length)];
    for (const { x, z } of pinsOf(this.table.stands[stand])) {
      const i = swarm.spawnAt(this.x + x, this.z + z, 1e6, kind, this.x, this.z + bow.z);
      if (i < 0) return;
      this.pins.set(swarm.uid[i], { x, z, stand });
      this.stands[stand].left++;
      // They hop into their places.
      swarm.toss(i, this.x + x, this.z + z, 0.32, 0);
    }
  }

  heading(_: number, way: Heading): void {
    way.x = way.z = 0;
  }

  /** What a player would push toward: from where the cage is, the way it ought to be pushed. */
  lure(): Spot {
    const { cage, t } = this;
    if (t >= this.looksAt) {
      this.looksAt = t + bot.looks;
      this.target = this.choose();
    }
    // (The crossbow it turns as far as it goes, or not at all.)
    if (this.lies) {
      const to = this.target.x;
      return { x: this.x + cage.x + (Math.abs(to) > 1 ? Math.sign(to) * 4 : 0), z: this.z + cage.z - 0.2 };
    }
    const next = this.round(this.target);
    let [dx, dz] = [next.x - cage.x, next.z - cage.z];
    const d = Math.hypot(dx, dz) || 1;
    const speed = next === this.target ? bot.speed : bot.careful;
    dx = ((dx / d) * speed - cage.vx) / bot.eases;
    dz = ((dz / d) * speed - cage.vz) / bot.eases - PINBALL.leans;
    // About to fall through the middle: to the nearer flipper.
    if (cage.z > bot.falls && cage.vz > 0 && !cage.rises && Math.abs(cage.x) < 1.6) {
      dx = cage.x + cage.vx * 0.2 < 0 ? -1 : 1;
      dz = -0.4;
    }
    const k = 4 / (Math.hypot(dx, dz) || 1);
    return { x: this.x + cage.x + dx * k, z: this.z + cage.z + dz * k };
  }

  /**
   * Where to go first, if a drum or a lion stands on the way to `to`: past it, where the table is wider, and past
   * one in the middle on the side where the cage already is.
   */
  private round(to: Spot): Spot {
    const { cage, table } = this;
    const [dx, dz] = [to.x - cage.x, to.z - cage.z];
    const d = Math.hypot(dx, dz) || 1;
    let first = to;
    let near = Infinity;
    for (const { x, z, r } of [...table.drums, ...table.lions]) {
      const [ox, oz] = [x - cage.x, z - cage.z];
      const far = Math.hypot(ox, oz);
      const ahead = (ox * dx + oz * dz) / d;
      // (What is not on this side of it is not in the way; nor is it itself.)
      if (ahead < 0.3 || ahead > d - 0.3 || far >= near) continue;
      const needs = r + cage.r + bot.spares;
      if (Math.abs(ox * dz - oz * dx) / d >= needs) continue;
      near = far;
      const a = Math.asin(Math.min(1, needs / far));
      const [left, right] = [Math.atan2(oz, ox) - a, Math.atan2(oz, ox) + a];
      const inward = Math.abs(x) < 1 ? cage.x + cage.vx * 0.3 - x || 1 : -x;
      const way = Math.cos(left) * inward > Math.cos(right) * inward ? left : right;
      first = { x: cage.x + Math.cos(way) * far, z: cage.z + Math.sin(way) * far };
    }
    return first;
  }

  private choose(): Spot {
    const { cage, table, t } = this;
    if (this.lit) return { x: table.gate.x, z: table.gate.z + (cage.z > table.gate.z ? -1 : 1) };
    let best: Spot = table.drums[0];
    let least = Infinity;
    const weigh = (x: number, z: number, more: number) => {
      const cost = Math.hypot(x - cage.x, z - cage.z) + more;
      if (cost >= least) return;
      least = cost;
      best = { x, z };
    };
    // (The fewer of them are left, the more they tempt.)
    const down = this.fell.filter((at) => at >= 0).length;
    table.shields.forEach(({ ax, az, bx, bz }, k) => {
      if (this.fell[k] < 0) weigh((ax + bx) / 2, (az + bz) / 2, 0.8 - 1.2 * down);
    });
    for (const { x, z } of this.pins.values()) weigh(x, z, 0.4);
    const awake = this.bumps.filter((at) => t - at < gate.within - 1).length;
    for (const { x, z } of table.drums) weigh(x, z, 1.6 - awake);
    return best;
  }
}

/** Thrown off something, `b` goes a little to the left or to the right of where it ought to. */
function stray(b: Roller, rng: () => number): void {
  const a = (rng() - 0.5) * 2 * PINBALL.strays;
  const [sin, cos] = [Math.sin(a), Math.cos(a)];
  [b.vx, b.vz] = [b.vx * cos - b.vz * sin, b.vx * sin + b.vz * cos];
}

/** Two that roll run into each other. */
function clash(a: Roller, b: Roller): void {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz) || 1e-6;
  const over = a.r + b.r - d;
  if (over <= 0) return;
  const [nx, nz] = [dx / d, dz / d];
  // (The lighter one gives way.)
  b.x += nx * over;
  b.z += nz * over;
  const into = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (into <= 0) return;
  a.vx -= into * 0.4 * nx;
  a.vz -= into * 0.4 * nz;
  b.vx += into * 1.2 * nx;
  b.vz += into * 1.2 * nz;
  bridle(b, PINBALL.most);
}
