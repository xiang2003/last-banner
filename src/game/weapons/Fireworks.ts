import { WEAPONS, type FireworksStats } from "../../content/upgrades";
import type { Shot } from "../../render/vfx/Shots";
import { aims } from "./FateDice";
import { starValue } from "./skyCues";
import { nextCooldown, shots, type CombatContext, type Weapon } from "./Weapon";
import { GroundZones } from "./zones";

/** What rockets burst into, in the order they are learnt. The shape one sees is the shape that hits. */
export const SHAPES = ["peony", "star", "willow", "mum"] as const;
export type Shape = (typeof SHAPES)[number];

/** Rockets in the air at once. */
const MAX_ROCKETS = 24;
const RANGE = 9.5;
/** Seconds between two rockets of a salvo, and one's way through the air. */
const GAP = 0.13;
const FLIGHT = 0.55;
/** From what height it sets off, how high it climbs, and where it bursts (m). */
const HAND = 0.9;
const CLIMB = 3.4;
const LOW = 1.3;
/** The last of a salvo is so much wider and harder. */
const FINALE = { wide: 1.35, hard: 1.4 };

/** Five streams of fire: so far (× radius), so wide to either side (m), and what they are worth. */
export const STAR = { rays: 5, far: 1.75, half: 0.5, heart: 0.55, mul: 1.25 } as const;
/** It falls slowly and goes on burning: the first blow, then what every tick does, how far and how long. */
export const WILLOW = { mul: 0.7, burns: 0.28, wide: 1.15, seconds: 1.6, tick: 0.4 } as const;
/** Two rings, one after the other: the second goes on from `from` to `far` (× radius). */
export const MUM = { mul: 0.8, after: 0.22, from: 0.75, far: 1.8 } as const;

/** Colours, one rocket after the other: gold, jade, sky, violet, orange. */
export const SKY_COLORS = [0xffcf5a, 0x5af0b0, 0x7ac8ff, 0xc88aff, 0xff9a4a] as const;

interface Rocket {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Seconds since it set off (less than 0: not yet), and whether it has. */
  t: number;
  up: boolean;
  shape: Shape;
  /** Times the usual radius and damage. */
  wide: number;
  hard: number;
  /** Which of its salvo it is: the colour goes by that. */
  hue: number;
  orb: Shot | null;
}

/** A second ring on its way. */
interface Ring {
  x: number;
  z: number;
  radius: number;
  damage: number;
  at: number;
}

/** A burst, as whoever fires the rockets hears of it. */
export interface Burst {
  x: number;
  z: number;
  radius: number;
  damage: number;
  hue: number;
}

/** Rockets, what they burst into and what of it goes on burning. Shared by 沖天煙火 and its forms. */
export class Battery {
  private readonly rockets: Rocket[] = [];
  private readonly rings: Ring[] = [];
  /** 垂柳's embers. */
  private readonly embers = new GroundZones(12);
  private emberDamage = 0;
  private emberTick = 0;
  private timer = 0.6;
  /** Salvos fired so far, and rockets: the shapes and colours take turns. */
  salvos = 0;
  private lit = 0;

  /** Rockets that have not burst yet (for tests). */
  get inFlight(): number {
    return this.rockets.length;
  }

