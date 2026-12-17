import type * as THREE from "three";
import { EVOLUTIONS } from "../../../content/evolutions";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

const BLADE_COLOR = 0xdfe8ff;
const BLADE_HEIGHT = 0.8;
const BLOOD_COLOR = 0xff5a5a;

/**
 * 劍刃風暴: blades circle the hero without pause and cut whatever they pass. A wall of steel
 * instead of a swing every second.
 */
export class BladeStorm implements Weapon {
  readonly id = "whirl" as const;
  readonly form = "bladeStorm" as const;
  level = 5;
  private angle = 0;
  private tick = 0;
  private readonly orbs: (THREE.Mesh | null)[] = [];

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.whirl.bladeStorm.stats;
    const { swarm, heroX, heroZ } = ctx;
    const orbit = s.orbit * ctx.areaMul;
    // Faster cooldowns spin the blades faster.
    this.angle += (s.spin / ctx.cooldownMul) * dt;
    while (ctx.effects && this.orbs.length < s.blades) {
      const orb = ctx.effects.acquireOrb(BLADE_COLOR);
      orb?.scale.set(1.2, 0.5, 3.2);
      this.orbs.push(orb);
    }
    for (let b = 0; b < this.orbs.length; b++) {
      const [bx, bz] = this.bladeAt(b, s.blades, heroX, heroZ, orbit);
      const orb = this.orbs[b];
      // Blades lie along their path, edge first.
      orb?.position.set(bx, BLADE_HEIGHT, bz);
      orb?.rotation.set(0, -(this.angle + (b * Math.PI * 2) / s.blades), 0);
    }
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick += s.tick;
    const reach = s.reach * ctx.areaMul;
    let any = false;
    for (let b = 0; b < s.blades; b++) {
      const [bx, bz] = this.bladeAt(b, s.blades, heroX, heroZ, orbit);
      let hit = false;
      swarm.forEachAliveInRadius(bx, bz, reach, (i) => {
        swarm.damage(i, s.damage, heroX, heroZ);
        hit = true;
      });
      if (hit) ctx.cues?.emit("bladeHit", bx, bz);
      any ||= hit;
    }
    if (any) ctx.cues?.emit("bladeStorm", heroX, heroZ, orbit);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (const orb of this.orbs) if (orb) ctx.effects?.releaseOrb(orb);
    this.orbs.length = 0;
    this.tick = 0;
  }

  private bladeAt(b: number, blades: number, hx: number, hz: number, orbit: number): [number, number] {
    const a = this.angle + (b * Math.PI * 2) / blades;
    return [hx + Math.cos(a) * orbit, hz + Math.sin(a) * orbit];
  }
}

const MAX_WAVES = 32;
/** Enemies a single wave remembers having hit (it pierces, but hits each once). */
const WAVE_HITS = 48;
const WAVE_HEIGHT = 0.6;

/**
 * 裂地斬: every swing also throws sword waves in four directions, turning 45° each swing. They pierce
 * and travel far: the close-range whirl becomes a cross that clears lines.
 */
export class RendingWave implements Weapon {
  readonly id = "whirl" as const;
  readonly form = "rendingWave" as const;
  level = 5;
  private timer = 0.4;
  private turn = 0;
  private count = 0;
  private readonly x = new Float32Array(MAX_WAVES);
  private readonly z = new Float32Array(MAX_WAVES);
  private readonly dx = new Float32Array(MAX_WAVES);
  private readonly dz = new Float32Array(MAX_WAVES);
  private readonly left = new Float32Array(MAX_WAVES);
  private readonly hits = new Uint32Array(MAX_WAVES * WAVE_HITS);
  private readonly hitCount = new Uint8Array(MAX_WAVES);
  private readonly bolts: (THREE.Mesh | null)[] = Array.from({ length: MAX_WAVES }, () => null);

