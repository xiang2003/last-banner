import { EVOLUTIONS } from "../../../content/evolutions";
import { showFace } from "../../../render/vfx/dieFaces";
import { DIE_HALF, type Shot } from "../../../render/vfx/Shots";
import { aims, blast, DiceThrower, DiceTray, MEAN, type Hand } from "../FateDice";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

/** How far from the middle of a hand its three dice come down (m). */
const APART = 1.15;

/** One hand of 豹子: what its three numbers make of each die. */
export function read(hand: readonly number[]): "triple" | "straight" | "pair" | "nothing" {
  const [a, b, c] = hand.toSorted((x, y) => x - y);
  if (a === c) return "triple";
  if (b === a + 1 && c === b + 1) return "straight";
  return a === b || b === c ? "pair" : "nothing";
}

/** 豹子: three dice at a time, played as a hand. */
export class Jackpot implements Weapon {
  readonly id = "dice" as const;
  readonly form = "jackpot" as const;
  level = 5;
  private readonly tray = new DiceTray();
  private timer = 0.6;

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.dice.jackpot.stats;
    this.timer -= dt;
    if (this.timer <= 0) {
      const [at] = aims(ctx, 1);
      if (at) {
        this.timer += nextCooldown(ctx, s.cooldown);
        this.deal(ctx, at.x, at.z);
      } else this.timer = 0;
    }
    this.tray.update(dt, ctx, ({ hand }) => {
      if (hand && ++hand.down === hand.pips.length) this.play(ctx, hand);
    });
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.tray.clear(ctx);
    this.timer = 0.6;
  }

  private deal(ctx: CombatContext, x: number, z: number): void {
    const hand: Hand = { pips: [0, 1, 2].map(() => this.tray.roll(ctx)), x, z, down: 0 };
    // Side by side, the way they are read; thrown together, so all as long in the air.
    hand.pips.forEach((pips, k) => {
      const off = (k - 1) * APART;
      const { heroX, heroZ } = ctx;
      this.tray.toss(ctx, { x0: heroX + off, z0: heroZ, x1: x + off, z1: z, pips, hand, look: "goldDie" });
    });
  }

  /** All three are down. */
  private play(ctx: CombatContext, { pips, x, z }: Hand): void {
    const s = EVOLUTIONS.dice.jackpot.stats;
    const { swarm } = ctx;
    const made = read(pips);
    pips.forEach((n, k) => {
      const twin = made === "pair" && pips.filter((other) => other === n).length === 2;
      const wide = made === "straight" ? s.straight : 1;
      blast(ctx, x + (k - 1) * APART, z, s.damage * (twin ? s.pair : 1), s.radius * wide, n);
    });
    if (made !== "triple") return;
    ctx.cues?.emit("diceTriple", x, z, s.wave, pips[0]);
    const dealt = (s.damage * s.triple * pips[0]) / MEAN;
    swarm.forEachAliveInRadius(x, z, s.wave, (i) => swarm.damage(i, dealt, x, z));
  }
}

/** 灌鉛骰: never less than 4, and every 6 goes on. */
export class LoadedDice implements Weapon {
  readonly id = "dice" as const;
  readonly form = "loaded" as const;
  level = 5;
  private readonly thrower = new DiceThrower();

  update(dt: number, ctx: CombatContext): void {
    this.thrower.update(dt, ctx, EVOLUTIONS.dice.loaded.stats);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.thrower.clear(ctx);
  }
}

/** How much larger than the others 巨骰 is, and the seconds it lies there. */
const GIANT = 2.9;
const LIES = 0.8;
/** It rolls at least so far (m), however near its target stands. */
const LEAST = 3;
/** Metres between two of the dust clouds it raises. */
const THUD = DIE_HALF * GIANT * 2;

interface Boulder {
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** Metres to go. */
  left: number;
  rest: number;
  pips: number;
  thud: number;
  hit: Set<number>;
  orb: Shot | null;
}

/** 巨骰: one die taller than a man, rolled over the crowd up to its target, where it blasts by its number. */
export class ColossalDie implements Weapon {
  readonly id = "dice" as const;
  readonly form = "colossal" as const;
  level = 5;
  /** (Only what it rolls: the die itself is no small one.) */
  private readonly luck = new DiceTray();
  private readonly rolling: Boulder[] = [];
  private timer = 0.6;

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.dice.colossal.stats;
    this.timer -= dt;
    if (this.timer <= 0) {
      const [at] = aims(ctx, 1, s.length);
      if (at) {
        this.timer += nextCooldown(ctx, s.cooldown);
        this.start(ctx, at.x, at.z);
      } else this.timer = 0;
    }
    for (let k = this.rolling.length - 1; k >= 0; k--) this.roll(this.rolling[k], k, dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (const b of this.rolling) if (b.orb) ctx.effects?.releaseShot(b.orb);
    this.rolling.length = 0;
    this.luck.clear(ctx);
    this.timer = 0.6;
  }

  private start(ctx: CombatContext, x: number, z: number): void {
    const dx = x - ctx.heroX;
    const dz = z - ctx.heroZ;
    const d = Math.hypot(dx, dz) || 1;
    this.rolling.push({
      x: ctx.heroX,
      z: ctx.heroZ,
      dx: dx / d,
      dz: dz / d,
      left: Math.max(d, LEAST),
      rest: LIES,
      pips: this.luck.roll(ctx),
      thud: 0,
      hit: new Set(),
      orb: ctx.effects?.acquireShot("giantDie", 0x3ee09a) ?? null,
    });
  }

  private roll(b: Boulder, k: number, dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.dice.colossal.stats;
    const { swarm } = ctx;
    if (b.left > 0) {
      const step = Math.min(s.speed * dt, b.left);
      b.x += b.dx * step;
      b.z += b.dz * step;
      b.left -= step;
      swarm.forEachAliveInRadius(b.x, b.z, s.width * ctx.areaMul, (i) => {
        const uid = swarm.uid[i];
        if (b.hit.has(uid)) return;
        b.hit.add(uid);
        swarm.damage(i, s.crush, b.x - b.dx, b.z - b.dz);
      });
      b.thud -= step;
      if (b.thud <= 0) {
        b.thud += THUD;
        ctx.cues?.emit("diceRoll", b.x, b.z, s.width, Math.atan2(b.dz, b.dx));
      }
      if (b.left <= 0) {
        ctx.cues?.emit("colossalDie", b.x, b.z, s.radius * ctx.areaMul, b.pips);
        blast(ctx, b.x, b.z, s.damage, s.radius, b.pips);
      }
    } else if ((b.rest -= dt) <= 0) {
      if (b.orb) ctx.effects?.releaseShot(b.orb);
      this.rolling.splice(k, 1);
      return;
    }
    if (!b.orb) return;
    const half = DIE_HALF * GIANT;
    // A quarter turn for every side's length; it stands on an edge half-way through each.
    const left = (b.left / (2 * half)) * (Math.PI / 2);
    const lift = Math.abs(Math.sin(left)) + Math.abs(Math.cos(left));
    showFace(b.orb.quaternion, b.pips, Math.atan2(b.dz, b.dx), left);
    b.orb.position.set(b.x, half * lift, b.z);
    b.orb.scale.setScalar(GIANT * Math.min(1, b.rest / 0.15 + 0.01));
  }
}
