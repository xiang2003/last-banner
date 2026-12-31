import { INK, RIFT, RIFTS } from "../../content/rifts";
import { angleFrom, turnBy } from "../angles";
import type { Heading } from "../EnemySwarm";
import { planStroke } from "./inkPlan";
import {
  cellAt,
  CELLS,
  COLOURED,
  flood,
  HALF_D,
  HALF_W,
  onPaper,
  PAINTED,
  spotOf,
  WHITE,
  within,
} from "./inkSheet";
import { between, each, type Panorama, type RiftContext, type Spot, type World } from "./world";

/** From then on (seconds in there) the picture is finished. */
const FINISHED = RIFT.seconds - RIFT.overture - INK.shows;

/** Whoever was gone round is a flower now: where, in which colour (from 1), and since when. */
export interface Blossom extends Spot {
  hue: number;
  at: number;
}

/** One of the cranes: it flies this way along its lane. */
export interface Crane extends Spot {
  way: 1 | -1;
}

/** The dragon: where its head is, where that looks, and where it has been (the last place first). */
export interface Dragon extends Spot {
  yaw: number;
  until: number;
  readonly trail: Spot[];
}

/**
 * 水墨江山: a sheet of white paper, and the hero is the brush. Wherever it runs there is ink, and when its stroke
 * comes back to what is painted already, all that it went round is painted at once. Those who wash the
 * paper white again are drawn to wet ink: a long stroke is worth more, if nobody gets through it. Gone
 * round, they are colour; run into, they spill. With the stars the picture comes to life and helps.
 */
export class Ink implements World {
  /** The middle of the paper. */
  x = 0;
  z = 0;
  /** What each cell is, in which colour (0: ink), and whether it belongs to the stroke that is still open. */
  readonly paper = new Uint8Array(CELLS);
  readonly hue = new Uint8Array(CELLS);
  readonly wet = new Uint8Array(CELLS);
  /** From when on that is to be seen (seconds in there): what was gone round fills from the brush outward. */
  readonly shows = new Float32Array(CELLS);
  /** How many cells are not white. */
  painted = 0;
  /** The largest share there has been (%). */
  best = 0;
  /** The brush is of no use until then (seconds in there). */
  dryUntil = -1;
  readonly blossoms: Blossom[] = [];
  /** What has come to life, and when the sun rose (−1: not yet). */
  readonly cranes: Crane[] = [];
  dragon: Dragon | null = null;
  sunAt = -1;
  /** Which of the pictures it is (render/inkPictures has as many as there are). */
  picture = 0;
  /** Seconds in there. */
  now = 0;
  /** When the brush was laid down (−1: not yet): from then on the camera draws back to show it all. */
  doneAt = -1;
  readonly epilogue = INK.shows;
  readonly panorama: Panorama = {
    share: 0,
    wide: 2 * (HALF_W + INK.around),
    deep: 2 * (HALF_D + INK.around),
    bare: INK.bare,
  };
  private readonly middle: Spot = { x: 0, z: 0 };
  /** The open stroke's cells, the first first; some may be white again by now. */
  private readonly stroke: number[] = [];
  private readonly at = new Float32Array(CELLS);
  private cell = -1;
  private helped = 0;
  private nextAt = 0;
  private readonly goals = new Map<number, Spot>();
  private readonly reached = new Uint8Array(CELLS);
  private plan: Spot[] = [];
  private c!: RiftContext;

  start(c: RiftContext): void {
    this.c = c;
    this.x = this.middle.x = c.hx;
    this.z = this.middle.z = c.hz;
    this.picture = Math.floor(c.rng() * 3);
    c.swarm.inked = true;
    this.brush(c.hx, c.hz, INK.first, 0, false);
    this.nextAt = INK.washers.every;
    for (let k = 0; k < INK.washers.first; k++) this.send(c);
  }

  /** Which cell is at (x, z), or −1 beside the paper; and the middle of one. */
  cellAt(x: number, z: number): number {
    return cellAt(x - this.x, z - this.z);
  }

  spotOf(cell: number): Spot {
    const { x, z } = spotOf(cell);
    return { x: this.x + x, z: this.z + z };
  }

  /** Where the brush is, and where they are who wash its work away (m from the middle of the paper). */
  get brushAt(): Spot {
    return { x: this.c.hx - this.x, z: this.c.hz - this.z };
  }

  washers(visit: (x: number, z: number) => void): void {
    const { swarm } = this.c;
    each(swarm, (i) => visit(swarm.x[i] - this.x, swarm.z[i] - this.z));
  }

  /** The camera goes along with the brush, and rests on the finished picture. */
  get eye(): Spot | undefined {
    return this.doneAt < 0 ? undefined : this.middle;
  }

