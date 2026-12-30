import { AVALANCHE, TOTEM } from "../../../content/lands/frost/works";
import type { EnemySwarm } from "../../EnemySwarm";
import type { Hazard } from "../../Hazards";
import {
  HERO_RADIUS,
  SOLDIER_RADIUS,
  takeBack,
  type FrostWorks,
  type Maker,
  type WorksStep,
} from "./frostWorks";

const ICE = 0xbfe4ff;
const BONE = 0xd8cdb0;
const TURN = Math.PI * 2;
/** Snow trickles onto the lane this often (s), and the front is seen and heard anew this often (m). */
const TRICKLE = 0.12;
const ROLLS = 1.3;
/** Where the `k`th bit of snow falls: spread evenly, and never twice at the same place. */
const GOLDEN = 0.618034;
const SILVER = 0.754878;
const BREAKS = 0.4;

/** An avalanche: called for a while, then on its way along its lane. */
export interface Slide {
  readonly by: Maker;
  /** The middle of the lane, and which way it runs. */
  readonly x: number;
  readonly z: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly mark: Hazard;
  readonly markId: number;
  state: "calls" | "runs";
  /** Seconds until it sets out. */
  left: number;
  /** How far along the lane the front is (m from its middle). */
  front: number;
  /** Has it struck the hero, and his general? And whom of the crowd (uids)? */
  hero: boolean;
  guest: boolean;
  readonly struck: Set<number>;
  tick: number;
  bits: number;
}

export interface Totem {
  readonly by: Maker;
  readonly x: number;
  readonly z: number;
  state: "rises" | "stands" | "breaks";
  left: number;
  /** For how long somebody has stood beside it (s). */
  held: number;
  zone: Hazard | null;
  zoneId: number;
}

/** 獸人先知's avalanche and his totems of bone. */
export class Snow {
  readonly slides: Slide[] = [];
  readonly totems: Totem[] = [];
  /** The slide whose front is passing over the crowd now, and how far it goes in this step. */
  private passing: Slide | null = null;
  private from = 0;
  private to = 0;
  private now = 0;

  constructor(private readonly works: FrostWorks) {}

  get busy(): boolean {
    return this.slides.length + this.totems.length > 0;
  }

  /** The lane through (x, z) along (dirX, dirZ) is announced; soon the snow comes down it. */
  call(by: Maker, now: number, x: number, z: number, dirX: number, dirZ: number): Slide {
    const { reach, half, warn } = AVALANCHE;
    const mark = this.works.warning(by, now, warn + (reach * 2) / AVALANCHE.speed, {
      shape: "line",
      x: x - dirX * reach,
      z: z - dirZ * reach,
      dirX,
      dirZ,
      length: reach * 2,
      width: half,
      color: ICE,
    });
    const lane = { by, x, z, dirX, dirZ, mark, markId: mark.id } as const;
    const slide: Slide = {
      ...lane,
      state: "calls",
      left: warn,
      front: -reach,
      hero: false,
      guest: false,
      struck: new Set(),
      tick: 0,
      bits: 0,
    };
    this.slides.push(slide);
    return slide;
  }

  /** He has lost the thread before it set out: nothing comes. */
  breakOff(uid: number): void {
    for (let k = this.slides.length - 1; k >= 0; k--) {
      const slide = this.slides[k];
      if (slide.by.uid !== uid || slide.state !== "calls") continue;
      takeBack(slide.mark, slide.markId);
      this.slides.splice(k, 1);
    }
  }

  /** Three totems grow out of the ground round (x, z), the first of them at the heading `turn`. */
  raise(by: Maker, x: number, z: number, turn: number): void {
    const { bounds, cues } = this.works.hazards;
    for (let k = 0; k < TOTEM.count; k++) {
      const a = turn + (k / TOTEM.count) * TURN;
      const [tx, tz] = [x + Math.cos(a) * TOTEM.apart, z + Math.sin(a) * TOTEM.apart];
      if (bounds && Math.hypot(tx - bounds.x, tz - bounds.z) > bounds.radius - 0.6) continue;
      this.totems.push({
        by,
        x: tx,
        z: tz,
        state: "rises",
        left: TOTEM.rises,
        held: 0,
        zone: null,
        zoneId: 0,
      });
      cues?.emit("frostTotem", tx, tz, TOTEM.radius);
    }
  }

