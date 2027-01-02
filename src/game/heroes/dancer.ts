import { BALANCE } from "../../content/balance";
import { BEAT_HINT, bladesOf, DANCE, flightOf, petalsAt, reachOf } from "../../content/dancer";
import type { HeroId } from "../../content/heroes";
import type { Cues } from "../cues";
import type { DamageMeter } from "../DamageMeter";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import type { MoveVector } from "../Input";
import { inOutline, outlineArea } from "../weapons/fused/outline";
import { Crescents } from "./crescents";
import { Dues } from "./dues";
import { findLoops, nearestOnPath, newLoops, type Nearest } from "./path";

/** What the dance needs of the run; the session hands it over. */
export interface DanceHost {
  hero: Hero;
  swarm: EnemySwarm;
  cues?: Cues;
  meter: DamageMeter;
  /** HP of a common (1×) enemy now. */
  baseHp(): number;
  level(): number;
  /** The levels of all her weapons together. */
  arms(): number;
  /** 鏡中之我: her reflection dances along on the other side of the mirror (it runs along x at `line`). */
  mirror?(): Readonly<{ line: number; uid: number }> | null;
  announce?(text: string): void;
}

/** steps: footprints bloom; figure: the blade is under way; breath: none bloom yet. */
export type DancePhase = "steps" | "figure" | "breath";

/** One footprint more than the chain holds: the one at her feet when the dance ends. */
export const MOST_PETALS = DANCE.most + 1;
export const MOST_LOOPS = 4;
const MOST_CUT = 512;
/** She stands on her last footprint when it is this near (m). */
const ON_IT = 0.25;

/**
 * 步步生花, the dancer's trait: her steps leave footprints of light, and when she stops or turns sharply a
 * blade runs along them from the oldest to the newest. If the chain has closed itself, what lies inside
 * is cut as well (圓舞). Simulation only; render/DancerView draws it.
 */
export class Dance {
  active = false;
  phase: DancePhase = "steps";
  /** The footprints, oldest first, and when each bloomed (the dance's clock). */
  readonly x = new Float32Array(MOST_PETALS);
  readonly z = new Float32Array(MOST_PETALS);
  readonly at = new Float32Array(MOST_PETALS);
  /** Which foot (0, 1). */
  readonly odd = new Uint8Array(MOST_PETALS);
  count = 0;
  /** Where the chain has closed itself. */
  readonly loops = newLoops(MOST_LOOPS);
  /** The dance's own clock, and when the last figure set out. */
  t = 0;
  begunAt = -Infinity;
  /** How far beside the line this figure cuts, and what it does. */
  reach = 0;
  damage = 0;
  /** Figures and round dances of this run. */
  figures = 0;
  rounds = 0;
  /** The petals she has for keeping the beat, and how long the last figure came after the one before (s). */
  beat = 0;
  private gap = 0;
  private hinted = false;
  /** Where the mirror stands, if this figure is danced on both sides of it. */
  line: number | null = null;
  private reflection = 0;

  private source: HeroId = "blademaster";
  /** 沙盤推演: she keeps to her square, and the flowers bloom where they fall. */
  private rooted = false;
  /** Where the stride is counted from. */
  private lastX = 0;
  private lastZ = 0;
  /** Where she was a step ago. */
  private wasX = 0;
  private wasZ = 0;
  private stoodFor = 0;
  private foot = 0;
  /** Whom the blade will cut, and when. */
  private readonly cuts = new Dues(MOST_CUT);
  /** Footprints the blade has come past. */
  private passed = 0;
  private readonly nearest: Nearest = { off: 0, along: 0 };

  /** The blade flying on after a figure. */
  readonly crescents: Crescents;

  constructor(private readonly host: DanceHost) {
    this.crescents = new Crescents(host.swarm, (i) => this.strike(i, DANCE.flightDamage));
  }

  reset(dances: boolean, source: HeroId, rooted = false): void {
    this.active = dances;
    this.source = source;
    this.rooted = rooted;
    this.t = 0;
    this.begunAt = -Infinity;
    this.figures = this.rounds = this.beat = this.gap = 0;
    this.line = null;
    this.hinted = false;
    this.clear();
  }

  /** The chain is gone, and so is a figure under way: she is somewhere else now. */
  clear(): void {
    this.count = this.loops.count = 0;
    this.cuts.clear();
    this.crescents.clear();
    this.stoodFor = 0;
    this.phase = "steps";
    this.lastX = this.wasX = this.host.hero.position.x;
    this.lastZ = this.wasZ = this.host.hero.position.z;
  }

  /** Somebody has fallen at (x, z): whoever does not walk has a flower there, the first of them from her own feet on. */
  fell(x: number, z: number): void {
    if (!this.active || !this.rooted || this.phase !== "steps") return;
    if (this.count === 0) this.put(this.host.hero.position.x, this.host.hero.position.z);
    // (Two who fall on one spot leave one.)
    if (Math.hypot(x - this.lastX, z - this.lastZ) >= DANCE.rooted.apart) this.bloom(x, z);
  }