  /** How much of the paper is not white (%). */
  get share(): number {
    return (100 * this.painted) / CELLS;
  }

  update(c: RiftContext): void {
    const { hero, t, dt } = c;
    // Nobody steps off the paper.
    const { position } = hero;
    const on = onPaper(position.x - this.x, position.z - this.z);
    c.hx = position.x = this.x + on.x;
    c.hz = position.z = this.z + on.z;
    this.now = t;
    if (t < 0) return;
    if (t >= FINISHED) {
      if (this.doneAt < 0) this.finish(c);
      this.panorama.share = Math.min(1, (t - this.doneAt) / (INK.shows * 0.42));
      return;
    }
    if (t >= this.nextAt) {
      this.nextAt += INK.washers.every;
      if (this.sunAt < 0 && c.swarm.count < INK.washers.most) this.send(c);
    }
    this.wash(c);
    if (t >= this.dryUntil) this.draw(c);
    this.fly(c, dt);
    this.swim(c, dt);
    this.count(c);
  }

  /** Whatever is painted is dry now, and nobody is there who would wash it. */
  private finish({ swarm, t, cues }: RiftContext): void {
    this.doneAt = t;
    this.wet.fill(0);
    this.stroke.length = 0;
    this.cranes.length = 0;
    each(swarm, (i) => {
      cues?.emit("scrollGone", swarm.x[i], swarm.z[i]);
      this.lose(swarm, i);
    });
    cues?.emit("scrollSeal", this.x, this.z, 1, Math.floor(this.share));
  }

  /** The hero's stroke goes on, and may close. */
  private draw(c: RiftContext): void {
    const { hx, hz, t, cues } = c;
    if (this.brush(hx, hz, INK.brush, t, true) > 0) cues?.emit("scrollStroke", hx, hz);
    const cell = this.cellAt(hx, hz);
    if (cell === this.cell) return;
    this.cell = cell;
    if (this.stroke.length === 0) return;
    // Back on what is dry, or across itself.
    if (!this.wet[cell]) this.close(c, true);
    else if (t - this.at[cell] > INK.crosses) this.close(c, false);
  }

  /** Paint whatever is white within `r` of (x, z). How many cells that were. */
  private brush(x: number, z: number, r: number, t: number, wet: boolean): number {
    const { paper, shows, at, stroke } = this;
    let n = 0;
    within(x - this.x, z - this.z, r, (k) => {
      if (paper[k] !== WHITE) return;
      paper[k] = PAINTED;
      shows[k] = at[k] = t;
      this.wet[k] = wet ? 1 : 0;
      if (wet) stroke.push(k);
      n++;
    });
    this.painted += n;
    return n;
  }

  /**
   * Whatever is white and cannot be reached from the paper's edge any more is painted, and whoever stands there
   * is a splash of colour. The stroke is dry then; `anyway`: also if it went round nothing.
   */
  private close(c: RiftContext, anyway: boolean): void {
    const { paper, shows, reached } = this;
    flood(paper, reached);
    let [filled, x, z] = [0, 0, 0];
    for (let k = 0; k < CELLS; k++) {
      if (paper[k] !== WHITE || reached[k]) continue;
      const spot = this.spotOf(k);
      paper[k] = PAINTED;
      shows[k] = c.t + Math.hypot(spot.x - c.hx, spot.z - c.hz) / INK.spreads;
      // (Marked for those who stand there.)
      reached[k] = 2;
      filled++;
      x += spot.x;
      z += spot.z;
    }
    this.painted += filled;
    if (!anyway && filled === 0) return;
    for (const k of this.stroke) this.wet[k] = 0;
    this.stroke.length = 0;
    if (filled === 0) return;
    c.cues?.emit("scrollFill", x / filled, z / filled, Math.sqrt(filled / Math.PI) * INK.cell, filled);
    each(c.swarm, (i) => {
      const k = this.cellAt(c.swarm.x[i], c.swarm.z[i]);
      if (k >= 0 && reached[k] === 2) this.splash(c, i);
    });
  }

  /** Enemy `i` is nothing but colour now. */
  private splash({ swarm, t, cues }: RiftContext, i: number): void {
    const { paper, hue, shows } = this;
    const [x, z] = [swarm.x[i], swarm.z[i]];
    const which = 1 + (swarm.uid[i] % INK.hues);
    within(x - this.x, z - this.z, INK.splash, (k, d) => {
      if (paper[k] === WHITE) {
        this.painted++;
        shows[k] = t + d / INK.spreads;
      }
      paper[k] = COLOURED;
      hue[k] = which;
      this.wet[k] = 0;
    });
    this.blossoms.push({ x, z, hue: which, at: t });
    this.lose(swarm, i);
    cues?.emit("scrollBloom", x, z, INK.splash, which);
  }

