import { WEAPONS } from "../../content/upgrades";
import type { Shot } from "../../render/vfx/Shots";
import type { CueName } from "../cues";
import { densest } from "./evolved/targeting";
import { nextCooldown, shots, type CombatContext, type Weapon } from "./Weapon";

const MAX_AXES = 16;
/** Enemies one axe remembers having cut on its current leg (it pierces, but cuts each once a leg). */
const AXE_HITS = 48;
const HEIGHT = 0.8;
/** How far the hero looks for a crowd to throw at (m). */
const AIM_RANGE = 12;
/** Radians between the axes of one throw. */
const FAN = 0.35;
/** How fast an axe spins about itself (radians per second): looks only. */
const SPIN = 16;
/** The way back is a little quicker, so the axe catches up with a running hero. */
const RETURN_SPEED = 1.2;
/** Caught when it comes this close to the hero (m). */
const CATCH = 0.5;
/** A circling axe may cut the same enemy again this often (seconds). */
const CIRCLE_REHIT = 0.3;
/** With nobody in range, look again this soon instead of waiting a whole cooldown. */
const RETRY = 0.3;
/** The axe is drawn this much bigger than its model at a size of 1: about as far as it cuts. */
const LOOK_SCALE = 1.5;
/** The gleam it leaves behind. */
const BRONZE = 0xeaa254;

const OUT = 0;
const BACK = 1;
const CIRCLE = 2;

/** What one throw of axes looks like (the base weapon's levels, or an evolved form's stats). */
export interface AxeSpec {
  damage: number;
  count: number;
  range: number;
  speed: number;
  cooldown: number;
  size: number;
  /** 1: throw `count` axes evenly all round (turning 45° each throw) instead of at the crowd. */
  cross?: number;
  /** Extra shove on every cut. */
  push?: number;
  /** Seconds a caught axe keeps circling the hero instead of landing in their hand. */
  circle?: number;
  circleRadius?: number;
  /** Radians per second while circling. */
  circleSpin?: number;
}

/** The cues a form's axes send (what they look like). */
export interface AxeLook {
  /** Each throw, at the hero (size: the circling radius). */
  throw: CueName;
  /** Each cut (value: the axe's heading). */
  hit: CueName;
  /** While axes circle the hero (size: their radius). */
  circle?: CueName;
}

/**
 * Axes thrown out to a set distance that then fly back to the hero, cutting everything they pass on
 * the way out and again on the way back. Shared by 迴旋飛斧 and its evolved forms.
 */
export class Axes {
  private timer = 0.5;
  private turn = 0;
  private count = 0;
  private readonly x = new Float32Array(MAX_AXES);
  private readonly z = new Float32Array(MAX_AXES);
  private readonly dx = new Float32Array(MAX_AXES);
  private readonly dz = new Float32Array(MAX_AXES);
  private readonly left = new Float32Array(MAX_AXES);
  private readonly phase = new Uint8Array(MAX_AXES);
  private readonly angle = new Float32Array(MAX_AXES);
  private readonly until = new Float32Array(MAX_AXES);
  private readonly rehitAt = new Float32Array(MAX_AXES);
  private readonly hits = new Uint32Array(MAX_AXES * AXE_HITS);
  private readonly hitCount = new Uint8Array(MAX_AXES);
  private readonly orbs: (Shot | null)[] = Array.from({ length: MAX_AXES }, () => null);

  constructor(private readonly look: AxeLook = { throw: "axeThrow", hit: "axeHit" }) {}

  /** Axes in the air (for tests). */
  get inFlight(): number {
    return this.count;
  }

  /** How many axes are on their way back or circling (for tests). */
  get returning(): number {
    let n = 0;
    for (let a = 0; a < this.count; a++) if (this.phase[a] !== OUT) n++;
    return n;
  }