  /** Waves in flight (for tests). */
  get inFlight(): number {
    return this.count;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.whirl.rendingWave.stats;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, s.cooldown);
      this.swing(ctx);
    }
    this.fly(dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let w = 0; w < this.count; w++) this.releaseBolt(w, ctx);
    this.count = 0;
    this.timer = 0.4;
  }

  private swing(ctx: CombatContext): void {
    const s = EVOLUTIONS.whirl.rendingWave.stats;
    const { swarm, heroX, heroZ } = ctx;
    const radius = s.radius * ctx.areaMul;
    swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => swarm.damage(i, s.damage, heroX, heroZ));
    ctx.effects?.ring(heroX, heroZ, radius, BLADE_COLOR, 0.22);
    ctx.cues?.emit("whirl", heroX, heroZ, radius);
    for (let k = 0; k < s.waves && this.count < MAX_WAVES; k++) {
      const a = this.turn + (k * Math.PI * 2) / s.waves;
      const w = this.count++;
      this.x[w] = heroX;
      this.z[w] = heroZ;
      this.dx[w] = Math.cos(a);
      this.dz[w] = Math.sin(a);
      this.left[w] = s.range * ctx.areaMul;
      this.hitCount[w] = 0;
      const bolt = ctx.effects?.acquireBolt(BLADE_COLOR) ?? null;
      bolt?.rotation.set(0, Math.atan2(-this.dx[w], -this.dz[w]), 0);
      bolt?.scale.set(6, 1, 1.4);
      this.bolts[w] = bolt;
      // Out along the wave's way, so the four sweeps read as a cross, not a knot on the hero.
      ctx.cues?.emit("rendingWave", heroX + this.dx[w] * 1.2, heroZ + this.dz[w] * 1.2, radius, a);
    }
    this.turn += Math.PI / 4;
  }

  private fly(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.whirl.rendingWave.stats;
    const { swarm } = ctx;
    const width = s.width * ctx.areaMul;
    for (let w = this.count - 1; w >= 0; w--) {
      const step = Math.min(s.speed * dt, this.left[w]);
      this.x[w] += this.dx[w] * step;
      this.z[w] += this.dz[w] * step;
      this.left[w] -= step;
      const x = this.x[w];
      const z = this.z[w];
      this.bolts[w]?.position.set(x, WAVE_HEIGHT, z);
      swarm.forEachAliveInRadius(x, z, width, (i) => {
        const uid = swarm.uid[i];
        const base = w * WAVE_HITS;
        const n = this.hitCount[w];
        for (let h = 0; h < n; h++) if (this.hits[base + h] === uid) return;
        if (n < WAVE_HITS) this.hits[base + this.hitCount[w]++] = uid;
        swarm.damage(i, s.waveDamage, x - this.dx[w], z - this.dz[w]);
        ctx.cues?.emit("bladeHit", swarm.x[i], swarm.z[i]);
      });
      if (this.left[w] <= 0) this.remove(w, ctx);
    }
  }

  private remove(w: number, ctx: Pick<CombatContext, "effects">): void {
    this.releaseBolt(w, ctx);
    const last = --this.count;
    this.x[w] = this.x[last];
    this.z[w] = this.z[last];
    this.dx[w] = this.dx[last];
    this.dz[w] = this.dz[last];
    this.left[w] = this.left[last];
    this.hits.copyWithin(w * WAVE_HITS, last * WAVE_HITS, last * WAVE_HITS + this.hitCount[last]);
    this.hitCount[w] = this.hitCount[last];
    this.bolts[w] = this.bolts[last];
    this.bolts[last] = null;
  }

  private releaseBolt(w: number, ctx: Pick<CombatContext, "effects">): void {
    const bolt = this.bolts[w];
    if (bolt) ctx.effects?.releaseBolt(bolt);
    this.bolts[w] = null;
  }
}

/**
 * 血之迴旋: a wider whirl that heals the hero for every enemy it cuts. Swings that cut a crowd
 * stack bloodlust (more damage); swings that cut few let it fade. Rewards standing in the thick of it.
 */
export class BloodWhirl implements Weapon {
  readonly id = "whirl" as const;
  readonly form = "bloodWhirl" as const;
  level = 5;
  /** Bloodlust stacks (for the UI and tests). */
  stacks = 0;
  private timer = 0.4;

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.whirl.bloodWhirl.stats;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer += nextCooldown(ctx, s.cooldown);
    const { swarm, heroX, heroZ } = ctx;
    const radius = s.radius * ctx.areaMul;
    const damage = s.damage * (1 + this.stacks * s.stackBonus);
    let hits = 0;
    swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => {
      swarm.damage(i, damage, heroX, heroZ);
      hits++;
    });
    if (hits > 0) ctx.heal?.(Math.min(hits, s.maxHealHits) * s.healPerHit);
    this.stacks = hits >= s.stackAt ? Math.min(s.maxStacks, this.stacks + 1) : Math.max(0, this.stacks - 1);
    ctx.effects?.ring(heroX, heroZ, radius, BLOOD_COLOR, 0.25);
    ctx.cues?.emit("bloodWhirl", heroX, heroZ, radius);
  }

  clear(): void {
    this.timer = 0.4;
    this.stacks = 0;
  }
}
