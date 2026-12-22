import { WEAPON_COLORS } from "../../content/evolutions";
import { WEAPONS } from "../../content/upgrades";
import type { Shot, ShotLook } from "../../render/vfx/Shots";
import type { CueName } from "../cues";
import type { CombatContext, Weapon } from "./Weapon";

const HEIGHT = 0.9;
/** Enemies one burst remembers having struck (each is struck once a burst). */
const BURST_HITS = 128;

/** What a ring of shields looks like (the base weapon's levels, or an evolved form's stats). */
export interface ShieldSpec {
  damage: number;
  shields: number;
  orbit: number;
  spin: number;
  reach: number;
  tick: number;
  push: number;
  /** 衝擊盾: every this many seconds the shields fly out to `burstOrbit` and back. */
  burstEvery?: number;
  burstTime?: number;
  burstOrbit?: number;
  /** Damage and extra shove of a strike while the shields are out. */
  burstDamage?: number;
  burstPush?: number;
}

/**
 * Shields that circle the hero: every tick each one strikes the enemies it touches and shoves them
 * outward, so the crowd is kept off the hero. Shared by 守護飛盾 and its evolved forms.
 */
export class ShieldRing {
  /** `hitCue`: what a strike looks like (a form's own); `look`: the shields themselves. */
  constructor(
    private readonly hitCue: CueName = "shieldHit",
    private readonly look: ShotLook = "shield",
  ) {}

  private angle = 0;
  private tick = 0;
  private burstTimer = 0;
  private burstLeft = 0;
  private readonly burstHits = new Uint32Array(BURST_HITS);
  private burstHitCount = 0;
  private readonly orbs: (Shot | null)[] = [];

  /** Whether the shields are out on a burst right now (for tests). */
  get bursting(): boolean {
    return this.burstLeft > 0;
  }

  /** Where shield `k` of `shields` is now, for a hero at (hx, hz). */
  shieldAt(k: number, shields: number, hx: number, hz: number, orbit: number): [number, number] {
    const a = this.angle + (k * Math.PI * 2) / shields;
    return [hx + Math.cos(a) * orbit, hz + Math.sin(a) * orbit];
  }

  update(dt: number, ctx: CombatContext, spec: ShieldSpec, color: number): void {
    const { swarm, heroX, heroZ } = ctx;
    // Faster cooldowns spin the shields faster.
    this.angle += (spec.spin / ctx.cooldownMul) * dt;
    const base = spec.orbit * ctx.areaMul;
    let orbit = base;
    if (spec.burstEvery && spec.burstTime && spec.burstOrbit) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstTimer += spec.burstEvery * ctx.cooldownMul;
        this.burstLeft = spec.burstTime;
        this.burstHitCount = 0;
        ctx.cues?.emit("shieldBurst", heroX, heroZ, spec.burstOrbit * ctx.areaMul);
      }
      if (this.burstLeft > 0) {
        this.burstLeft = Math.max(0, this.burstLeft - dt);
        const p = 1 - this.burstLeft / spec.burstTime;
        orbit = base + (spec.burstOrbit * ctx.areaMul - base) * Math.sin(Math.PI * p);
      }
    }
    this.place(spec, ctx, color, orbit);
    const reach = spec.reach * ctx.areaMul;
    if (this.burstLeft > 0) {
      this.burst(spec, ctx, orbit, reach);
      return;
    }
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick += spec.tick;
    const damage = spec.damage;
    const pushBefore = swarm.extraKnockback;
    swarm.extraKnockback += spec.push;
    for (let k = 0; k < spec.shields; k++) {
      const [sx, sz] = this.shieldAt(k, spec.shields, heroX, heroZ, orbit);
      let hit = false;
      // Struck from the hero's side: the shove is always away from the hero.
      swarm.forEachAliveInRadius(sx, sz, reach, (i) => {
        swarm.damage(i, damage, heroX, heroZ);
        hit = true;
      });
      if (hit) ctx.cues?.emit(this.hitCue, sx, sz);
    }
    swarm.extraKnockback = pushBefore;
  }

  /**
   * While out on a burst the shields move far too fast for ticks: every frame, each strikes what it
   * touches, but every enemy only once a burst.
   */
  private burst(spec: ShieldSpec, ctx: CombatContext, orbit: number, reach: number): void {
    const { swarm, heroX, heroZ } = ctx;
    const pushBefore = swarm.extraKnockback;
    swarm.extraKnockback += spec.burstPush ?? spec.push;
    for (let k = 0; k < spec.shields; k++) {
      const [sx, sz] = this.shieldAt(k, spec.shields, heroX, heroZ, orbit);
      swarm.forEachAliveInRadius(sx, sz, reach, (i) => {
        const uid = swarm.uid[i];
        for (let h = 0; h < this.burstHitCount; h++) if (this.burstHits[h] === uid) return;
        if (this.burstHitCount < BURST_HITS) this.burstHits[this.burstHitCount++] = uid;
        swarm.damage(i, spec.burstDamage ?? spec.damage, heroX, heroZ);
        ctx.cues?.emit(this.hitCue, sx, sz);
      });
    }
    swarm.extraKnockback = pushBefore;
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (const orb of this.orbs) if (orb) ctx.effects?.releaseShot(orb);
    this.orbs.length = 0;
    this.tick = 0;
    this.burstTimer = 0;
    this.burstLeft = 0;
  }

  private place(spec: ShieldSpec, ctx: CombatContext, color: number, orbit: number): void {
    if (!ctx.effects) return;
    while (this.orbs.length < spec.shields) {
      this.orbs.push(ctx.effects.acquireShot(this.look, color));
    }
    for (let k = 0; k < this.orbs.length; k++) {
      const orb = this.orbs[k];
      if (!orb) continue;
      const [sx, sz] = this.shieldAt(k, spec.shields, ctx.heroX, ctx.heroZ, orbit);
      // Standing on edge, its face outward.
      orb.position.set(sx, HEIGHT, sz);
      orb.rotation.set(0, -(this.angle + (k * Math.PI * 2) / spec.shields), 0);
    }
  }
}

/** 守護飛盾: shields circle the hero, striking and shoving away whatever they touch. */
export class GuardShield implements Weapon {
  readonly id = "shield" as const;
  level = 1;
  readonly ring = new ShieldRing();

  update(dt: number, ctx: CombatContext): void {
    this.ring.update(dt, ctx, WEAPONS.shield.levels[this.level - 1], WEAPON_COLORS.shield);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.ring.clear(ctx);
  }
}