  update(dt: number, ctx: CombatContext, spec: AxeSpec, color: number): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      if (this.throw(spec, ctx, color)) this.timer += nextCooldown(ctx, spec.cooldown);
      else this.timer = RETRY;
    }
    this.fly(dt, spec, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let a = 0; a < this.count; a++) this.releaseOrb(a, ctx);
    this.count = 0;
    this.timer = 0.5;
    this.turn = 0;
  }

  private throw(spec: AxeSpec, ctx: CombatContext, color: number): boolean {
    const { swarm, heroX, heroZ } = ctx;
    const n = shots(ctx, spec.count);
    let aim: number;
    let gap: number;
    if (spec.cross) {
      if (!swarm.anyAliveInRadius(heroX, heroZ, AIM_RANGE)) return false;
      aim = this.turn;
      gap = (Math.PI * 2) / n;
      this.turn += Math.PI / 4;
    } else {
      const t = densest(swarm, heroX, heroZ, AIM_RANGE);
      if (t < 0) return false;
      gap = FAN;
      aim = Math.atan2(swarm.z[t] - heroZ, swarm.x[t] - heroX) - (gap * (n - 1)) / 2;
    }
    const scale = LOOK_SCALE * spec.size * ctx.areaMul;
    for (let k = 0; k < n && this.count < MAX_AXES; k++) {
      const a = this.count++;
      const angle = aim + k * gap;
      this.x[a] = heroX;
      this.z[a] = heroZ;
      this.dx[a] = Math.cos(angle);
      this.dz[a] = Math.sin(angle);
      this.left[a] = spec.range * ctx.areaMul;
      this.phase[a] = OUT;
      this.hitCount[a] = 0;
      const orb = ctx.effects?.acquireShot("axe", color) ?? null;
      orb?.scale.setScalar(scale);
      orb?.position.set(heroX, HEIGHT, heroZ);
      this.orbs[a] = orb;
    }
    ctx.cues?.emit(this.look.throw, heroX, heroZ, 1.4 * ctx.areaMul);
    return true;
  }

  private fly(dt: number, spec: AxeSpec, ctx: CombatContext): void {
    const { heroX, heroZ, now } = ctx;
    const size = spec.size * ctx.areaMul;
    for (let a = this.count - 1; a >= 0; a--) {
      const x0 = this.x[a];
      const z0 = this.z[a];
      if (this.phase[a] === OUT) {
        const step = Math.min(spec.speed * dt, this.left[a]);
        this.x[a] += this.dx[a] * step;
        this.z[a] += this.dz[a] * step;
        this.left[a] -= step;
        if (this.left[a] <= 0) this.turnBack(a);
      } else if (this.phase[a] === BACK) {
        const ox = heroX - this.x[a];
        const oz = heroZ - this.z[a];
        const d = Math.hypot(ox, oz);
        const step = spec.speed * RETURN_SPEED * dt;
        if (d <= step + CATCH) {
          if (!spec.circle) {
            this.remove(a, ctx);
            continue;
          }
          this.phase[a] = CIRCLE;
          this.angle[a] = Math.atan2(this.z[a] - heroZ, this.x[a] - heroX);
          this.until[a] = now + spec.circle;
          this.rehitAt[a] = now + CIRCLE_REHIT;
          this.hitCount[a] = 0;
        } else {
          this.x[a] += (ox / d) * step;
          this.z[a] += (oz / d) * step;
        }
      }
      if (this.phase[a] === CIRCLE) {
        if (now >= this.until[a]) {
          this.remove(a, ctx);
          continue;
        }
        // Faster cooldowns spin it faster, as with the blade storm.
        this.angle[a] += ((spec.circleSpin ?? 5) / ctx.cooldownMul) * dt;
        const r = (spec.circleRadius ?? 2.4) * ctx.areaMul;
        if (this.look.circle) ctx.cues?.emit(this.look.circle, heroX, heroZ, r);
        this.x[a] = heroX + Math.cos(this.angle[a]) * r;
        this.z[a] = heroZ + Math.sin(this.angle[a]) * r;
        if (now >= this.rehitAt[a]) {
          this.rehitAt[a] = now + CIRCLE_REHIT;
          this.hitCount[a] = 0;
        }
      }
      const orb = this.orbs[a];
      if (orb) {
        orb.position.set(this.x[a], HEIGHT, this.z[a]);
        orb.rotation.y += SPIN * dt;
      }
      // Circling, the cut comes from the hero (it shoves outward); flying, from where it was.
      const circling = this.phase[a] === CIRCLE;
      this.cut(a, size, spec, circling ? heroX : x0, circling ? heroZ : z0, ctx);
    }
  }

  private cut(
    a: number,
    size: number,
    spec: AxeSpec,
    fromX: number,
    fromZ: number,
    ctx: CombatContext,
  ): void {
    const { swarm } = ctx;
    const pushBefore = swarm.extraKnockback;
    swarm.extraKnockback += spec.push ?? 0;
    const base = a * AXE_HITS;
    const heading = Math.atan2(this.z[a] - fromZ, this.x[a] - fromX);
    swarm.forEachAliveInRadius(this.x[a], this.z[a], size, (i) => {
      const uid = swarm.uid[i];
      const n = this.hitCount[a];
      for (let h = 0; h < n; h++) if (this.hits[base + h] === uid) return;
      if (n < AXE_HITS) this.hits[base + this.hitCount[a]++] = uid;
      swarm.damage(i, spec.damage, fromX, fromZ);
      ctx.cues?.emit(this.look.hit, swarm.x[i], swarm.z[i], 0, heading);
    });
    swarm.extraKnockback = pushBefore;
  }

  private turnBack(a: number): void {
    this.phase[a] = BACK;
    this.hitCount[a] = 0;
  }

  private remove(a: number, ctx: Pick<CombatContext, "effects">): void {
    this.releaseOrb(a, ctx);
    const last = --this.count;
    this.x[a] = this.x[last];
    this.z[a] = this.z[last];
    this.dx[a] = this.dx[last];
    this.dz[a] = this.dz[last];
    this.left[a] = this.left[last];
    this.phase[a] = this.phase[last];
    this.angle[a] = this.angle[last];
    this.until[a] = this.until[last];
    this.rehitAt[a] = this.rehitAt[last];
    this.hits.copyWithin(a * AXE_HITS, last * AXE_HITS, last * AXE_HITS + this.hitCount[last]);
    this.hitCount[a] = this.hitCount[last];
    this.orbs[a] = this.orbs[last];
    this.orbs[last] = null;
  }

  private releaseOrb(a: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[a];
    if (orb) ctx.effects?.releaseShot(orb);
    this.orbs[a] = null;
  }
}

/** 迴旋飛斧: throws axes at the thickest part of the crowd; each flies out, turns, and comes back. */
export class ReturningAxe implements Weapon {
  readonly id = "axe" as const;
  level = 1;
  readonly axes = new Axes();

  update(dt: number, ctx: CombatContext): void {
    this.axes.update(dt, ctx, WEAPONS.axe.levels[this.level - 1], BRONZE);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.axes.clear(ctx);
  }
}