  update(dt: number, ctx: CombatContext, spec: FireworksStats, burst?: (b: Burst) => void): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      const at = aims(ctx, shots(ctx, spec.count), RANGE);
      if (at.length === 0) this.timer = 0;
      else {
        this.timer += nextCooldown(ctx, spec.cooldown);
        this.salvos++;
        this.light(ctx, spec, at);
      }
    }
    this.fly(dt, ctx, spec, burst);
    this.burn(dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (const r of this.rockets) this.release(r, ctx);
    this.rockets.length = this.rings.length = 0;
    this.embers.clear();
    this.timer = 0.6;
    this.salvos = this.lit = this.emberTick = 0;
  }

  private light(ctx: CombatContext, spec: FireworksStats, at: readonly { x: number; z: number }[]): void {
    at.forEach(({ x, z }, k) => {
      if (this.rockets.length >= MAX_ROCKETS) return;
      const last = k === at.length - 1;
      this.rockets.push({
        x0: ctx.heroX,
        z0: ctx.heroZ,
        x1: x,
        z1: z,
        t: -k * GAP,
        up: false,
        shape: SHAPES[this.lit % spec.shapes],
        wide: last ? FINALE.wide : 1,
        hard: last ? FINALE.hard : 1,
        hue: this.lit++ % SKY_COLORS.length,
        orb: null,
      });
    });
  }

  private fly(dt: number, ctx: CombatContext, spec: FireworksStats, burst?: (b: Burst) => void): void {
    for (let k = this.rockets.length - 1; k >= 0; k--) {
      const r = this.rockets[k];
      r.t += dt;
      if (r.t < 0) continue;
      if (!r.up) {
        r.up = true;
        r.orb = ctx.effects?.acquireShot("rocket", SKY_COLORS[r.hue]) ?? null;
        ctx.cues?.emit("rocketUp", r.x0, r.z0, 0, r.hue);
      }
      const s = Math.min(1, r.t / FLIGHT);
      if (r.orb) {
        const high = HAND + (LOW - HAND) * s + CLIMB * 4 * s * (1 - s);
        r.orb.position.set(r.x0 + (r.x1 - r.x0) * s, high, r.z0 + (r.z1 - r.z0) * s);
      }
      if (s < 1) continue;
      this.release(r, ctx);
      this.rockets.splice(k, 1);
      const radius = spec.radius * r.wide * ctx.areaMul;
      const damage = spec.damage * r.hard;
      this.explode(ctx, r.shape, r.x1, r.z1, radius, damage, r.hue);
      burst?.({ x: r.x1, z: r.z1, radius, damage, hue: r.hue });
    }
  }

  /** A burst at (x, z): what it hits is what it looks like. */
  explode(
    ctx: CombatContext,
    shape: Shape,
    x: number,
    z: number,
    radius: number,
    damage: number,
    hue: number,
  ): void {
    const { swarm } = ctx;
    const hit = (r: number, mul: number) =>
      swarm.forEachAliveInRadius(x, z, r, (i) => swarm.damage(i, damage * mul, x, z));
    if (shape === "peony") {
      hit(radius, 1);
      ctx.cues?.emit("skyPeony", x, z, radius, hue);
    } else if (shape === "star") {
      const step = (Math.PI * 2) / STAR.rays;
      const turn = (this.salvos * 0.7) % step;
      swarm.forEachAliveInRadius(x, z, radius * STAR.far, (i) => {
        const [dx, dz] = [swarm.x[i] - x, swarm.z[i] - z];
        const d = Math.hypot(dx, dz);
        const a = Math.atan2(dz, dx) - turn;
        const off = d * Math.sin(Math.abs(a - Math.round(a / step) * step));
        if (d <= radius * STAR.heart || off <= STAR.half) swarm.damage(i, damage * STAR.mul, x, z);
      });
      ctx.cues?.emit("skyStar", x, z, radius * STAR.far, starValue(hue, turn));
    } else if (shape === "willow") {
      hit(radius, WILLOW.mul);
      this.embers.add(x, z, radius * WILLOW.wide, ctx.now + WILLOW.seconds);
      this.emberDamage = damage * WILLOW.burns;
      ctx.cues?.emit("skyWillow", x, z, radius * WILLOW.wide, hue);
    } else {
      hit(radius, MUM.mul);
      this.rings.push({ x, z, radius, damage: damage * MUM.mul, at: ctx.now + MUM.after });
      ctx.cues?.emit("skyMum", x, z, radius, hue);
    }
  }

  /** The outer rings, and the embers of the willows. */
  private burn(dt: number, ctx: CombatContext): void {
    const { swarm, now } = ctx;
    for (let k = this.rings.length - 1; k >= 0; k--) {
      const { x, z, radius, damage, at } = this.rings[k];
      if (now < at) continue;
      this.rings.splice(k, 1);
      swarm.forEachAliveInRadius(x, z, radius * MUM.far, (i) => {
        if (Math.hypot(swarm.x[i] - x, swarm.z[i] - z) >= radius * MUM.from) swarm.damage(i, damage, x, z);
      });
    }
    this.embers.expire(now);
    this.emberTick -= dt;
    if (this.emberTick > 0) return;
    this.emberTick = WILLOW.tick;
    // (It burns where they stand: no shove.)
    this.embers.forEachInside(swarm, (i) => swarm.damage(i, this.emberDamage, swarm.x[i], swarm.z[i]));
  }

  private release(r: Rocket, ctx: Pick<CombatContext, "effects">): void {
    if (r.orb) ctx.effects?.releaseShot(r.orb);
    r.orb = null;
  }
}

/** 沖天煙火: rockets rise in quick succession and burst over the crowd, the last one the biggest. */
export class Fireworks implements Weapon {
  readonly id = "fireworks" as const;
  level = 1;
  readonly battery = new Battery();

  update(dt: number, ctx: CombatContext): void {
    this.battery.update(dt, ctx, WEAPONS.fireworks.levels[this.level - 1]);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.battery.clear(ctx);
  }
}