  /** A blow has landed: the last footprints are gone, and the stride is counted anew from here. */
  hurt(): void {
    if (!this.active || this.rooted || this.phase !== "steps" || this.count === 0) return;
    this.count = Math.max(0, this.count - DANCE.lost);
    this.lastX = this.host.hero.position.x;
    this.lastZ = this.host.hero.position.z;
    findLoops(this.x, this.z, this.count, DANCE.near, DANCE.apart, this.loops);
    this.host.cues?.emit("petalsLost", this.lastX, this.lastZ, 1, this.count);
  }

  /** A step of the run; `move` is where she is being moved to (0, 0: nowhere). */
  update(dt: number, move: MoveVector): void {
    if (!this.active) return;
    this.t += dt;
    this.host.meter.tick("trait", this.source, dt);
    // (Into 通天塔 and out of it, up again after a fall: she was put there, and her steps lead nowhere.)
    const { x, z } = this.host.hero.position;
    if (Math.hypot(x - this.wasX, z - this.wasZ) > BALANCE.crowd.leap) this.clear();
    this.wasX = x;
    this.wasZ = z;
    this.crescents.update(dt, DANCE.flightSpeed);
    if (this.phase === "figure") this.cut();
    if (this.phase === "breath" && this.t - this.begunAt >= DANCE.breath) this.clear();
    if (this.phase !== "steps") return;
    if (this.rooted) this.wait();
    else this.step(dt, move);
  }

  /** On her square she waits for enough flowers, or until no more have come for a while. */
  private wait(): void {
    const { most, patience } = DANCE.rooted;
    const last = this.count - 1;
    if (last < DANCE.least - 1) return;
    if (last >= most || this.t - this.at[last] >= patience) this.begin(this.x[last], this.z[last]);
  }

  private step(dt: number, move: MoveVector): void {
    const { x, z } = this.host.hero.position;
    const stands = move.x === 0 && move.z === 0;
    this.stoodFor = stands ? this.stoodFor + dt : 0;
    if (this.count >= DANCE.least && (this.stoodFor >= DANCE.stop || (!stands && this.turned(move)))) {
      this.begin(x, z);
      return;
    }
    if (this.stoodFor >= DANCE.wither) this.count = this.loops.count = 0;
    if (Math.hypot(x - this.lastX, z - this.lastZ) >= DANCE.stride) this.bloom(x, z);
  }

  /** Whether `move` leads sharply away from the last stretch of the chain. */
  private turned(move: MoveVector): boolean {
    const n = this.count - 1;
    const dx = this.x[n] - this.x[n - 1];
    const dz = this.z[n] - this.z[n - 1];
    const long = Math.hypot(dx, dz) * Math.hypot(move.x, move.z);
    return dx * move.x + dz * move.z < Math.cos(DANCE.turn) * long;
  }

  /** A footprint at (x, z); with the chain full, the oldest fades. */
  private bloom(x: number, z: number): void {
    if (this.count >= petalsAt(this.host.level())) this.fade();
    this.put(x, z);
    const closed = this.loops.count;
    const now = findLoops(this.x, this.z, this.count, DANCE.near, DANCE.apart, this.loops);
    this.host.cues?.emit("petal", x, z, 1, this.count);
    if (now > closed) this.tell("danceClosed", now - 1, this.count);
  }

  private put(x: number, z: number): void {
    this.x[this.count] = this.lastX = x;
    this.z[this.count] = this.lastZ = z;
    this.odd[this.count] = this.foot = 1 - this.foot;
    this.at[this.count++] = this.t;
  }

  /** The oldest footprint is gone. */
  private fade(): void {
    this.x.copyWithin(0, 1, this.count);
    this.z.copyWithin(0, 1, this.count);
    this.at.copyWithin(0, 1, this.count);
    this.odd.copyWithin(0, 1, this.count);
    this.count--;
  }

