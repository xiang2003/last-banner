import type * as THREE from "three";
import { EVOLUTIONS } from "../../../content/evolutions";
import { GALE_COLOR, drawSlash, slashCone, slashDirections } from "../GaleSlash";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

const MAX_SLASHES = 4;
const FRENZY_COLOR = 0xff6a5a;
/** 狂刃亂舞 shows its frenzy rising every this many stacks. */
const FRENZY_CUE_EVERY = 5;

/** Emit the slash cue at the middle of the cone. */
function cue(ctx: CombatContext, ox: number, oz: number, angle: number, reach: number): void {
  ctx.cues?.emit("galeSlash", ox + Math.cos(angle) * reach * 0.6, oz + Math.sin(angle) * reach * 0.6, reach);
}

const MAX_ECHOES = 48;

/**
 * 殘影連斬: every slash leaves afterimages that cut the same cone again a moment later, from where
 * the hero stood. The crowd in front is cut three times per swing.
 */
export class Afterimage implements Weapon {
  readonly id = "gale" as const;
  readonly form = "afterimage" as const;
  level = 5;
  private timer = 0.3;
  private readonly angles = new Float32Array(MAX_SLASHES);
  private echoes = 0;
  private readonly ex = new Float32Array(MAX_ECHOES);
  private readonly ez = new Float32Array(MAX_ECHOES);
  private readonly ea = new Float32Array(MAX_ECHOES);
  private readonly reach = new Float32Array(MAX_ECHOES);
  private readonly at = new Float32Array(MAX_ECHOES);

  /** Afterimages waiting to strike (for tests). */
  get pending(): number {
    return this.echoes;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.gale.afterimage.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) {
      const reach = s.reach * ctx.areaMul;
      const found = slashDirections(swarm, heroX, heroZ, s.slashes, reach, this.angles);
      if (found === 0) this.timer = 0;
      else {
        this.timer += nextCooldown(ctx, s.cooldown);
        for (let k = 0; k < found; k++) {
          const a = this.angles[k];
          slashCone(swarm, heroX, heroZ, a, reach, s.damage);
          drawSlash(ctx.effects, heroX, heroZ, a, reach);
          cue(ctx, heroX, heroZ, a, reach);
          for (let e = 1; e <= s.echoes && this.echoes < MAX_ECHOES; e++) {
            const n = this.echoes++;
            this.ex[n] = heroX;
            this.ez[n] = heroZ;
            this.ea[n] = a;
            this.reach[n] = reach;
            this.at[n] = now + e * s.echoDelay;
          }
        }
      }
    }
    for (let n = this.echoes - 1; n >= 0; n--) {
      if (now < this.at[n]) continue;
      slashCone(swarm, this.ex[n], this.ez[n], this.ea[n], this.reach[n], s.damage * s.echoDamage);
      drawSlash(ctx.effects, this.ex[n], this.ez[n], this.ea[n], this.reach[n], 0xe8fff4);
      const mid = this.reach[n] * 0.6;
      ctx.cues?.emit(
        "afterimageSlash",
        this.ex[n] + Math.cos(this.ea[n]) * mid,
        this.ez[n] + Math.sin(this.ea[n]) * mid,
        this.reach[n],
        this.ea[n],
      );
      const last = --this.echoes;
      this.ex[n] = this.ex[last];
      this.ez[n] = this.ez[last];
      this.ea[n] = this.ea[last];
      this.reach[n] = this.reach[last];
      this.at[n] = this.at[last];
    }
  }

  clear(): void {
    this.timer = 0.3;
    this.echoes = 0;
  }
}

const MAX_BLADES = 24;
/** Enemies one wind blade remembers having cut (it pierces, but cuts each once). */
const BLADE_HITS = 40;
const BLADE_HEIGHT = 0.6;

/** 真空刃: each slash also throws a wind blade that flies on and cuts through a whole line. */
export class VacuumBlade implements Weapon {
  readonly id = "gale" as const;
  readonly form = "vacuumBlade" as const;
  level = 5;
  private timer = 0.3;
  private readonly angles = new Float32Array(MAX_SLASHES);
  private count = 0;
  private readonly x = new Float32Array(MAX_BLADES);
  private readonly z = new Float32Array(MAX_BLADES);
  private readonly dx = new Float32Array(MAX_BLADES);
  private readonly dz = new Float32Array(MAX_BLADES);
  private readonly left = new Float32Array(MAX_BLADES);
  private readonly hits = new Uint32Array(MAX_BLADES * BLADE_HITS);
  private readonly hitCount = new Uint8Array(MAX_BLADES);
  private readonly bolts: (THREE.Mesh | null)[] = Array.from({ length: MAX_BLADES }, () => null);

