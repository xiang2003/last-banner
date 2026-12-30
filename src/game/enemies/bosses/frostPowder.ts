import {
  BARREL,
  FIGURES,
  FUSE,
  MINE,
  RIDE,
  type Figure,
  type FigureDef,
} from "../../../content/lands/frost/works";
import type { Hero } from "../../Hero";
import { HERO_RADIUS, type FrostWorks, type Maker, type WorksStep } from "./frostWorks";

const FIRE = 0xff9a4a;
/** The spark is looked for this often along the stretch before it (m), and not under its own feet. */
const LOOKS = 0.3;
const OWN = 0.15;

/** falls: in the air; stands: waits for the spark; lit: about to go up; dud: may be kicked; rolls: kicked. */
export type BarrelState = "falls" | "stands" | "lit" | "dud" | "rolls";

export interface Barrel {
  readonly id: number;
  readonly by: Maker;
  x: number;
  z: number;
  /** Where it was thrown from. */
  readonly fromX: number;
  readonly fromZ: number;
  state: BarrelState;
  /** Seconds left of what it is doing, and how many that were at first. */
  left: number;
  of: number;
  /** How far along the fuse it stands (m). */
  readonly at: number;
  /** The way it rolls, how far it has rolled (m), and in how many seconds it tramples somebody again. */
  way: number;
  rolled: number;
  tramples: number;
}

/** A fuse from its maker's feet through his barrels. */
export interface Fuse {
  readonly by: Maker;
  /** Its corners (x, z pairs), and how far along it each of them lies (m). */
  readonly points: readonly number[];
  readonly along: readonly number[];
  readonly speed: number;
  /** How far the spark has come (m), and how many seconds until there is one. */
  spark: number;
  waits: number;
}

export interface Mine {
  readonly id: number;
  readonly by: Maker;
  readonly x: number;
  readonly z: number;
  state: "arms" | "lies" | "hisses";
  left: number;
}

/** The barrel its maker rides on: where he is, it is. */
export interface Ride {
  readonly by: Maker;
  /** The way it runs, and how far it has come (m). */
  way: number;
  rolled: number;
  /** Seconds until the hero can be run over again, and the crowd. */
  again: number;
  tramples: number;
}

/** 爆破大師's barrels, fuse and mines. */
export class Powder {
  readonly barrels: Barrel[] = [];
  readonly mines: Mine[] = [];
  /** The fuse that burns: one at a time is enough to watch. */
  fuse: Fuse | null = null;
  ride: Ride | null = null;
  private nextId = 1;
  private readonly spot = { x: 0, z: 0 };

  constructor(private readonly works: FrostWorks) {}

  get busy(): boolean {
    return this.barrels.length + this.mines.length > 0 || this.fuse !== null || this.ride !== null;
  }

  /** He throws a figure of barrels round the hero at (hx, hz) and lays the fuse through them from (x, z). */
  lay(by: Maker, figure: Figure, x: number, z: number, hx: number, hz: number, speed: number): void {
    const { places, off, turns }: FigureDef = FIGURES[figure];
    const [dx, dz] = [x - hx, z - hz];
    const turn = turns ? Math.atan2(dz, dx) : 0;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    // (A letter is never turned: from its far end it is written backwards.)
    const back = !turns && dx + dz > 0;
    const count = places.length / 2;
    const points = [x, z];
    const along = [0];
    for (let n = 0; n < count; n++) {
      const k = (back ? count - 1 - n : n) * 2;
      const [px, pz] = [places[k] + off[0], places[k + 1] + off[1]];
      this.keepIn(hx + px * c - pz * s, hz + px * s + pz * c);
      const { x: bx, z: bz } = this.spot;
      const at = along[n] + Math.hypot(bx - points[n * 2], bz - points[n * 2 + 1]);
      points.push(bx, bz);
      along.push(at);
      const left = BARREL.falls + n * BARREL.apart;
      const place = { id: this.nextId++, by, x: bx, z: bz, fromX: x, fromZ: z };
      this.barrels.push({ ...place, state: "falls", left, of: left, at, way: 0, rolled: 0, tramples: 0 });
    }
    this.fuse = { by, points, along, speed, spark: 0, waits: BARREL.falls + count * BARREL.apart };
  }

  /** A barrel at (x, z) that goes up at once, without a fuse. */
  light(by: Maker, x: number, z: number, now: number): void {
    const place = { id: this.nextId++, by, x, z, fromX: x, fromZ: z };
    const b: Barrel = { ...place, state: "stands", left: 0, of: 1, at: 0, way: 0, rolled: 0, tramples: 0 };
    this.barrels.push(b);
    this.hiss(b, now);
  }

  drop(by: Maker, x: number, z: number): void {
    if (this.mines.length >= MINE.most) this.mines.shift();
    this.mines.push({ id: this.nextId++, by, x, z, state: "arms", left: MINE.arms });
  }

  /** He gets onto a barrel that runs `way`. */
  mount(by: Maker, way: number): Ride {
    return (this.ride = { by, way, rolled: 0, again: 0, tramples: 0 });
  }

