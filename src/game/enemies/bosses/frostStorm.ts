import { CLOUD, HAMMER, ROD } from "../../../content/lands/frost/works";
import type { Hazard } from "../../Hazards";
import type { Hero } from "../../Hero";
import {
  HERO_RADIUS,
  SOLDIER_RADIUS,
  takeBack,
  type FrostWorks,
  type Maker,
  type WorksStep,
} from "./frostWorks";

const BOLT = 0x9ad8ff;
const TURN = Math.PI * 2;
/** How far the opening of the storm is seen (m). */
const SEEN = 7;
/** Height of a triangle of the lattice whose sides are 1. */
const ROW = Math.sqrt(3) / 2;
/** The six sites next to one, as steps along the lattice's two axes. */
const NEXT = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
] as const;
/** So many sites round the hero's own are looked at, and how much a neighbour counts (m of the way there). */
const LOOK = 2;
const COMPANY = 1.6;
/** Rods that nobody has toppled go down one after the other, so many seconds apart. */
const SINKS = 0.45;
const APART = 0.28;
/** One that he plants in need is there so soon (s). */
const HASTE = 0.35;
/** Once he has fallen they fall as well, so many seconds apart, and the sun comes through as far as this (m). */
const FOLLOWS = 0.22;
const DAWN = 7;
/** How often the hammer strikes the crowd on its way (s), and how hard (times a common enemy's HP). */
const TICK = 0.1;
const CLEAVES = 1.5;

/** falls: on its way out of the sky; topples: the hero has pushed it over; sinks: it is no longer needed. */
export type RodState = "falls" | "stands" | "topples" | "sinks";

export interface Rod {
  readonly id: number;
  readonly by: Maker;
  readonly x: number;
  readonly z: number;
  /** Its site on the lattice. */
  readonly q: number;
  readonly r: number;
  state: RodState;
  left: number;
  /** How far the hero has pushed it over already (seconds), and which way it leans from them. */
  held: number;
  way: number;
  /** It shelters from his ultimate and cannot be pushed over. */
  kept: boolean;
  /** The small stroke it comes down with. */
  readonly mark: Hazard | null;
  readonly markId: number;
}

/** Lightning that will run from one rod to the next. */
export interface Line {
  readonly a: Rod;
  readonly b: Rod;
  readonly mark: Hazard;
  readonly markId: number;
  /** Seconds until it does. */
  left: number;
}

export interface Cloud {
  readonly by: Maker;
  x: number;
  z: number;
  /** Seconds until its shadow darkens; once it does (`gathers`), until lightning falls. */
  left: number;
  gathers: boolean;
  /** Seconds since it came up. */
  age: number;
}

export interface Hammer {
  readonly by: Maker;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  state: "out" | "hangs" | "back";
  /** Out: how far it still flies (m). Hanging in the air: for how long (s). */
  left: number;
  /** Where the hero stood as it turned: it comes back through there. */
  bendX: number;
  bendZ: number;
  bent: boolean;
  /** Seconds until it can strike the hero, and the crowd, again. */
  again: number;
  tick: number;
}

/** The `nth` of those that are no longer needed goes back into the ground, after the others. */
function sink(rod: Rod, nth: number): void {
  if (rod.state === "sinks") return;
  // (One that has not come down yet never does.)
  if (rod.state === "falls" && rod.mark) takeBack(rod.mark, rod.markId);
  rod.left = rod.state === "falls" ? 0 : SINKS + APART * nth;
  rod.state = "sinks";
  rod.kept = false;
}

/** 雷霆守望者's rods and the lightning between them, his clouds and his hammer. */
export class Storm {
  readonly rods: Rod[] = [];
  readonly lines: Line[] = [];
  readonly clouds: Cloud[] = [];
  hammer: Hammer | null = null;
  /** For so long (s) no cloud strikes: he is about to do worse. */
  hushed = 0;
  /** Whose it is, while he stands. */
  private master: Maker | null = null;
  private nextId = 1;
  private clock = 0;
  /** The lattice: a site of it, and the way its first axis points. */
  private fromX = 0;
  private fromZ = 0;
  private cos = 1;
  private sin = 0;
  /** The soldiers the hammer has struck on this leg of its way. */
  private readonly struck = new Set<number>();
  private readonly site = { q: 0, r: 0, x: 0, z: 0 };

