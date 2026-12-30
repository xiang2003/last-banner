import { WEAPONS, type BrushStats } from "../../content/upgrades";
import type { EnemySwarm } from "../EnemySwarm";
import { biggest, densest, segmentDistance } from "./evolved/targeting";
import { nextCooldown, type CombatContext, type Weapon } from "./Weapon";

/** The ink stays so long (s) and slows whoever stands in it, looked at so often (s). */
export const INK = { lasts: 5, every: 0.25, slows: 0.45 } as const;
/** Metres between two places of a stroke. */
const SPACING = 0.4;
/** The edge runs along it so fast (m/s). */
const EDGE = 32;
/** A loop closes where the way comes within `near` (× half width) of itself: at least so long (m), so large (m²). */
export const LOOP = { way: 4.5, area: 2.5, near: 1 } as const;
/** The blots that fill a loop: no closer together than `apart` (m), and about so many. */
const BLOTS = { apart: 0.8, most: 26, delay: 0.035 } as const;
/** The last flick of a stroke: half its width (m), and what it is worth. */
export const FLICK = { half: 0.55, mul: 1.5 } as const;

/** A line hits a body it touches: so much wider than itself (m). */
const BODY = 0.3;

export interface Place {
  x: number;
  z: number;
  /** The way the hero was going (radians), and how far they had come (m). */
  way: number;
  at: number;
  until: number;
}

type Point = readonly [number, number];

/** What a form does beside the stroke itself. */
export interface BrushHooks {
  /** The edge passes a place. */
  passes?(place: Place, ctx: CombatContext): void;
  /** A loop has been filled. */
  fills?(loop: readonly Point[], ctx: CombatContext): void;
  /** The edge has come to the end of its last run. */
  ends?(stroke: readonly Place[], ctx: CombatContext): void;
}

/** Whether (x, z) lies inside `loop`. */
export function inside(loop: readonly Point[], x: number, z: number): boolean {
  let within = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, zi] = loop[i];
    const [xj, zj] = loop[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) within = !within;
  }
  return within;
}

/** The ground `loop` encloses (m²). */
export function areaOf(loop: readonly Point[]): number {
  let sum = 0;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++)
    sum += loop[j][0] * loop[i][1] - loop[i][0] * loop[j][1];
  return Math.abs(sum) / 2;
}

/** A circle round (x, z), as a loop. */
export function circle(x: number, z: number, r: number): Point[] {
  return Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r] as const;
  });
}

/** The box round `loop`: its middle, and the radius of the circle round that. */
function bounds(loop: readonly Point[]): { x: number; z: number; r: number } {
  const [xs, zs] = [loop.map((p) => p[0]), loop.map((p) => p[1])];
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 };
}

/** Call `hit` for everybody inside `loop`. */
export function forEachInside(swarm: EnemySwarm, loop: readonly Point[], hit: (i: number) => void): void {
  const { x, z, r } = bounds(loop);
  swarm.forEachAliveInRadius(x, z, r, (i) => {
    if (inside(loop, swarm.x[i], swarm.z[i])) hit(i);
  });
}

/** Fill `loop` with blots, spreading from (fromX, fromZ), each announced as `cue`. */
export function blots(
  loop: readonly Point[],
  fromX: number,
  fromZ: number,
  { cues }: CombatContext,
  cue: "inkBlot" | "inkPond",
): void {
  if (!cues) return;
  const { x, z, r } = bounds(loop);
  const apart = Math.max(BLOTS.apart, Math.sqrt(areaOf(loop) / BLOTS.most));
  const steps = Math.ceil(r / apart);
  for (let i = -steps; i <= steps; i++)
    for (let j = -steps; j <= steps; j++) {
      // (Every other row half a step on: they cover the ground better.)
      const bx = x + (i + (j % 2 === 0 ? 0 : 0.5)) * apart;
      const bz = z + j * apart;
      if (!inside(loop, bx, bz)) continue;
      cues.emit(cue, bx, bz, apart * 0.95, Math.hypot(bx - fromX, bz - fromZ) * BLOTS.delay);
    }
}