  /** Wind blades in flight (for tests). */
  get inFlight(): number {
    return this.count;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.gale.vacuumBlade.stats;
    const { swarm, heroX, heroZ } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) {
      const reach = s.reach * ctx.areaMul;
      const found = slashDirections(swarm, heroX, heroZ, s.slashes, reach, this.angles);
      if (found === 0) this.timer = 0;
      else {
        this.timer += nextCooldown(ctx, s.cooldown);
        for (let k = 0; k < found; k++) {
          const a = this.angles[k];
          slashCone(swarm, heroX, heroZ, a, reach, s.damage);
          drawSlash(ctx.effects, heroX, heroZ, a, reach);
          cue(ctx, heroX, heroZ, a, reach);
          ctx.cues?.emit("vacuumBlade", heroX, heroZ, reach, a);
          this.launch(heroX, heroZ, a, s.range * ctx.areaMul, ctx);
        }
      }
    }
    this.fly(dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let b = 0; b < this.count; b++) this.release(b, ctx);
    this.count = 0;
    this.timer = 0.3;
  }

  private launch(x: number, z: number, angle: number, range: number, ctx: CombatContext): void {
    if (this.count >= MAX_BLADES) return;
    const b = this.count++;
    this.x[b] = x;
    this.z[b] = z;
    this.dx[b] = Math.cos(angle);
    this.dz[b] = Math.sin(angle);
    this.left[b] = range;
    this.hitCount[b] = 0;
    const bolt = ctx.effects?.acquireBolt(GALE_COLOR) ?? null;
    bolt?.rotation.set(0, Math.atan2(-this.dx[b], -this.dz[b]), 0);
    bolt?.scale.set(5, 1, 1.2);
    this.bolts[b] = bolt;
  }

  private fly(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.gale.vacuumBlade.stats;
    const { swarm } = ctx;
    const width = s.width * ctx.areaMul;
    for (let b = this.count - 1; b >= 0; b--) {
      const step = Math.min(s.speed * dt, this.left[b]);
      this.x[b] += this.dx[b] * step;
      this.z[b] += this.dz[b] * step;
      this.left[b] -= step;
      const x = this.x[b];
      const z = this.z[b];
      this.bolts[b]?.position.set(x, BLADE_HEIGHT, z);
      swarm.forEachAliveInRadius(x, z, width, (i) => {
        const uid = swarm.uid[i];
        const base = b * BLADE_HITS;
        const n = this.hitCount[b];
        for (let h = 0; h < n; h++) if (this.hits[base + h] === uid) return;
        if (n < BLADE_HITS) this.hits[base + this.hitCount[b]++] = uid;
        swarm.damage(i, s.bladeDamage, x - this.dx[b], z - this.dz[b]);
        ctx.cues?.emit("bladeHit", swarm.x[i], swarm.z[i]);
      });
      if (this.left[b] <= 0) this.remove(b, ctx);
    }
  }

  private remove(b: number, ctx: Pick<CombatContext, "effects">): void {
    this.release(b, ctx);
    const last = --this.count;
    this.x[b] = this.x[last];
    this.z[b] = this.z[last];
    this.dx[b] = this.dx[last];
    this.dz[b] = this.dz[last];
    this.left[b] = this.left[last];
    this.hits.copyWithin(b * BLADE_HITS, last * BLADE_HITS, last * BLADE_HITS + this.hitCount[last]);
    this.hitCount[b] = this.hitCount[last];
    this.bolts[b] = this.bolts[last];
    this.bolts[last] = null;
  }

  private release(b: number, ctx: Pick<CombatContext, "effects">): void {
    const bolt = this.bolts[b];
    if (bolt) ctx.effects?.releaseBolt(bolt);
    this.bolts[b] = null;
  }
}

/**
 * 狂刃亂舞: every swing that connects adds a stack of frenzy (more damage, faster swings). Two
 * seconds without cutting anything and the frenzy is gone: it rewards staying in the fight.
 */
export class FrenzyEdge implements Weapon {
  readonly id = "gale" as const;
  readonly form = "frenzyEdge" as const;
  level = 5;
  stacks = 0;
  private timer = 0.3;
  private lastHit = -Infinity;
  private readonly angles = new Float32Array(MAX_SLASHES);

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.gale.frenzyEdge.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    if (this.stacks > 0 && now - this.lastHit > s.keep) this.stacks = 0;
    this.timer -= dt;
    if (this.timer > 0) return;
    const reach = s.reach * ctx.areaMul;
    const found = slashDirections(swarm, heroX, heroZ, s.slashes, reach, this.angles);
    if (found === 0) {
      this.timer = 0;
      return;
    }
    this.timer += nextCooldown(ctx, s.cooldown) / (1 + s.stackHaste * this.stacks);
    const damage = s.damage * (1 + s.stackDamage * this.stacks);
    let hit = 0;
    for (let k = 0; k < found; k++) {
      const a = this.angles[k];
      hit += slashCone(swarm, heroX, heroZ, a, reach, damage);
      drawSlash(ctx.effects, heroX, heroZ, a, reach, this.stacks >= s.maxStacks ? FRENZY_COLOR : GALE_COLOR);
      cue(ctx, heroX, heroZ, a, reach);
    }
    if (hit > 0) {
      this.lastHit = now;
      const before = this.stacks;
      this.stacks = Math.min(s.maxStacks, this.stacks + 1);
      if (this.stacks > before && this.stacks % FRENZY_CUE_EVERY === 0)
        ctx.cues?.emit("frenzyStack", heroX, heroZ);
    }
  }

  clear(): void {
    this.timer = 0.3;
    this.stacks = 0;
    this.lastHit = -Infinity;
  }
}