  update(step: WorksStep): void {
    for (let k = this.slides.length - 1; k >= 0; k--)
      if (!this.comes(this.slides[k], step)) this.slides.splice(k, 1);
    for (let k = this.totems.length - 1; k >= 0; k--)
      if (!this.holds(this.totems[k], step)) this.totems.splice(k, 1);
  }

  /** What he has called does not come, and his totems fall to pieces. (Snow that is on its way comes down.) */
  withdraw(uid: number): void {
    this.breakOff(uid);
    for (const totem of this.totems)
      if (totem.by.uid === uid && totem.state !== "breaks") this.shatter(totem);
  }

  /** Nor does the snow that is on its way: a duel begins. */
  halt(uid: number): void {
    for (let k = this.slides.length - 1; k >= 0; k--)
      if (this.slides[k].by.uid === uid) this.slides.splice(k, 1);
    this.withdraw(uid);
  }

  clear(): void {
    this.slides.length = this.totems.length = 0;
  }

  // ---- The avalanche ----

  /** One step of one of them; false: it is over. */
  private comes(slide: Slide, step: WorksStep): boolean {
    const { cues } = this.works.hazards;
    const { half, reach, speed } = AVALANCHE;
    const way = Math.atan2(slide.dirZ, slide.dirX);
    slide.tick -= step.dt;
    if (slide.state === "calls") {
      slide.left -= step.dt;
      if (slide.tick <= 0) {
        slide.tick = TRICKLE;
        const k = ++slide.bits;
        // More and more of it, the nearer the snow is to coming down.
        const along = (((k * GOLDEN) % 1) - 0.5) * 18;
        const across = (((k * SILVER) % 1) - 0.5) * 2 * half;
        const x = slide.x + slide.dirX * along - slide.dirZ * across;
        const z = slide.z + slide.dirZ * along + slide.dirX * across;
        cues?.emit("frostTrickle", x, z, 1 - slide.left / AVALANCHE.warn, way);
      }
      if (slide.left <= 0) {
        slide.state = "runs";
        slide.tick = 0;
      }
      return true;
    }
    const from = slide.front;
    slide.front += speed * step.dt;
    if (step.harmful) this.sweep(slide, from, step);
    if (Math.floor(slide.front / ROLLS) > Math.floor(from / ROLLS))
      cues?.emit(
        "frostAvalanche",
        slide.x + slide.dirX * slide.front,
        slide.z + slide.dirZ * slide.front,
        half,
        way,
      );
    return slide.front < reach;
  }

  /** Everybody the front passes over in this step is struck, and whoever is close behind it goes with it. */
  private sweep(slide: Slide, from: number, { dt, now, hero, army }: WorksStep): void {
    const { half, behind, drags } = AVALANCHE;
    const damage = AVALANCHE.damage * slide.by.might;
    const { dirX, dirZ, front } = slide;
    const place = (x: number, z: number, r: number): number => {
      const [dx, dz] = [x - slide.x, z - slide.z];
      // How far behind the front it is (m), or far off when it is not in the lane.
      return Math.abs(dx * dirZ - dz * dirX) > half + r * 0.5 ? Infinity : front - (dx * dirX + dz * dirZ);
    };
    const go = drags * dt;
    const off = place(hero.position.x, hero.position.z, HERO_RADIUS);
    if (off >= -HERO_RADIUS && off <= behind) {
      if (!slide.hero) hero.takeDamage(damage, now);
      slide.hero = true;
      // (A giant stands like a rock.)
      if (!hero.guard) {
        hero.position.x += dirX * go;
        hero.position.z += dirZ * go;
      }
    }
    for (const s of army?.list ?? []) {
      if (!s.alive) continue;
      const back = place(s.position.x, s.position.z, SOLDIER_RADIUS);
      if (back < 0 || back > behind) continue;
      if (back <= front - from) army!.hurt(s, damage, now);
      s.position.x += dirX * go;
      s.position.z += dirZ * go;
    }
    const { guest } = this.works.hazards;
    if (guest?.stands && !slide.guest) {
      const back = place(guest.x, guest.z, guest.radius);
      if (back >= 0 && back <= behind) {
        slide.guest = true;
        guest.hurt(damage);
      }
    }
    const { swarm } = this.works;
    if (!swarm) return;
    this.passing = slide;
    this.from = from;
    this.to = front;
    this.now = now;
    swarm.forEachAliveInRadius(slide.x + dirX * front, slide.z + dirZ * front, half + 0.6, this.carry);
    this.passing = null;
  }