  /** The dance ends in its figure: whom the blade will cut on its way along the chain is settled now. */
  private begin(x: number, z: number): void {
    const { swarm, cues } = this.host;
    const end = this.count - 1;
    if (Math.hypot(x - this.x[end], z - this.z[end]) > ON_IT) this.put(x, z);
    const n = this.count;
    this.phase = "figure";
    this.keepBeat(this.t - this.begunAt);
    this.begunAt = this.t;
    const mirror = this.host.mirror?.() ?? null;
    this.line = mirror?.line ?? null;
    this.reflection = mirror?.uid ?? 0;
    this.figures++;
    this.reach = reachOf(n);
    const arms = 1 + DANCE.perWeaponLevel * Math.max(0, this.host.arms() - 1);
    const beat = 1 + DANCE.perBeat * this.beat;
    this.damage = (DANCE.damage + DANCE.damagePerPetal * n) * arms * beat;
    findLoops(this.x, this.z, n, DANCE.near, DANCE.apart, this.loops);
    this.cuts.clear();
    this.passed = 0;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const wide = this.reach + swarm.kinds[swarm.kind[i]].radius;
      const at = nearestOnPath(this.x, this.z, n, swarm.x[i], swarm.z[i], this.nearest);
      if (at.off > wide && this.line !== null && swarm.uid[i] !== this.reflection)
        nearestOnPath(this.x, this.z, n, swarm.x[i], 2 * this.line - swarm.z[i], at);
      if (at.off > wide) continue;
      this.cuts.add(swarm, i, this.t + (at.along / (n - 1)) * DANCE.run);
    }
    cues?.emit("figure", x, z, this.reach, n);
  }

  /** The figure comes `gap` seconds after the last one: in the beat, or out of it. */
  private keepBeat(gap: number): void {
    const { x, z } = this.host.hero.position;
    if (gap > DANCE.rest) {
      this.beat = this.gap = 0;
      return;
    }
    const even = this.gap > 0 && Math.abs(gap - this.gap) <= this.gap * DANCE.uneven;
    this.beat = Math.max(0, Math.min(DANCE.beats, this.beat + (even ? 1 : -1)));
    this.gap = gap;
    if (!even) return;
    this.host.cues?.emit("danceBeat", x, z, 1, this.beat);
    if (!this.hinted) this.host.announce?.(BEAT_HINT);
    this.hinted = true;
  }

  /** The blade runs on: whoever it has come to is cut; at the end of the chain comes 圓舞. */
  private cut(): void {
    const { swarm, cues } = this.host;
    const along = Math.min(1, (this.t - this.begunAt) / DANCE.run) * (this.count - 1);
    for (; this.passed <= along; this.passed++) {
      const k = this.passed;
      cues?.emit("blossom", this.x[k], this.z[k], this.reach, this.way(k));
    }
    this.cuts.pay(swarm, this.t, (i) => this.strike(i, 1));
    if (this.t - this.begunAt < DANCE.run) return;
    if (this.loops.count > 0) this.round();
    this.fly();
    this.phase = "breath";
  }

  /** From the last footprint the blade flies on. */
  private fly(): void {
    const { crescents, count, host } = this;
    const x = this.x[count - 1];
    const z = this.z[count - 1];
    const way = this.way(count - 1);
    const range = flightOf(count);
    const n = bladesOf(count);
    crescents.launch(x, z, way, this.reach, range, n, DANCE.spread);
    for (let k = 0; k < n; k++)
      host.cues?.emit("danceCrescent", x, z, range, way + (k - (n - 1) / 2) * DANCE.spread);
  }

  /** 圓舞: everybody inside a loop, once, however many loops they are in. */
  private round(): void {
    const { swarm } = this.host;
    let cut = 0;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i) || !this.caught(i)) continue;
      this.strike(i, DANCE.round);
      cut++;
    }
    this.rounds++;
    for (let k = 0; k < this.loops.count; k++) this.tell("roundDance", k, cut);
  }

  /** Whether enemy `i` is inside a loop, on this side of the mirror or on the other. */
  private caught(i: number): boolean {
    const { x, z, uid } = this.host.swarm;
    if (this.inside(x[i], z[i])) return true;
    return this.line !== null && uid[i] !== this.reflection && this.inside(x[i], 2 * this.line - z[i]);
  }

  /** Whether (x, z) is inside one of the loops. */
  inside(x: number, z: number): boolean {
    const { from, to, count } = this.loops;
    for (let k = 0; k < count; k++) if (inOutline(this.x, this.z, from[k], to[k], x, z, 0)) return true;
    return false;
  }

  /** Where the chain leads at footprint `k` (radians). */
  private way(k: number): number {
    const to = Math.min(this.count - 1, k + 1);
    return Math.atan2(this.z[to] - this.z[to - 1], this.x[to] - this.x[to - 1]);
  }

  private strike(i: number, times: number): void {
    const { swarm } = this.host;
    const big = swarm.common(i) ? 1 : DANCE.big;
    swarm.sourceKind = "trait";
    swarm.source = this.source;
    const from = this.host.hero.position;
    swarm.damage(i, this.damage * times * big * this.host.baseHp(), from.x, from.z);
    swarm.sourceKind = "weapon";
    swarm.source = "";
  }

  /** A moment of loop `k`, told at its middle. */
  private tell(cue: "danceClosed" | "roundDance", k: number, value: number): void {
    const from = this.loops.from[k];
    const to = this.loops.to[k];
    let x = 0;
    let z = 0;
    for (let p = from; p <= to; p++) {
      x += this.x[p];
      z += this.z[p];
    }
    const n = to - from + 1;
    const size = Math.sqrt(outlineArea(this.x, this.z, from, to) / Math.PI);
    this.host.cues?.emit(cue, x / n, z / n, size, value);
  }
}
