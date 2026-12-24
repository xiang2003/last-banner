import { WEAPONS } from "../../content/upgrades";
import { showFace } from "../../render/vfx/dieFaces";
import { DIE_HALF, type Shot, type ShotLook } from "../../render/vfx/Shots";
import { biggest, densest } from "./evolved/targeting";
import { nextCooldown, shots, type CombatContext, type Weapon } from "./Weapon";

/** Dice in the air or lying about at once. */
const MAX_DICE = 24;
const RANGE = 9;
/** Seconds a die is in the air: so many, and more for every metre. */
const FLIGHT = { least: 0.3, perMetre: 0.03 };
/** How high it is thrown (m), and from what height. */
const ARC = 2.3;
const HAND = 0.6;
/** The light round it: jade, gold for the golden ones. */
const JADE = 0x3ee09a;
const GOLD = 0xffcf4a;
/** Seconds it lies there, so that its number can be read. */
const RESTS = 0.6;
/** The pips an average throw shows. */
export const MEAN = 3.5;
/** After a 1, the next throw shows at least so many. */
const CONSOLED = 4;
/** A 6 goes on to somebody this near (m). */
const HOP = 5.5;

export interface DiceSpec {
  /** At `MEAN` pips. */
  damage: number;
  count: number;
  radius: number;
  cooldown: number;
  rerolls: number;
  /** No throw shows less. */
  lowest?: number;
}

/** Three dice played as one (豹子): what each shows, where they come down, and how many have. */
export interface Hand {
  readonly pips: readonly number[];
  readonly x: number;
  readonly z: number;
  down: number;
}

interface Toss {
  /** From where to where. */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** What it will show. */
  pips: number;
  /** How often a 6 goes on from here. */
  rerolls?: number;
  hand?: Hand;
  look?: ShotLook;
  /** It falls from so high (m), instead of being thrown by hand. */
  from?: number;
  /** Seconds before it sets off. */
  wait?: number;
  /** So many times as big as the others. */
  size?: number;
}

interface Die extends Toss {
  /** Seconds since it was thrown (less than 0: not yet), and how many it flies. */
  t: number;
  flight: number;
  landed: boolean;
  yaw: number;
  orb: Shot | null;
}

/**
 * A die of so many pips comes down: what stands within `radius` (wider the more pips) takes `damage` for
 * each `MEAN` of them.
 */
export function blast(
  ctx: CombatContext,
  x: number,
  z: number,
  damage: number,
  radius: number,
  pips: number,
) {
  const { swarm } = ctx;
  const r = radius * (0.75 + pips / 14) * ctx.areaMul;
  const dealt = (damage * pips) / MEAN;
  swarm.forEachAliveInRadius(x, z, r, (i) => swarm.damage(i, dealt, x, z));
  ctx.cues?.emit("diceLand", x, z, r, pips);
}

/** Dice in flight and at rest. What a throw does when it comes down is `land`'s. */
export class DiceTray {
  private readonly dice: Die[] = [];
  /** The last throw showed a 1: fate owes. */
  private owed = false;

  /** Dice on their way (for tests). */
  get inFlight(): number {
    return this.dice.filter((d) => !d.landed).length;
  }

  /** What the next die shows: every number as likely as the others, from `lowest` up. */
  roll(ctx: CombatContext, lowest = 1): number {
    const from = this.owed ? Math.max(lowest, CONSOLED) : lowest;
    const pips = from + Math.floor((ctx.rng ?? Math.random)() * (7 - from));
    this.owed = pips === 1;
    return pips;
  }

  toss(ctx: CombatContext, throwing: Toss): void {
    if (this.dice.length >= MAX_DICE) return;
    const { x0, z0, x1, z1, look = "die", wait = 0 } = throwing;
    this.dice.push({
      ...throwing,
      t: -wait,
      flight: FLIGHT.least + FLIGHT.perMetre * Math.hypot(x1 - x0, z1 - z0),
      landed: false,
      yaw: Math.atan2(z1 - z0, x1 - x0),
      orb: ctx.effects?.acquireShot(look, look === "goldDie" ? GOLD : JADE) ?? null,
    });
  }

  update(dt: number, ctx: CombatContext, land: (die: Readonly<Die>) => void): void {
    // (A landing may throw more: those start with the next frame.)
    for (let k = this.dice.length - 1; k >= 0; k--) {
      const d = this.dice[k];
      d.t += dt;
      if (d.t > d.flight + RESTS) {
        this.release(d, ctx);
        this.dice.splice(k, 1);
        continue;
      }
      if (d.t < 0) continue;
      this.place(d);
      if (d.landed || d.t < d.flight) continue;
      d.landed = true;
      land(d);
    }
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (const d of this.dice) this.release(d, ctx);
    this.dice.length = 0;
    this.owed = false;
  }