  constructor(private readonly works: FrostWorks) {}

  get busy(): boolean {
    return this.master !== null || this.rods.length > 0;
  }

  // ---- What his brain asks for ----

  /** It opens over him: the lattice is laid with (x, z) in the middle of one of its triangles, turned by `turn`. */
  open(by: Maker, x: number, z: number, turn: number): void {
    this.cos = Math.cos(turn);
    this.sin = Math.sin(turn);
    const [u, v] = [-ROD.apart / 2, (-ROD.apart * ROW) / 3];
    this.fromX = x + u * this.cos - v * this.sin;
    this.fromZ = z + u * this.sin + v * this.cos;
    this.works.hazards.cues?.emit("frostStorm", by.x, by.z, SEEN);
  }

  /** How many of his rods stand, or soon will. */
  standing(by: Maker): number {
    let n = 0;
    for (const rod of this.rods) if (rod.by === by && (rod.state === "stands" || rod.state === "falls")) n++;
    return n;
  }

  /**
   * One more rod, at the site near the hero that has the most neighbours; with `distance` rather at one about
   * so far away. `gentle`: it only rises there, and strikes nobody.
   */
  plant(by: Maker, now: number, hx: number, hz: number, distance = 0, gentle = false): Rod | null {
    if (!this.findSite(hx, hz, distance)) return null;
    this.master = by;
    const { q, r, x, z } = this.site;
    const left = gentle ? HASTE : ROD.warn;
    const spot = { shape: "circle", x, z, radius: ROD.blast, color: BOLT } as const;
    const mark = gentle ? null : this.works.strike(by, now, ROD.warn, ROD.damage, spot);
    const place = { id: this.nextId++, by, x, z, q, r, mark, markId: mark?.id ?? 0 };
    const rod: Rod = { ...place, state: "falls", left, held: 0, way: 0, kept: false };
    this.rods.push(rod);
    return rod;
  }

  /** Announce lightning along every line between two neighbours that stand; returns how many there are. */
  charge(by: Maker, now: number): number {
    const before = this.lines.length;
    for (const a of this.rods) {
      if (a.state !== "stands" || a.by !== by) continue;
      for (const b of this.rods) {
        if (b.id <= a.id || b.state !== "stands" || !this.adjacent(a, b)) continue;
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const mark = this.works.strike(by, now, ROD.lineWarn, ROD.lineDamage, {
          shape: "line",
          x: a.x,
          z: a.z,
          dirX: dx,
          dirZ: dz,
          length: Math.hypot(dx, dz),
          width: ROD.lineWidth,
          color: BOLT,
          // (How it comes down is drawn from its cue.)
          look: "steel",
        });
        this.lines.push({ a, b, mark, markId: mark.id, left: ROD.lineWarn });
      }
    }
    const n = this.lines.length - before;
    if (n > 0) {
      const { x, z } = this.lines[before].a;
      this.works.hazards.cues?.emit("frostHum", x, z, n, ROD.lineWarn);
    }
    return n;
  }

  /**
   * His ultimate spares the ground round one rod only: of those that stand the one that is neither at the
   * hero's feet nor too far to run to. The others go down one by one; is there none, he plants one.
   */
  shelter(by: Maker, now: number, hx: number, hz: number, near: number, far: number): Rod | null {
    let best: Rod | null = null;
    let least = Infinity;
    for (const rod of this.rods) {
      if (rod.by !== by || (rod.state !== "stands" && rod.state !== "falls")) continue;
      const d = Math.hypot(rod.x - hx, rod.z - hz);
      if (d > far || Math.abs(d - near) >= least) continue;
      least = Math.abs(d - near);
      best = rod;
    }
    best ??= this.plant(by, now, hx, hz, near, true);
    let n = 0;
    for (const rod of this.rods) if (rod !== best && rod.by === by && rod.state !== "topples") sink(rod, n++);
    if (best) best.kept = true;
    return best;
  }

  /** So many clouds of his wander over the field. */
  gather(by: Maker, n: number, x: number, z: number): void {
    for (let k = this.clouds.length; k < n; k++) {
      const a = (k / n) * TURN;
      const left = CLOUD.every * (0.6 + k * 0.45);
      this.clouds.push({ by, x: x + Math.cos(a) * 5, z: z + Math.sin(a) * 5, left, gathers: false, age: 0 });
    }
  }