  private lose(swarm: RiftContext["swarm"], i: number): void {
    this.goals.delete(swarm.uid[i]);
    swarm.dismiss(i);
  }

  /** Another one who washes the paper, from its edge. */
  private send(c: RiftContext): void {
    const { swarm, rng, crowd } = c;
    const { off, pace } = INK.washers;
    let spot: Spot = { x: this.x, z: this.z };
    for (let k = 0; k < 12; k++) {
      const along = rng() * 2 - 1;
      const side = rng() < 0.5 ? -1 : 1;
      spot =
        rng() < HALF_D / (HALF_W + HALF_D)
          ? { x: this.x + side * (HALF_W + 0.6), z: this.z + along * HALF_D }
          : { x: this.x + along * HALF_W, z: this.z + side * (HALF_D + 0.6) };
      if (Math.hypot(spot.x - c.hx, spot.z - c.hz) > off) break;
    }
    const i = swarm.spawnAt(spot.x, spot.z, 1e6, crowd[Math.floor(rng() * crowd.length)], this.x, this.z);
    if (i < 0) return;
    swarm.hasten(i, (pace * between(rng, 0.9, 1.1)) / swarm.speedOf(i));
    swarm.mark[i] = 0;
    this.aim(c, i);
  }

  /** Where it goes next: to wet ink, if there is much of it, or to whatever is painted near by. */
  private aim({ swarm, rng }: RiftContext, i: number): void {
    const { paper, stroke, goals } = this;
    const [x, z] = [swarm.x[i], swarm.z[i]];
    const wet = stroke.length > INK.fresh && rng() < INK.thirst;
    let goal: Spot | null = null;
    let least = Infinity;
    for (let k = 0; k < 10; k++) {
      const cell = wet ? stroke[Math.floor(rng() * stroke.length)] : Math.floor(rng() * CELLS);
      if (paper[cell] !== PAINTED && k < 9) continue;
      const spot = this.spotOf(cell);
      const d = Math.hypot(spot.x - x, spot.z - z);
      if (d >= least) continue;
      least = d;
      goal = spot;
    }
    if (goal) goals.set(swarm.uid[i], goal);
  }

  /** They wash as they walk, until they are ink themselves; whoever runs into one is splashed. */
  private wash(c: RiftContext): void {
    const { swarm, t, hx, hz, cues } = c;
    const { paper, goals } = this;
    each(swarm, (i) => {
      const [x, z] = [swarm.x[i], swarm.z[i]];
      if (t >= this.dryUntil && Math.hypot(x - hx, z - hz) < INK.touch) {
        this.clean(x, z, INK.spill);
        this.dryUntil = t + INK.dry;
        this.lose(swarm, i);
        cues?.emit("scrollSpill", x, z, INK.spill);
        return;
      }
      swarm.mark[i] += this.clean(x, z, INK.washers.wide);
      if (swarm.mark[i] >= INK.washers.holds) {
        this.lose(swarm, i);
        cues?.emit("scrollGone", x, z);
        return;
      }
      const goal = goals.get(swarm.uid[i]);
      const there = goal && Math.hypot(goal.x - x, goal.z - z) < INK.cell;
      if (!goal || there || paper[this.cellAt(goal.x, goal.z)] === WHITE) this.aim(c, i);
    });
  }

  /** Ink within `r` of (x, z) is gone. How many cells that were. */
  private clean(x: number, z: number, r: number): number {
    const { paper, wet } = this;
    let n = 0;
    within(x - this.x, z - this.z, r, (k) => {
      if (paper[k] !== PAINTED) return;
      paper[k] = WHITE;
      wet[k] = 0;
      n++;
    });
    this.painted -= n;
    return n;
  }

  /** The more there is of the picture, the more of it is alive. */
  private count(c: RiftContext): void {
    const share = Math.floor(this.share);
    if (share > this.best) {
      c.score(share - this.best);
      this.best = share;
    }
    const { marks } = RIFTS.ink;
    while (this.helped < marks.length && this.best >= marks[this.helped]) {
      this.helped++;
      if (this.helped === 1) this.call(c);
      else if (this.helped === 2) this.wake(c);
      else this.dawn(c);
    }
  }