  /** One of the crowd whom the front reaches in this step. */
  private readonly carry = (i: number): void => {
    const slide = this.passing!;
    const swarm = this.works.swarm!;
    const { dirX, dirZ, by } = slide;
    const [dx, dz] = [swarm.x[i] - slide.x, swarm.z[i] - slide.z];
    const along = dx * dirX + dz * dirZ;
    if (along <= this.from || along > this.to || Math.abs(dx * dirZ - dz * dirX) > AVALANCHE.half) return;
    // (Thrown on before it, one may be reached by it again.)
    if (swarm.uid[i] === by.uid || slide.struck.has(swarm.uid[i])) return;
    slide.struck.add(swarm.uid[i]);
    this.throwOn(swarm, i, dirX, dirZ, by.baseHp * AVALANCHE.crowd);
  };

  private throwOn(swarm: EnemySwarm, i: number, dirX: number, dirZ: number, damage: number): void {
    const { carries, air, daze, drags } = AVALANCHE;
    const [x, z] = [swarm.x[i], swarm.z[i]];
    if (!swarm.common(i)) {
      swarm.shove(i, x - dirX, z - dirZ, drags);
      swarm.chill(i, this.now + 1.5);
      swarm.damage(i, damage * 2, x - dirX, z - dirZ);
      return;
    }
    if (swarm.damage(i, damage, x - dirX, z - dirZ)) swarm.fling(i, air);
    else swarm.toss(i, x + dirX * carries, z + dirZ * carries, air, daze);
  }

  // ---- The totems ----

  /** One step of one of them; false: it is gone. */
  private holds(totem: Totem, { dt, now, hero, army, harmful }: WorksStep): boolean {
    const { hazards } = this.works;
    totem.left -= dt;
    if (totem.state === "rises") {
      if (totem.left > 0) return true;
      totem.state = "stands";
      totem.left = TOTEM.lies;
      const { actor } = hazards;
      hazards.actor = totem.by.uid;
      const { x, z } = totem;
      const spot = { shape: "circle", x, z, radius: TOTEM.radius, color: BONE } as const;
      totem.zone = hazards.zone(now, TOTEM.lies, TOTEM.slow, spot);
      totem.zoneId = totem.zone.id;
      hazards.actor = actor;
      return true;
    }
    if (totem.state === "breaks" || totem.left <= 0) return totem.left > 0;
    const beside = (x: number, z: number) => Math.hypot(x - totem.x, z - totem.z) <= TOTEM.reach;
    const held =
      harmful &&
      (beside(hero.position.x, hero.position.z) ||
        (army?.list.some((s) => s.alive && beside(s.position.x, s.position.z)) ?? false));
    totem.held = held ? totem.held + dt : 0;
    if (totem.held < TOTEM.holds) return true;
    this.shatter(totem);
    hazards.cues?.emit("frostTotemBreak", totem.x, totem.z);
    return true;
  }

  private shatter(totem: Totem): void {
    if (totem.zone) takeBack(totem.zone, totem.zoneId);
    totem.zone = null;
    totem.state = "breaks";
    totem.left = BREAKS;
  }
}
