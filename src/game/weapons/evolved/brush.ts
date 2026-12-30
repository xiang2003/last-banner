import { EVOLUTIONS } from "../../../content/evolutions";
import type { Shot } from "../../../render/vfx/Shots";
import { blots, circle, forEachInside, INK, line, Stroke, type Place } from "../Brush";
import type { CombatContext, Weapon } from "../Weapon";
import { biggest, densest, turnToward } from "./targeting";

const FORMS = EVOLUTIONS.brush;
type Point = readonly [number, number];

/** 飛白: where the edge passes, dry hairs fly off to both sides. */
export class DryBrush implements Weapon {
  readonly id = "brush" as const;
  readonly form = "dryBrush" as const;
  level = 5;
  /** Metres along the way where the next pair flies off (in the order the edge comes by). */
  private last = Number.NEGATIVE_INFINITY;
  readonly stroke = new Stroke({
    passes: ({ x, z, way, at }, ctx) => {
      const { hairEvery, hairFar, hairHalf, hairDamage } = FORMS.dryBrush.stats;
      if (Math.abs(at - this.last) < hairEvery) return;
      this.last = at;
      const { swarm } = ctx;
      const far = hairFar * ctx.areaMul;
      for (const side of [-1, 1]) {
        // (Swept back a little, as hair is.)
        const out = way + side * 1.25;
        line(swarm, x, z, out, far, hairHalf * ctx.areaMul, (i) =>
          swarm.damage(i, hairDamage, swarm.x[i], swarm.z[i]),
        );
        ctx.cues?.emit("inkHair", x, z, far, out);
      }
    },
    ends: () => {
      this.last = Number.NEGATIVE_INFINITY;
    },
  });

  update(dt: number, ctx: CombatContext): void {
    this.stroke.update(dt, ctx, FORMS.dryBrush.stats);
  }

  clear(): void {
    this.stroke.clear();
    this.last = Number.NEGATIVE_INFINITY;
  }
}

/** Ponds at once. */
const MAX_PONDS = 4;

/** 潑墨: what is splashed stays as a pond that holds whoever stands in it. Every stroke ends in one. */
export class InkLake implements Weapon {
  readonly id = "brush" as const;
  readonly form = "inkLake" as const;
  level = 5;
  readonly ponds: { loop: readonly Point[]; until: number; tick: number }[] = [];
  readonly stroke = new Stroke({
    fills: (loop, ctx) => {
      const [x, z] = loop[loop.length - 1];
      this.pour(loop, x, z, ctx);
    },
    ends: (_places, ctx) => {
      const { swarm, heroX, heroZ } = ctx;
      const { blot, reach } = FORMS.inkLake.stats;
      const i = densest(swarm, heroX, heroZ, reach);
      if (i < 0) return;
      const [x, z] = [swarm.x[i], swarm.z[i]];
      this.pour(circle(x, z, blot * ctx.areaMul), x, z, ctx);
    },
  });

  update(dt: number, ctx: CombatContext): void {
    const { stats } = FORMS.inkLake;
    this.stroke.update(dt, ctx, stats);
    const { swarm, now } = ctx;
    for (let k = this.ponds.length - 1; k >= 0; k--) {
      const pond = this.ponds[k];
      if (now >= pond.until) {
        this.ponds.splice(k, 1);
        continue;
      }
      pond.tick -= dt;
      if (pond.tick > 0) continue;
      pond.tick += stats.tick;
      forEachInside(swarm, pond.loop, (i) => {
        swarm.root(i, now + stats.tick * 1.2);
        swarm.chill(i, now + INK.slows);
        swarm.damage(i, stats.drown, swarm.x[i], swarm.z[i]);
      });
    }
  }

  clear(): void {
    this.stroke.clear();
    this.ponds.length = 0;
  }

  private pour(loop: readonly Point[], x: number, z: number, ctx: CombatContext): void {
    if (this.ponds.length >= MAX_PONDS) this.ponds.shift();
    this.ponds.push({ loop, until: ctx.now + FORMS.inkLake.stats.lasts, tick: 0.2 });
    blots(loop, x, z, ctx, "inkPond");
  }
}

/** Links of the dragon's body, and how far apart they are (m). */
const LINKS = 13;
const GAP = 0.5;
/** How it winds as it hunts: how far off its way (radians), and how quickly. */
const WIND = { by: 0.5, rate: 6.5 };
const TURN = 5;
/** It looks for prey this far about the hero (m), this often (s). */
const HUNT = { reach: 9, every: 0.25 };
const INK_LIGHT = 0x9fb4ff;

/** 龍蛇: every third stroke gets up, swims its own way once more as a dragon, and goes hunting beyond. */
export class InkDragon implements Weapon {
  readonly id = "brush" as const;
  readonly form = "inkDragon" as const;
  level = 5;
  /** The head is the first link. */
  readonly x = new Float32Array(LINKS);
  readonly z = new Float32Array(LINKS);
  /** Seconds left to it (0: there is none). */
  left = 0;
  /** The stroke it swims along first, and how far it has come (m along the hero's way). */
  private way: readonly Place[] = [];
  private along = 0;
  private heading = 0;
  private look = 0;
  private tx = 0;
  private tz = 0;
  private readonly bitten = new Map<number, number>();
  private readonly links: (Shot | null)[] = [];
  readonly stroke = new Stroke({
    ends: (places, ctx) => {
      if (this.stroke.finished % FORMS.inkDragon.stats.every === 0) this.rise(places, ctx);
    },
  });