/** The hero's way as a stroke of ink, and the edge that runs along it. Shared by 潑墨揮毫 and its forms. */
export class Stroke {
  readonly places: Place[] = [];
  /** Strokes finished so far. */
  finished = 0;
  private walked = 0;
  private started = false;
  private px = 0;
  private pz = 0;
  private timer = 1;
  private wet = 0;
  /** A new loop has to begin after here (m along the way). */
  private freeFrom = 0;
  /** The edge at work: where it is (m along the way), and how many runs are left after this one. */
  private edge: { at: number; back: boolean; left: number; hit: Set<number> } | null = null;

  constructor(private readonly hooks: BrushHooks = {}) {}

  update(dt: number, ctx: CombatContext, spec: BrushStats): void {
    const { heroX, heroZ, now, swarm } = ctx;
    const half = spec.half * ctx.areaMul;
    this.walk(heroX, heroZ, half, spec, ctx);
    while (this.places.length > 0 && now >= this.places[0].until) this.places.shift();
    this.wet -= dt;
    if (this.wet <= 0) {
      this.wet += INK.every;
      for (let k = 0; k < this.places.length; k += 2) {
        const { x, z } = this.places[k];
        swarm.forEachAliveInRadius(x, z, half, (i) => swarm.chill(i, now + INK.slows));
      }
    }
    this.timer -= dt;
    if (this.timer <= 0 && !this.edge && this.places.length > 0) {
      this.timer = nextCooldown(ctx, spec.cooldown);
      // However often it runs, the last run is toward the hero: that is where it flicks.
      const back = spec.strokes % 2 === 0;
      const at = back ? this.tip!.at + 0.01 : this.places[0].at - 0.01;
      this.edge = { at, back, left: spec.strokes - 1, hit: new Set() };
    }
    if (this.edge) this.cut(dt, half, spec, ctx);
  }

  clear(): void {
    this.places.length = 0;
    this.edge = null;
    this.started = false;
    this.walked = this.wet = this.freeFrom = this.finished = 0;
    this.timer = 1;
  }

  /** Where the brush is: the last place laid. */
  get tip(): Place | undefined {
    return this.places[this.places.length - 1];
  }

  /** Lay ink where the hero has gone, and see whether the way has come back to itself. */
  private walk(x: number, z: number, half: number, spec: BrushStats, ctx: CombatContext): void {
    if (!this.started) {
      this.started = true;
      [this.px, this.pz] = [x, z];
      this.lay(x, z, 0, half, ctx);
      return;
    }
    const [dx, dz] = [x - this.px, z - this.pz];
    const step = Math.hypot(dx, dz);
    if (step < SPACING) {
      // Standing still, the brush keeps dripping where it is.
      const tip = this.tip;
      if (!tip) this.lay(x, z, 0, half, ctx);
      else if (tip.until - ctx.now < INK.lasts - 0.8) {
        tip.until = ctx.now + INK.lasts;
        ctx.cues?.emit("inkLaid", tip.x, tip.z, half, tip.way);
      }
      return;
    }
    // (Carried far at once, by a rift or a charge, the hero does not draw a line there.)
    const jumped = step > 3;
    if (jumped) this.freeFrom = this.walked;
    this.walked += step;
    [this.px, this.pz] = [x, z];
    this.lay(x, z, Math.atan2(dz, dx), half, ctx);
    if (!jumped) this.close(half, spec, ctx);
  }

  private lay(x: number, z: number, way: number, half: number, ctx: CombatContext): void {
    this.places.push({ x, z, way, at: this.walked, until: ctx.now + INK.lasts });
    ctx.cues?.emit("inkLaid", x, z, half, way);
  }