  /** ★: cranes, each along a lane with much white in it. */
  private call({ cues, hx, hz }: RiftContext): void {
    const { paper, cranes } = this;
    const { many, apart, from } = INK.cranes;
    const { wide: across, deep: lines, cell: size } = INK;
    const white = Array.from({ length: lines }, (_, j) => {
      let n = 0;
      for (let i = 0; i < across; i++) if (paper[j * across + i] === WHITE) n++;
      return n;
    });
    const lanes: number[] = [];
    const order = white.map((_, j) => j).toSorted((a, b) => white[b] - white[a] || a - b);
    for (const j of order) {
      if (lanes.length === many) break;
      if (j > 0 && j < lines - 1 && lanes.every((o) => Math.abs(o - j) * size >= apart)) lanes.push(j);
    }
    lanes.forEach((j, k) => {
      const way = k % 2 ? -1 : 1;
      const x = this.x - way * (HALF_W + from + k * 1.6);
      cranes.push({ x, z: this.spotOf(j * across).z, way });
    });
    cues?.emit("scrollCranes", hx, hz);
  }

  private fly({ t }: RiftContext, dt: number): void {
    const { cranes } = this;
    const { speed, wide, from } = INK.cranes;
    for (let k = cranes.length - 1; k >= 0; k--) {
      const crane = cranes[k];
      crane.x += crane.way * speed * dt;
      this.brush(crane.x, crane.z, wide, t, false);
      if ((crane.x - this.x) * crane.way > HALF_W + from + 2) cranes.splice(k, 1);
    }
  }

  /** ★★: a dragon comes in over the edge that is farthest from the hero. */
  private wake({ cues, hx, t }: RiftContext): void {
    const side = hx > this.x ? -1 : 1;
    const x = this.x + side * (HALF_W + 3);
    this.dragon = { x, z: this.z, yaw: side > 0 ? Math.PI : 0, until: t + INK.dragon.seconds, trail: [] };
    cues?.emit("scrollDragon", x, this.z);
  }

  /** It swims to white paper that lies before it rather than behind, swaying; at the end off into the distance. */
  private swim({ t, rng }: RiftContext, dt: number): void {
    const { dragon, paper } = this;
    if (!dragon) return;
    const { speed, turns, wide, sways, joints, joint } = INK.dragon;
    if (t < dragon.until) {
      let want = dragon.yaw;
      let least = Infinity;
      for (let k = 0; k < 14; k++) {
        const cell = Math.floor(rng() * CELLS);
        if (paper[cell] !== WHITE) continue;
        const spot = this.spotOf(cell);
        const way = Math.atan2(spot.z - dragon.z, spot.x - dragon.x);
        const cost =
          Math.hypot(spot.x - dragon.x, spot.z - dragon.z) + 5 * Math.abs(angleFrom(dragon.yaw, way));
        if (cost < least) [least, want] = [cost, way];
      }
      dragon.yaw = turnBy(dragon.yaw, want, turns * dt);
    }
    const way = dragon.yaw + sways * Math.sin(t * 5);
    dragon.x += Math.cos(way) * speed * dt;
    dragon.z += Math.sin(way) * speed * dt;
    const [last] = dragon.trail;
    if (!last || Math.hypot(last.x - dragon.x, last.z - dragon.z) > joint / 4) {
      dragon.trail.unshift({ x: dragon.x, z: dragon.z });
      if (dragon.trail.length > joints * 4) dragon.trail.length = joints * 4;
    }
    if (t < dragon.until) this.brush(dragon.x, dragon.z, wide, t, false);
    if (t > dragon.until + 4) this.dragon = null;
  }

  /** ★★★: the sun comes up over the picture, and nobody has water any more. */
  private dawn({ swarm, t, cues }: RiftContext): void {
    this.sunAt = t;
    cues?.emit("scrollSun", this.x, this.z - HALF_D * 0.6);
    each(swarm, (i) => {
      cues?.emit("scrollGone", swarm.x[i], swarm.z[i]);
      this.lose(swarm, i);
    });
  }

  heading(i: number, way: Heading): void {
    const { swarm } = this.c;
    const goal = this.goals.get(swarm.uid[i]);
    const dx = goal ? goal.x - swarm.x[i] : 0;
    const dz = goal ? goal.z - swarm.z[i] : 0;
    const d = Math.hypot(dx, dz) || 1;
    way.x = dx / d;
    way.z = dz / d;
  }

  /** Once round something white and back, corner by corner. */
  lure(c: RiftContext): Spot | null {
    if (this.doneAt >= 0) return { x: c.hx, z: c.hz };
    const { plan } = this;
    while (plan.length > 0 && Math.hypot(plan[0].x - c.hx, plan[0].z - c.hz) < INK.bot.near) plan.shift();
    if (plan.length === 0) {
      const here = { x: c.hx - this.x, z: c.hz - this.z };
      const next = planStroke(this.paper, here, c.hero.speed, FINISHED - c.t, c.rng);
      this.plan = next.map(({ x, z }) => ({ x: this.x + x, z: this.z + z }));
    }
    return this.plan[0] ?? null;
  }
}
