import { EVOLUTIONS } from "../../../content/evolutions";
import { QUAKE_COLOR, slam } from "../HammerQuake";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

const BOLT = 0x9ad8ff;
const BRIGHT = 0xeef8ff;

const MAX_LINES = 12;
/** Enemies one fissure remembers having hit (each is hit once). */
const LINE_HITS = 40;
/** Sample spacing along a fissure's new length (m). */
const LINE_STEP = 0.5;

/**
 * 地裂: the slam splits the ground; fissures run outward in six directions (turned a little each
 * slam) and hurt everything along them as they open.
 */
export class Fissure implements Weapon {
  readonly id = "quake" as const;
  readonly form = "fissure" as const;
  level = 5;
  private timer = 0.8;
  private turn = 0;
  private lines = 0;
  private readonly ox = new Float32Array(MAX_LINES);
  private readonly oz = new Float32Array(MAX_LINES);
  private readonly dx = new Float32Array(MAX_LINES);
  private readonly dz = new Float32Array(MAX_LINES);
  private readonly done = new Float32Array(MAX_LINES);
  private readonly length = new Float32Array(MAX_LINES);
  private readonly hits = new Uint32Array(MAX_LINES * LINE_HITS);
  private readonly hitCount = new Uint8Array(MAX_LINES);

  /** Fissures still opening (for tests). */
  get opening(): number {
    return this.lines;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.quake.fissure.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, s.cooldown);
      const radius = s.radius * ctx.areaMul;
      slam(swarm, heroX, heroZ, radius, s.damage, now + s.root);
      ctx.effects?.blast(heroX, heroZ, radius, QUAKE_COLOR, 0.3);
      ctx.cues?.emit("quake", heroX, heroZ, radius);
      for (let k = 0; k < s.lines && this.lines < MAX_LINES; k++) {
        const a = this.turn + (k * Math.PI * 2) / s.lines;
        const l = this.lines++;
        this.ox[l] = heroX;
        this.oz[l] = heroZ;
        this.dx[l] = Math.cos(a);
        this.dz[l] = Math.sin(a);
        this.done[l] = 0;
        this.length[l] = s.lineLength * ctx.areaMul;
        this.hitCount[l] = 0;
        // The rift's middle; its size is the half-length it tears out each way.
        const half = this.length[l] / 2;
        // Every other line shows its rift: three effects, not six, are enough to read.
        if (k % 2 === 0)
          ctx.cues?.emit("fissure", heroX + this.dx[l] * half, heroZ + this.dz[l] * half, half, a);
      }
      this.turn += Math.PI / s.lines;
    }
    this.open(dt, ctx);
  }

  clear(): void {
    this.timer = 0.8;
    this.lines = 0;
  }

  private open(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.quake.fissure.stats;
    const width = s.lineWidth * ctx.areaMul;
    for (let l = this.lines - 1; l >= 0; l--) {
      const from = this.done[l];
      const to = Math.min(this.length[l], from + s.lineSpeed * dt);
      for (let d = from; d < to; d += LINE_STEP) this.hitAt(l, d, width, s.lineDamage, ctx);
      this.hitAt(l, to, width, s.lineDamage, ctx);
      const ox = this.ox[l];
      const oz = this.oz[l];
      ctx.effects?.zap(
        ox + this.dx[l] * from,
        oz + this.dz[l] * from,
        ox + this.dx[l] * to,
        oz + this.dz[l] * to,
        QUAKE_COLOR,
        0.35,
      );
      this.done[l] = to;
      if (to >= this.length[l]) this.remove(l);
    }
  }

  private hitAt(l: number, d: number, width: number, damage: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    const x = this.ox[l] + this.dx[l] * d;
    const z = this.oz[l] + this.dz[l] * d;
    swarm.forEachAliveInRadius(x, z, width, (i) => {
      const uid = swarm.uid[i];
      const base = l * LINE_HITS;
      const n = this.hitCount[l];
      for (let h = 0; h < n; h++) if (this.hits[base + h] === uid) return;
      if (n < LINE_HITS) this.hits[base + this.hitCount[l]++] = uid;
      swarm.damage(i, damage, this.ox[l], this.oz[l]);
      ctx.cues?.emit("bladeHit", swarm.x[i], swarm.z[i]);
    });
  }

  private remove(l: number): void {
    const last = --this.lines;
    this.ox[l] = this.ox[last];
    this.oz[l] = this.oz[last];
    this.dx[l] = this.dx[last];
    this.dz[l] = this.dz[last];
    this.done[l] = this.done[last];
    this.length[l] = this.length[last];
    this.hits.copyWithin(l * LINE_HITS, last * LINE_HITS, last * LINE_HITS + this.hitCount[last]);
    this.hitCount[l] = this.hitCount[last];
  }
}

/** 雷神之錘: after the slam, lightning strikes the enemies around it, nearest first. */
export class ThunderGod implements Weapon {
  readonly id = "quake" as const;
  readonly form = "thunderGod" as const;
  level = 5;
  private timer = 0.8;
  private readonly near = new Int32Array(16);

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.quake.thunderGod.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer += nextCooldown(ctx, s.cooldown);
    const radius = s.radius * ctx.areaMul;
    slam(swarm, heroX, heroZ, radius, s.damage, now + s.root);
    ctx.effects?.blast(heroX, heroZ, radius, QUAKE_COLOR, 0.3);
    ctx.cues?.emit("thunderGod", heroX, heroZ, radius);
    const found = swarm.nearestAlive(heroX, heroZ, s.bolts, s.boltRange * ctx.areaMul, this.near);
    for (let k = 0; k < found; k++) {
      const i = this.near[k];
      if (!swarm.isAlive(i)) continue;
      const x = swarm.x[i];
      const z = swarm.z[i];
      swarm.damage(i, s.boltDamage, x, z);
      // From high up and a little behind: reads as a bolt from the sky on the tilted camera.
      ctx.effects?.zap(x + 0.6, z - 4, x, z, BRIGHT, 0.15);
      ctx.effects?.blast(x, z, 0.6, BOLT, 0.2);
      ctx.cues?.emit("thunder", x, z, 0.6);
    }
  }

  clear(): void {
    this.timer = 0.8;
  }
}

/**
 * 山崩: one huge, slower slam that roots for long and leaves everything it hit exposed (taking
 * more damage from every source for a few seconds).
 */
export class Avalanche implements Weapon {
  readonly id = "quake" as const;
  readonly form = "avalanche" as const;
  level = 5;
  private timer = 0.8;

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.quake.avalanche.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer += nextCooldown(ctx, s.cooldown);
    const radius = s.radius * ctx.areaMul;
    slam(swarm, heroX, heroZ, radius, s.damage, now + s.root, (i) => swarm.expose(i, now + s.exposeFor));
    ctx.effects?.blast(heroX, heroZ, radius, QUAKE_COLOR, 0.4);
    ctx.effects?.ring(heroX, heroZ, radius, 0xfff0c0, 0.4);
    ctx.cues?.emit("avalanche", heroX, heroZ, radius);
  }

  clear(): void {
    this.timer = 0.8;
  }
}