  /** …and off again. */
  dismount(by: Maker): void {
    if (this.ride?.by === by) this.ride = null;
  }

  /** Where the fuse is `at` metres from its beginning. */
  pointAt(fuse: Fuse, at: number, out: { x: number; z: number }): void {
    const { points, along } = fuse;
    let k = 1;
    while (k < along.length - 1 && along[k] < at) k++;
    const span = along[k] - along[k - 1] || 1;
    const t = Math.min(1, Math.max(0, (at - along[k - 1]) / span));
    out.x = points[k * 2 - 2] + (points[k * 2] - points[k * 2 - 2]) * t;
    out.z = points[k * 2 - 1] + (points[k * 2 + 1] - points[k * 2 - 1]) * t;
  }

  update(step: WorksStep): void {
    this.burn(step);
    for (let k = this.barrels.length - 1; k >= 0; k--) {
      if (this.goesOn(this.barrels[k], step)) continue;
      this.barrels.splice(k, 1);
    }
    for (let k = this.mines.length - 1; k >= 0; k--) {
      if (this.lies(this.mines[k], step)) continue;
      this.mines.splice(k, 1);
    }
    if (this.ride) this.runs(this.ride, step);
  }

  withdraw(uid: number): void {
    for (let k = this.barrels.length - 1; k >= 0; k--)
      if (this.barrels[k].by.uid === uid) this.barrels.splice(k, 1);
    for (let k = this.mines.length - 1; k >= 0; k--)
      if (this.mines[k].by.uid === uid) this.mines.splice(k, 1);
    if (this.fuse?.by.uid === uid) this.fuse = null;
    if (this.ride?.by.uid === uid) this.ride = null;
  }

  clear(): void {
    this.barrels.length = this.mines.length = 0;
    this.fuse = this.ride = null;
  }

  /** (x, z), or as near to it as the arena allows: into `spot`. */
  private keepIn(x: number, z: number): void {
    const { bounds } = this.works.hazards;
    const d = bounds ? Math.hypot(x - bounds.x, z - bounds.z) : 0;
    const k = bounds && d > bounds.radius - 1 ? (bounds.radius - 1) / d : 1;
    this.spot.x = bounds ? bounds.x + (x - bounds.x) * k : x;
    this.spot.z = bounds ? bounds.z + (z - bounds.z) * k : z;
  }

  // ---- The fuse ----

  /** The spark runs on; what it reaches hisses, and a foot on the stretch before it puts it out. */
  private burn({ dt, now, hero, harmful }: WorksStep): void {
    const { fuse } = this;
    if (!fuse) return;
    const { cues } = this.works.hazards;
    if (fuse.waits > 0) {
      fuse.waits -= dt;
      if (fuse.waits <= 0) cues?.emit("frostFuse", fuse.points[0], fuse.points[1]);
      return;
    }
    const end = fuse.along[fuse.along.length - 1];
    if (harmful && this.stamped(fuse, hero)) {
      this.pointAt(fuse, fuse.spark, this.spot);
      cues?.emit("frostStamp", this.spot.x, this.spot.z);
      for (const b of this.barrels)
        if (b.by === fuse.by && (b.state === "stands" || b.state === "falls")) {
          b.state = "dud";
          b.left = b.of = BARREL.lies;
        }
      this.fuse = null;
      return;
    }
    fuse.spark += fuse.speed * dt;
    for (const b of this.barrels)
      if (b.state === "stands" && b.by === fuse.by && b.at <= fuse.spark) this.hiss(b, now);
    if (fuse.spark >= end) this.fuse = null;
  }

  private stamped(fuse: Fuse, hero: Hero): boolean {
    const { x, z } = hero.position;
    const end = Math.min(fuse.spark + FUSE.before, fuse.along[fuse.along.length - 1]);
    for (let at = fuse.spark + OWN; at <= end; at += LOOKS) {
      this.pointAt(fuse, at, this.spot);
      if (Math.hypot(x - this.spot.x, z - this.spot.z) <= FUSE.foot) return true;
    }
    return false;
  }

  // ---- The barrels ----

  /** The spark is there: it shakes for a moment, and goes up. */
  private hiss(b: Barrel, now: number): void {
    b.state = "lit";
    b.left = b.of = BARREL.warn;
    const mark = { shape: "circle", x: b.x, z: b.z, radius: BARREL.blast, color: FIRE } as const;
    this.works.strike(b.by, now, BARREL.warn, BARREL.damage, mark);
    this.works.hazards.cues?.emit("frostHiss", b.x, b.z);
  }