  hurl(by: Maker, x: number, z: number, dirX: number, dirZ: number): void {
    this.struck.clear();
    const start = {
      state: "out",
      left: HAMMER.reach,
      bendX: x,
      bendZ: z,
      bent: false,
      again: 0,
      tick: 0,
    } as const;
    this.hammer = { by, x, z, dirX, dirZ, ...start };
    this.works.hazards.cues?.emit("frostHammer", x, z, HAMMER.reach, Math.atan2(dirZ, dirX));
  }

  // ---- What happens by itself ----

  update(step: WorksStep): void {
    if (this.master && this.works.placeOf(this.master) < 0) this.dawn(this.master);
    this.clock += step.dt;
    this.hushed = Math.max(0, this.hushed - step.dt);
    for (let k = this.rods.length - 1; k >= 0; k--)
      if (!this.holds(this.rods[k], step)) this.rods.splice(k, 1);
    for (let k = this.lines.length - 1; k >= 0; k--)
      if (!this.strikes(this.lines[k], step)) this.lines.splice(k, 1);
    for (let k = 0; k < this.clouds.length; k++) this.wanders(this.clouds[k], k, step);
    if (this.hammer && !this.flies(this.hammer, step)) this.hammer = null;
  }

  withdraw(uid: number): void {
    const { master } = this;
    if (master && master.uid === uid && this.works.placeOf(master) < 0) this.dawn(master);
    else this.drop(uid);
  }

  /** His rods sink back into the ground; everything else is gone at once. */
  private drop(uid: number): void {
    let n = 0;
    for (const rod of this.rods) if (rod.by.uid === uid && rod.state !== "topples") sink(rod, n++);
    for (let k = this.lines.length - 1; k >= 0; k--)
      if (this.lines[k].a.by.uid === uid) this.lines.splice(k, 1);
    for (let k = this.clouds.length - 1; k >= 0; k--)
      if (this.clouds[k].by.uid === uid) this.clouds.splice(k, 1);
    if (this.hammer?.by.uid === uid) this.hammer = null;
  }

  clear(): void {
    this.rods.length = this.lines.length = this.clouds.length = 0;
    this.hammer = null;
    this.hushed = this.clock = 0;
    this.master = null;
  }

  /** He has fallen: his rods fall away from him, one after the other, and it is still. */
  private dawn(by: Maker): void {
    let n = 0;
    for (const rod of this.rods) {
      if (rod.by !== by || rod.state !== "stands") continue;
      rod.state = "topples";
      rod.held = 0;
      rod.left = ROD.falls + FOLLOWS * n++;
      rod.way = Math.atan2(rod.z - by.z, rod.x - by.x);
    }
    this.drop(by.uid);
    this.master = null;
    this.works.hazards.cues?.emit("frostDawn", by.x, by.z, DAWN);
  }

  // ---- The lattice ----

  private adjacent(a: Rod, b: Rod): boolean {
    return NEXT.some(([q, r]) => a.q + q === b.q && a.r + r === b.r);
  }

  /** The best free site: into `site`. False when there is none. */
  private findSite(hx: number, hz: number, distance: number): boolean {
    const { cos, sin, site } = this;
    const [dx, dz] = [hx - this.fromX, hz - this.fromZ];
    const r0 = Math.round((dz * cos - dx * sin) / (ROD.apart * ROW));
    const q0 = Math.round((dx * cos + dz * sin) / ROD.apart - r0 / 2);
    const { bounds } = this.works.hazards;
    let least = Infinity;
    for (let q = q0 - LOOK; q <= q0 + LOOK; q++)
      for (let r = r0 - LOOK; r <= r0 + LOOK; r++) {
        const [u, v] = [(q + r / 2) * ROD.apart, r * ROD.apart * ROW];
        const x = this.fromX + u * cos - v * sin;
        const z = this.fromZ + u * sin + v * cos;
        const d = Math.hypot(x - hx, z - hz);
        if (d < ROD.near) continue;
        if (bounds && Math.hypot(x - bounds.x, z - bounds.z) > bounds.radius - 1) continue;
        let score = Math.abs(d - distance);
        let taken = false;
        for (const rod of this.rods) {
          if (rod.q === q && rod.r === r) taken = true;
          else if (rod.state !== "sinks" && Math.hypot(rod.x - x, rod.z - z) < ROD.apart * 1.1)
            score -= COMPANY;
        }
        if (taken || score >= least) continue;
        least = score;
        Object.assign(site, { q, r, x, z });
      }
    return least < Infinity;
  }

