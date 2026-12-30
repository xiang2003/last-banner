import { EVOLUTIONS } from "../../../content/evolutions";
import { GLYPHS, lit, type Glyph } from "../../../content/glyphs";
import { Battery, type Burst } from "../Fireworks";
import type { CombatContext, Weapon } from "../Weapon";
import { densest } from "./targeting";

const FORMS = EVOLUTIONS.fireworks;

/** Little bursts on their way, and fountains standing, at once. */
const MAX_SMALL = 64;
const MAX_TREES = 10;
/** Seconds until what a burst throws out bursts itself, and between one of them and the next. */
const SMALL = { after: 0.26, apart: 0.035 };

/** 滿天星: every burst throws out small ones all about it. */
export class Starfield implements Weapon {
  readonly id = "fireworks" as const;
  readonly form = "starfield" as const;
  level = 5;
  readonly battery = new Battery();
  private readonly small: { x: number; z: number; at: number; hue: number }[] = [];

  update(dt: number, ctx: CombatContext): void {
    const { stats } = FORMS.starfield;
    this.battery.update(dt, ctx, stats, (b) => this.scatter(b, ctx));
    const { swarm, now } = ctx;
    for (let k = this.small.length - 1; k >= 0; k--) {
      const { x, z, at, hue } = this.small[k];
      if (now < at) continue;
      this.small.splice(k, 1);
      const radius = stats.smallRadius * ctx.areaMul;
      swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.damage(i, stats.smallDamage, x, z));
      ctx.cues?.emit("skySmall", x, z, radius, hue);
    }
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.battery.clear(ctx);
    this.small.length = 0;
  }

  private scatter({ x, z, radius, hue }: Burst, { now }: CombatContext): void {
    const { small, spread } = FORMS.starfield.stats;
    for (let k = 0; k < small && this.small.length < MAX_SMALL; k++) {
      // (Turned a little from one burst to the next, so that they never line up.)
      const a = (k / small) * Math.PI * 2 + hue * 0.5;
      const far = radius * spread;
      const at = now + SMALL.after + k * SMALL.apart;
      this.small.push({ x: x + Math.cos(a) * far, z: z + Math.sin(a) * far, at, hue: hue + 1 + (k % 2) });
    }
  }
}

interface Tree {
  x: number;
  z: number;
  until: number;
  tick: number;
  spark: number;
}

const near = new Int32Array(12);

/** 火樹銀花: where a rocket comes down it takes root, and sprays for a while. */
export class SilverTree implements Weapon {
  readonly id = "fireworks" as const;
  readonly form = "silverTree" as const;
  level = 5;
  readonly battery = new Battery();
  readonly trees: Tree[] = [];

  update(dt: number, ctx: CombatContext): void {
    const { stats } = FORMS.silverTree;
    const { swarm, now } = ctx;
    this.battery.update(dt, ctx, stats, ({ x, z, hue }) => {
      if (this.trees.length >= MAX_TREES) this.trees.shift();
      this.trees.push({ x, z, until: now + stats.lasts, tick: 0, spark: stats.sparkEvery });
      ctx.cues?.emit("treeGrows", x, z, stats.sprayRadius * ctx.areaMul, hue);
    });
    for (let k = this.trees.length - 1; k >= 0; k--) {
      const t = this.trees[k];
      if (now >= t.until) {
        this.trees.splice(k, 1);
        continue;
      }
      t.tick -= dt;
      t.spark -= dt;
      const wide = stats.sprayRadius * ctx.areaMul;
      if (t.tick <= 0) {
        t.tick += stats.tick;
        swarm.forEachAliveInRadius(t.x, t.z, wide, (i) =>
          swarm.damage(i, stats.spray, swarm.x[i], swarm.z[i]),
        );
      }
      if (t.spark <= 0) {
        t.spark += stats.sparkEvery;
        this.spray(t, wide, ctx);
      }
    }
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.battery.clear(ctx);
    this.trees.length = 0;
  }

  /** Sparks fly from it at whoever stands beyond the fountain. */
  private spray(t: Tree, wide: number, ctx: CombatContext): void {
    const { sparks, sparkDamage, sparkReach } = FORMS.silverTree.stats;
    const { swarm } = ctx;
    const found = swarm.nearestAlive(t.x, t.z, near.length, sparkReach, near);
    let n = 0;
    for (let k = found - 1; k >= 0 && n < sparks; k--) {
      const i = near[k];
      const [dx, dz] = [swarm.x[i] - t.x, swarm.z[i] - t.z];
      const d = Math.hypot(dx, dz);
      if (d <= wide) break;
      n++;
      ctx.cues?.emit("treeSpark", t.x, t.z, d, Math.atan2(dz, dx));
      swarm.damage(i, sparkDamage, t.x, t.z);
    }
  }
}

interface Written {
  glyph: Glyph;
  /** Its upper left corner. */
  x: number;
  z: number;
  cell: number;
  until: number;
  tick: number;
}

/** An enemy stands on a stroke if it is so near to a lit cell (cells). */
const EDGE = [
  [0, 0],
  [0.6, 0],
  [-0.6, 0],
  [0, 0.6],
  [0, -0.6],
] as const;

/** 萬壽無疆: every third salvo writes a character on the ground; its strokes burn. */
export class Longevity implements Weapon {
  readonly id = "fireworks" as const;
  readonly form = "longevity" as const;
  level = 5;
  readonly battery = new Battery();
  readonly written: Written[] = [];
  /** Salvos seen so far, and characters written. */
  private seen = 0;
  private wrote = 0;

  update(dt: number, ctx: CombatContext): void {
    const { stats } = FORMS.longevity;
    this.battery.update(dt, ctx, stats);
    if (this.battery.salvos !== this.seen) {
      this.seen = this.battery.salvos;
      if (this.seen % stats.every === 0) this.write(ctx);
    }
    const { swarm, now } = ctx;
    for (let k = this.written.length - 1; k >= 0; k--) {
      const w = this.written[k];
      if (now >= w.until) {
        this.written.splice(k, 1);
        continue;
      }
      w.tick -= dt;
      if (w.tick > 0) continue;
      w.tick += stats.tick;
      const half = (w.glyph.rows.length * w.cell) / 2;
      swarm.forEachAliveInRadius(w.x + half, w.z + half, half * 1.45, (i) => {
        const col = (swarm.x[i] - w.x) / w.cell;
        const row = (swarm.z[i] - w.z) / w.cell;
        if (EDGE.some(([dx, dz]) => lit(w.glyph, Math.floor(col + dx), Math.floor(row + dz))))
          swarm.damage(i, stats.burn, swarm.x[i], swarm.z[i]);
      });
    }
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.battery.clear(ctx);
    this.written.length = 0;
    this.seen = this.wrote = 0;
  }

  private write(ctx: CombatContext): void {
    const { swarm, heroX, heroZ, now } = ctx;
    const { stats } = FORMS.longevity;
    const i = densest(swarm, heroX, heroZ, stats.reach);
    if (i < 0) return;
    const which = this.wrote++ % GLYPHS.length;
    const glyph = GLYPHS[which];
    const cell = stats.cell * ctx.areaMul;
    const half = (glyph.rows.length * cell) / 2;
    const [x, z] = [swarm.x[i], swarm.z[i]];
    this.written.push({ glyph, x: x - half, z: z - half, cell, until: now + stats.lasts, tick: 0.25 });
    ctx.cues?.emit("skyGlyph", x, z, cell, which);
  }
}