  /** One step of one barrel; false: it is gone. */
  private goesOn(b: Barrel, step: WorksStep): boolean {
    const { cues } = this.works.hazards;
    if (b.state === "stands") return true;
    b.left -= step.dt;
    switch (b.state) {
      case "falls":
        if (b.left > 0) return true;
        b.state = "stands";
        cues?.emit("frostBarrel", b.x, b.z);
        return true;
      case "lit":
        if (b.left > 0) return true;
        cues?.emit("frostBlast", b.x, b.z, BARREL.blast);
        if (step.harmful) this.works.harm(b.by, b.x, b.z, BARREL.blast, BARREL.crowd, BARREL.shove);
        return false;
      case "dud":
        if (step.harmful && this.kicked(b, step.hero)) this.kick(b);
        return b.left > 0;
      case "rolls":
        return this.rolls(b, step);
    }
  }

  private kicked(b: Barrel, { position }: Hero): boolean {
    if (b.of - b.left < BARREL.tips) return false;
    return Math.hypot(position.x - b.x, position.z - b.z) <= HERO_RADIUS + BARREL.kick;
  }

  /** It runs at whoever has set it up. */
  private kick(b: Barrel): void {
    b.state = "rolls";
    b.left = b.of = BARREL.runs;
    this.works.hazards.cues?.emit("frostKick", b.x, b.z, 0, b.way);
  }

  private rolls(b: Barrel, { dt, now }: WorksStep): boolean {
    const { works } = this;
    const { swarm } = works;
    const i = works.placeOf(b.by);
    if (i < 0 || !swarm || b.left <= 0) return false;
    const [dx, dz] = [swarm.x[i] - b.x, swarm.z[i] - b.z];
    const d = Math.hypot(dx, dz) || 1;
    const go = BARREL.rolls * dt;
    b.way = Math.atan2(dz, dx);
    b.rolled += go;
    if (d > go + swarm.kinds[swarm.kind[i]].radius + BARREL.radius) {
      b.x += (dx / d) * go;
      b.z += (dz / d) * go;
      b.tramples -= dt;
      if (b.tramples <= 0) {
        b.tramples = BARREL.every;
        works.harm(b.by, b.x, b.z, BARREL.radius * 2, BARREL.tramples, BARREL.shove);
      }
      return true;
    }
    // His own powder: it goes up under his nose.
    works.hazards.cues?.emit("frostBackfire", swarm.x[i], swarm.z[i], BARREL.blast);
    works.harm(b.by, b.x, b.z, BARREL.blast, BARREL.crowd, BARREL.shove);
    b.by.jolt = Math.max(b.by.jolt, BARREL.daze);
    if (!swarm.damage(i, swarm.maxHp[i] * BARREL.share, b.x, b.z)) swarm.expose(i, now + BARREL.expose);
    return false;
  }

  // ---- The mines, and the barrel he rides ----

  /** One step of one mine; false: it is gone. */
  private lies(m: Mine, { dt, now, hero, harmful }: WorksStep): boolean {
    m.left -= dt;
    if (m.state === "arms") {
      if (m.left > 0) return true;
      m.state = "lies";
      m.left = MINE.lies;
      return true;
    }
    const { cues } = this.works.hazards;
    if (m.state === "hisses") {
      if (m.left > 0) return true;
      cues?.emit("frostBlast", m.x, m.z, MINE.blast);
      if (harmful) this.works.harm(m.by, m.x, m.z, MINE.blast, BARREL.crowd, BARREL.shove);
      return false;
    }
    const { x, z } = hero.position;
    if (harmful && Math.hypot(x - m.x, z - m.z) <= MINE.near) {
      m.state = "hisses";
      m.left = MINE.warn;
      const mark = { shape: "circle", x: m.x, z: m.z, radius: MINE.blast, color: FIRE } as const;
      this.works.strike(m.by, now, MINE.warn, MINE.damage, mark);
      cues?.emit("frostHiss", m.x, m.z);
    }
    return m.left > 0;
  }

  /** Whoever is in its way is run over. (Its maker's brain steers it.) */
  private runs(ride: Ride, { dt, now, hero, harmful }: WorksStep): void {
    const { swarm } = this.works;
    const i = this.works.placeOf(ride.by);
    if (i < 0 || !swarm) {
      this.ride = null;
      return;
    }
    ride.again -= dt;
    ride.tramples -= dt;
    if (harmful && ride.tramples <= 0) {
      ride.tramples = BARREL.every;
      this.works.harm(ride.by, swarm.x[i], swarm.z[i], RIDE.reach, RIDE.crowd, BARREL.shove);
    }
    const [dx, dz] = [hero.position.x - swarm.x[i], hero.position.z - swarm.z[i]];
    if (!harmful || Math.hypot(dx, dz) > RIDE.reach) return;
    // It does not stop for anybody: they are pushed off its way to the side they stand on.
    if (!hero.guard) {
      const [dirX, dirZ] = [Math.cos(ride.way), Math.sin(ride.way)];
      const side = dirX * dz - dirZ * dx < 0 ? -1 : 1;
      hero.position.x -= dirZ * side * RIDE.aside * dt;
      hero.position.z += dirX * side * RIDE.aside * dt;
    }
    if (ride.again > 0) return;
    ride.again = RIDE.again;
    hero.takeDamage(RIDE.damage * ride.by.might, now);
  }
}