  // ---- The rods ----

  /** One step of one rod; false: it is gone. */
  private holds(rod: Rod, { dt, now, hero, harmful }: WorksStep): boolean {
    const { x, z } = hero.position;
    const { cues } = this.works.hazards;
    const d = Math.hypot(x - rod.x, z - rod.z);
    if (rod.state !== "stands") {
      rod.left -= dt;
      if (rod.left > 0) return true;
      if (rod.state !== "falls") return false;
      rod.state = "stands";
      cues?.emit("frostRod", rod.x, rod.z);
      return true;
    }
    if (rod.kept) return true;
    if (d > ROD.far) {
      sink(rod, 0);
      return true;
    }
    const pushed = harmful && d <= ROD.reach;
    rod.held = pushed ? rod.held + dt : Math.max(0, rod.held - dt * 1.5);
    if (pushed) rod.way = Math.atan2(rod.z - z, rod.x - x);
    if (rod.held >= ROD.holds) this.topple(rod, now);
    return true;
  }

  /** The hero has pushed it over: its lines are gone, and what was in it strikes him who planted it. */
  private topple(rod: Rod, now: number): void {
    const { works } = this;
    const { cues } = works.hazards;
    rod.state = "topples";
    rod.left = ROD.falls;
    for (let k = this.lines.length - 1; k >= 0; k--) {
      const { a, b, mark, markId } = this.lines[k];
      if (a !== rod && b !== rod) continue;
      takeBack(mark, markId);
      this.lines.splice(k, 1);
    }
    cues?.emit("frostTopple", rod.x, rod.z);
    const i = works.placeOf(rod.by);
    if (i < 0) return;
    const { swarm } = works;
    swarm!.expose(i, now + ROD.expose);
    const [dx, dz] = [swarm!.x[i] - rod.x, swarm!.z[i] - rod.z];
    cues?.emit("frostArc", rod.x, rod.z, Math.hypot(dx, dz), Math.atan2(dz, dx));
  }

  /** The lightning of one line; false: it has come down. */
  private strikes(line: Line, { dt }: WorksStep): boolean {
    line.left -= dt;
    if (line.left > 0) return true;
    const { a, b } = line;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    this.works.hazards.cues?.emit("frostArc", a.x, a.z, Math.hypot(dx, dz), Math.atan2(dz, dx));
    return false;
  }

  // ---- The clouds ----

  /** Its shadow wanders after the hero, now over them, now beside them. */
  private wanders(cloud: Cloud, k: number, { dt, now, hero, harmful }: WorksStep): void {
    const { works } = this;
    cloud.age += dt;
    cloud.left -= dt;
    if (cloud.gathers) {
      if (cloud.left > 0) return;
      cloud.gathers = false;
      cloud.left = CLOUD.every;
      works.hazards.cues?.emit("frostCloud", cloud.x, cloud.z, CLOUD.radius);
      if (harmful) works.harm(cloud.by, cloud.x, cloud.z, CLOUD.radius, CLOUD.crowd, 2);
      return;
    }
    const a = (k / this.clouds.length) * TURN + this.clock * 0.35;
    const r = 0.6 + 2.4 * (0.5 + 0.5 * Math.sin(this.clock * 0.6 + k * 2.1));
    const { x, z } = hero.position;
    const [dx, dz] = [x + Math.cos(a) * r - cloud.x, z + Math.sin(a) * r - cloud.z];
    const d = Math.hypot(dx, dz) || 1;
    // (Far off it hurries: it is above the hero that it is wanted.)
    const go = Math.min(d, CLOUD.speed * Math.max(1, d / 6) * dt);
    cloud.x += (dx / d) * go;
    cloud.z += (dz / d) * go;
    if (cloud.left > 0 || this.hushed > 0) return;
    cloud.gathers = true;
    cloud.left = CLOUD.warn;
    const mark = { shape: "circle", x: cloud.x, z: cloud.z, radius: CLOUD.radius, color: BOLT } as const;
    works.strike(cloud.by, now, CLOUD.warn, CLOUD.damage, mark);
  }