  private place(d: Die): void {
    if (!d.orb) return;
    const k = Math.min(1, d.t / d.flight);
    // Two more hops on the spot, each lower, while it lies there.
    const rest = Math.max(0, d.t - d.flight);
    const hop = rest < 0.2 ? 0.45 * Math.sin((rest / 0.2) * Math.PI) : 0;
    const arc = d.from ? 0 : 4 * ARC * k * (1 - k);
    const size = d.size ?? 1;
    const high = (DIE_HALF + hop) * size + arc + (1 - k) * (d.from ?? HAND);
    d.orb.position.set(d.x0 + (d.x1 - d.x0) * k, high, d.z0 + (d.z1 - d.z0) * k);
    showFace(d.orb.quaternion, d.pips, d.yaw, (1 - k) * 2.5 * Math.PI);
    // It shrinks away at the end.
    d.orb.scale.setScalar(size * Math.min(1, (d.flight + RESTS - d.t) / 0.12 + 0.01));
  }

  private release(d: Die, ctx: Pick<CombatContext, "effects">): void {
    if (d.orb) ctx.effects?.releaseShot(d.orb);
    d.orb = null;
  }
}

const near = new Int32Array(12);
/** Dice for the same target come down this far beside it (m): it is still well within their blasts. */
const BESIDE = 1.05;

/**
 * Where to throw `n` dice: at an elite or boss first (or where the crowd is thickest), then all about. What
 * is left over goes beside the first.
 */
export function aims(ctx: CombatContext, n: number, range = RANGE): { x: number; z: number }[] {
  const { swarm, heroX, heroZ } = ctx;
  const found = swarm.nearestAlive(heroX, heroZ, near.length, range, near);
  if (found === 0) return [];
  const others = Array.from(near.subarray(0, found));
  const big = biggest(swarm, heroX, heroZ, range);
  const first = big >= 0 ? big : densest(swarm, heroX, heroZ, range);
  // The nearest stand side by side: every third of them spreads the blasts.
  const picks = [first, ...others.filter((i) => i !== first).filter((_, k) => k % 3 === 0)].slice(0, n);
  return Array.from({ length: n }, (_, k) => {
    const i = picks[k] ?? first;
    const beside = k < picks.length ? 0 : BESIDE;
    const dx = heroX - swarm.x[i];
    const dz = heroZ - swarm.z[i];
    const d = Math.hypot(dx, dz) || 1;
    // (It walks on while the die is in the air.)
    const ahead = Math.min(0.6, 0.12 * d) / d;
    return {
      x: swarm.x[i] + dx * ahead + Math.cos(k * 2.4) * beside,
      z: swarm.z[i] + dz * ahead + Math.sin(k * 2.4) * beside,
    };
  });
}

/** Dice thrown on a cooldown that blast by their number, 6 going on to somebody else (命運骰子, 灌鉛骰). */
export class DiceThrower {
  readonly tray = new DiceTray();
  private timer = 0.6;

  update(dt: number, ctx: CombatContext, spec: DiceSpec): void {
    const { tray } = this;
    this.timer -= dt;
    if (this.timer <= 0) {
      const at = aims(ctx, shots(ctx, spec.count));
      if (at.length === 0) this.timer = 0;
      else {
        this.timer += nextCooldown(ctx, spec.cooldown);
        for (const { x, z } of at) this.send(ctx, ctx.heroX, ctx.heroZ, x, z, spec.rerolls, spec);
      }
    }
    tray.update(dt, ctx, ({ x1, z1, pips, rerolls = 0 }) => {
      blast(ctx, x1, z1, spec.damage, spec.radius, pips);
      if (pips === 6 && rerolls > 0) this.again(ctx, x1, z1, rerolls - 1, spec);
    });
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.tray.clear(ctx);
    this.timer = 0.6;
  }

  private send(
    ctx: CombatContext,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    rerolls: number,
    { lowest }: DiceSpec,
  ): void {
    const look = lowest ? "leadDie" : "die";
    this.tray.toss(ctx, { x0, z0, x1, z1, pips: this.tray.roll(ctx, lowest), rerolls, look });
  }

  /** A 6: the die is thrown on from where it lies, at whoever stands well beyond its blast. */
  private again(ctx: CombatContext, x: number, z: number, rerolls: number, spec: DiceSpec): void {
    const { swarm } = ctx;
    const found = swarm.nearestAlive(x, z, near.length, HOP, near);
    if (found === 0) return;
    const i = near[found - 1];
    ctx.cues?.emit("diceSix", x, z);
    this.send(ctx, x, z, swarm.x[i], swarm.z[i], rerolls, spec);
  }
}

/** 命運骰子: big dice, thrown into the crowd. The more pips, the harder and wider the blast. */
export class FateDice implements Weapon {
  readonly id = "dice" as const;
  level = 1;
  readonly thrower = new DiceThrower();

  update(dt: number, ctx: CombatContext): void {
    this.thrower.update(dt, ctx, WEAPONS.dice.levels[this.level - 1]);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.thrower.clear(ctx);
  }
}