  /** The way has come back to itself: what it goes round is splashed with ink. */
  private close(half: number, spec: BrushStats, ctx: CombatContext): void {
    const { places } = this;
    const { x, z, at } = this.tip!;
    let best = -1;
    let least = LOOP.near * half;
    for (let k = 0; k < places.length; k++) {
      const p = places[k];
      if (p.at < this.freeFrom) continue;
      if (at - p.at < LOOP.way) break;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d <= least) [best, least] = [k, d];
    }
    if (best < 0) return;
    const loop = places.slice(best).map((p) => [p.x, p.z] as const);
    const area = areaOf(loop);
    if (area < LOOP.area) return;
    this.freeFrom = at;
    const { swarm } = ctx;
    forEachInside(swarm, loop, (i) => swarm.damage(i, spec.splash, swarm.x[i], swarm.z[i]));
    const middle = bounds(loop);
    ctx.cues?.emit("inkSplash", middle.x, middle.z, Math.sqrt(area / Math.PI));
    if (this.hooks.fills) this.hooks.fills(loop, ctx);
    else blots(loop, x, z, ctx, "inkBlot");
  }

  /** The edge runs on, over every place between where it was and where it is. */
  private cut(dt: number, half: number, spec: BrushStats, ctx: CombatContext): void {
    const edge = this.edge!;
    const { swarm } = ctx;
    const from = edge.at;
    edge.at += (edge.back ? -EDGE : EDGE) * dt;
    const [low, high] = edge.back ? [edge.at, from] : [from, edge.at];
    for (const p of this.places) {
      if (edge.back ? p.at < low || p.at >= high : p.at <= low || p.at > high) continue;
      swarm.forEachAliveInRadius(p.x, p.z, half, (i) => {
        const uid = swarm.uid[i];
        if (edge.hit.has(uid)) return;
        edge.hit.add(uid);
        // (Cut where it stands: no shove, or the ink would empty itself.)
        swarm.damage(i, spec.damage, swarm.x[i], swarm.z[i]);
      });
      ctx.cues?.emit("inkEdge", p.x, p.z, half, edge.back ? p.way + Math.PI : p.way);
      this.hooks.passes?.(p, ctx);
    }
    const first = this.places[0];
    const tip = this.tip;
    if (!first || !tip) this.edge = null;
    else if (edge.back ? edge.at <= first.at : edge.at >= tip.at) {
      if (edge.left > 0) {
        edge.left--;
        edge.back = !edge.back;
        edge.hit.clear();
        return;
      }
      this.edge = null;
      this.finished++;
      if (spec.flick > 0) this.flick(tip, spec, ctx);
      this.hooks.ends?.(this.places, ctx);
    }
  }

  /** The stroke's end flies on, at the biggest about or where most of them are. */
  private flick(end: Place, spec: BrushStats, ctx: CombatContext): void {
    const { swarm } = ctx;
    const far = spec.flick * ctx.areaMul;
    const big = biggest(swarm, end.x, end.z, far);
    const i = big >= 0 ? big : densest(swarm, end.x, end.z, far);
    if (i < 0) return;
    const way = Math.atan2(swarm.z[i] - end.z, swarm.x[i] - end.x);
    const damage = spec.damage * FLICK.mul;
    line(swarm, end.x, end.z, way, far, FLICK.half * ctx.areaMul, (j) =>
      swarm.damage(j, damage, end.x, end.z),
    );
    ctx.cues?.emit("inkFlick", end.x, end.z, far, way);
  }
}

/** Call `hit` for everybody within `half` of the line from (x, z), `far` m long. */
export function line(
  swarm: EnemySwarm,
  x: number,
  z: number,
  way: number,
  far: number,
  half: number,
  hit: (i: number) => void,
): void {
  const [tx, tz] = [x + Math.cos(way) * far, z + Math.sin(way) * far];
  swarm.forEachAliveInRadius((x + tx) / 2, (z + tz) / 2, far / 2 + half, (i) => {
    if (segmentDistance(swarm.x[i], swarm.z[i], x, z, tx, tz) <= half + BODY) hit(i);
  });
}

/** 潑墨揮毫: the hero's way is a stroke of ink. Its edge runs along it again and again; a loop is filled with ink. */
export class InkBrush implements Weapon {
  readonly id = "brush" as const;
  level = 1;
  readonly stroke = new Stroke();

  update(dt: number, ctx: CombatContext): void {
    this.stroke.update(dt, ctx, WEAPONS.brush.levels[this.level - 1]);
  }

  clear(): void {
    this.stroke.clear();
  }
}