  update(dt: number, ctx: CombatContext): void {
    this.stroke.update(dt, ctx, FORMS.inkDragon.stats);
    if (this.left > 0) this.swim(dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.stroke.clear();
    this.sink(ctx);
  }

  private rise(places: readonly Place[], ctx: CombatContext): void {
    if (places.length === 0) return;
    this.sink(ctx);
    this.way = [...places];
    const [first] = this.way;
    this.along = first.at;
    this.x.fill(first.x);
    this.z.fill(first.z);
    this.heading = first.way;
    this.look = 0;
    this.left = FORMS.inkDragon.stats.hunts;
    ctx.cues?.emit("dragonRise", first.x, first.z, 1.6, first.way);
  }

  private swim(dt: number, ctx: CombatContext): void {
    const { stats } = FORMS.inkDragon;
    const { x, z } = this;
    // Along the stroke first; its time only runs once it is through with that.
    this.along += stats.speed * dt;
    const k0 = this.way.findIndex((p) => p.at >= this.along);
    let heading = this.heading;
    if (k0 >= 0) {
      const next = this.way[k0];
      const before = this.way[Math.max(0, k0 - 1)];
      const share = next.at > before.at ? (this.along - before.at) / (next.at - before.at) : 1;
      x[0] = before.x + (next.x - before.x) * share;
      z[0] = before.z + (next.z - before.z) * share;
      this.heading = heading = turnToward(this.heading, next.way, TURN * 3 * dt);
    } else {
      this.left -= dt;
      this.look -= dt;
      if (this.look <= 0) {
        this.look = HUNT.every;
        this.hunt(ctx);
      }
      const to = Math.atan2(this.tz - z[0], this.tx - x[0]);
      this.heading = turnToward(this.heading, to, TURN * dt);
      heading = this.heading + WIND.by * Math.sin(ctx.now * WIND.rate);
      x[0] += Math.cos(heading) * stats.speed * dt;
      z[0] += Math.sin(heading) * stats.speed * dt;
    }
    for (let k = 1; k < LINKS; k++) {
      const [gx, gz] = [x[k] - x[k - 1], z[k] - z[k - 1]];
      const g = Math.hypot(gx, gz);
      if (g <= GAP) continue;
      x[k] = x[k - 1] + (gx / g) * GAP;
      z[k] = z[k - 1] + (gz / g) * GAP;
    }
    this.bite(ctx);
    if (this.left <= 0) {
      ctx.cues?.emit("dragonSinks", x[0], z[0], 1.4);
      this.sink(ctx);
    } else this.draw(heading, ctx);
  }

  /** After the biggest about, or where most of them are. */
  private hunt({ swarm, heroX, heroZ }: CombatContext): void {
    const big = biggest(swarm, heroX, heroZ, HUNT.reach);
    const i = big >= 0 ? big : densest(swarm, this.x[0], this.z[0], HUNT.reach);
    [this.tx, this.tz] = i < 0 ? [heroX, heroZ] : [swarm.x[i], swarm.z[i]];
  }

  /** Its jaws and its body: whoever it touches, now and then. */
  private bite(ctx: CombatContext): void {
    const { stats } = FORMS.inkDragon;
    const { swarm, now } = ctx;
    for (let k = 0; k < LINKS; k += 3) {
      swarm.forEachAliveInRadius(this.x[k], this.z[k], stats.girth * ctx.areaMul, (i) => {
        const uid = swarm.uid[i];
        if (now < (this.bitten.get(uid) ?? 0)) return;
        this.bitten.set(uid, now + stats.biteEvery);
        ctx.cues?.emit("dragonBite", swarm.x[i], swarm.z[i]);
        swarm.damage(i, stats.bite, swarm.x[i], swarm.z[i]);
      });
    }
  }

  private draw(heading: number, ctx: CombatContext): void {
    const { effects, now } = ctx;
    if (!effects) return;
    for (let k = 0; k < LINKS; k++) {
      this.links[k] ??= effects.acquireShot(k === 0 ? "inkDragon" : "inkScale", INK_LIGHT);
      const shot = this.links[k];
      if (!shot) continue;
      const ahead = k === 0 ? heading : Math.atan2(this.z[k - 1] - this.z[k], this.x[k - 1] - this.x[k]);
      shot.position.set(this.x[k], 0.75 + 0.28 * Math.sin(now * 7 - k * 0.75), this.z[k]);
      shot.rotation.set(0, -ahead - Math.PI / 2, 0);
      // Thickest behind the neck, then thinner and thinner.
      shot.scale.setScalar(k === 0 ? 1.35 : (1.3 - 0.08 * Math.max(0, k - 2)) * (k === 1 ? 0.9 : 1));
    }
  }

  private sink(ctx: Pick<CombatContext, "effects">): void {
    for (const shot of this.links) if (shot) ctx.effects?.releaseShot(shot);
    this.links.length = 0;
    this.way = [];
    this.left = 0;
    this.bitten.clear();
  }
}