  // ---- The hammer ----

  /** One step of its way; false: it is back in his hand. */
  private flies(hammer: Hammer, step: WorksStep): boolean {
    const { dt, now, hero } = step;
    const { works } = this;
    const i = works.placeOf(hammer.by);
    if (i < 0) return false;
    if (hammer.state === "hangs") {
      hammer.left -= dt;
      if (hammer.left <= 0) {
        hammer.state = "back";
        this.struck.clear();
        hammer.again = 0;
      }
      return true;
    }
    const go = HAMMER.speed * dt;
    if (hammer.state === "out") {
      hammer.left -= go;
      hammer.x += hammer.dirX * go;
      hammer.z += hammer.dirZ * go;
      if (hammer.left <= 0) this.turns(hammer, now, hero, i);
    } else if (!this.returns(hammer, go, i)) {
      works.hazards.cues?.emit("frostCatch", hammer.x, hammer.z);
      return false;
    }
    this.hits(hammer, step);
    return true;
  }

  /** At the end of its way it hangs in the air: where it will come back is shown. */
  private turns(hammer: Hammer, now: number, hero: Hero, i: number): void {
    const { swarm } = this.works;
    const { x, z } = hero.position;
    hammer.state = "hangs";
    hammer.left = HAMMER.hangs;
    hammer.bendX = x;
    hammer.bendZ = z;
    this.works.hazards.cues?.emit("frostTurn", hammer.x, hammer.z);
    this.leg(hammer, now, hammer.x, hammer.z, x, z);
    this.leg(hammer, now, x, z, swarm!.x[i], swarm!.z[i]);
  }

  private leg(hammer: Hammer, now: number, x: number, z: number, toX: number, toZ: number): void {
    const [dx, dz] = [toX - x, toZ - z];
    const length = Math.hypot(dx, dz);
    if (length < 0.5) return;
    this.works.warning(hammer.by, now, HAMMER.hangs + length / HAMMER.speed, {
      shape: "line",
      x,
      z,
      dirX: dx,
      dirZ: dz,
      length,
      width: HAMMER.width,
      color: BOLT,
    });
  }

  /** Through where the hero stood, and home; false: it is there. */
  private returns(hammer: Hammer, go: number, i: number): boolean {
    const { swarm } = this.works;
    const [toX, toZ] = hammer.bent ? [swarm!.x[i], swarm!.z[i]] : [hammer.bendX, hammer.bendZ];
    const [dx, dz] = [toX - hammer.x, toZ - hammer.z];
    const d = Math.hypot(dx, dz);
    if (d > go) {
      hammer.dirX = dx / d;
      hammer.dirZ = dz / d;
      hammer.x += hammer.dirX * go;
      hammer.z += hammer.dirZ * go;
      return true;
    }
    hammer.x = toX;
    hammer.z = toZ;
    if (hammer.bent) return false;
    hammer.bent = true;
    return true;
  }

  private hits(hammer: Hammer, { dt, now, hero, army, harmful }: WorksStep): void {
    if (!harmful) return;
    const { works, struck } = this;
    const { by, x, z } = hammer;
    const damage = HAMMER.damage * by.might;
    hammer.again -= dt;
    hammer.tick -= dt;
    if (
      hammer.again <= 0 &&
      Math.hypot(hero.position.x - x, hero.position.z - z) <= HAMMER.radius + HERO_RADIUS
    ) {
      hammer.again = 0.6;
      hero.takeDamage(damage, now);
    }
    for (const s of army?.list ?? []) {
      if (!s.alive || struck.has(s.uid)) continue;
      if (Math.hypot(s.position.x - x, s.position.z - z) > HAMMER.radius + SOLDIER_RADIUS) continue;
      struck.add(s.uid);
      army!.hurt(s, damage, now);
    }
    const { guest } = works.hazards;
    if (
      guest?.stands &&
      !struck.has(-1) &&
      Math.hypot(guest.x - x, guest.z - z) <= HAMMER.radius + guest.radius
    ) {
      struck.add(-1);
      guest.hurt(damage);
    }
    if (hammer.tick > 0) return;
    hammer.tick = TICK;
    works.harm(by, x, z, HAMMER.radius, CLEAVES, HAMMER.shove);
  }
}
