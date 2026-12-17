import { WEAPON_COLORS } from "../../content/evolutions";
import { WEAPONS } from "../../content/upgrades";
import type { CueName } from "../cues";
import { biggest, densest, segmentDistance } from "./evolved/targeting";
import { nextCooldown, shots, type CombatContext, type Weapon } from "./Weapon";

/** Radians between the lances of one thrust. */
const FAN = 0.3;
/** With nobody in reach, look again this soon instead of waiting a whole cooldown. */
const RETRY = 0.25;
/** Seconds between the thrusts of a 連環槍 flurry. */
const REPEAT_GAP = 0.14;
/** How long a thrust's streak stays on screen (seconds). */
const FLASH = 0.15;

/** What one thrust of lances looks like (the base weapon's levels, or an evolved form's stats). */
export interface LanceSpec {
  damage: number;
  count: number;
  length: number;
  width: number;
  cooldown: number;
  eliteMul: number;
  /** 1: thrust `count` lances evenly all round (turning 45° each time) instead of at a target. */
  cross?: number;
  /** Thrusts again this many more times after each one, REPEAT_GAP apart, aiming anew each time. */
  repeat?: number;
}

/** The cues a form's thrusts send (what they look like). */
export interface LanceLook {
  /** Each lance (size: its length, value: its heading). */
  thrust?: CueName;
  /** Where each lance's point ends. */
  tip?: CueName;
  /** Each volley, at the hero. */
  volley?: CueName;
}

/**
 * Lances thrust out from the hero in a straight line: everything along it is run through at once,
 * elites and bosses for `eliteMul` times the damage. Aims at the biggest elite or boss in reach,
 * else at the thickest part of the crowd. Shared by 破陣長槍 and its evolved forms.
 */
export class Lances {
  private timer = 0.4;
  private turn = 0;
  private pending = 0;
  private gap = 0;
  /** Lances thrust so far (for tests). */
  thrusts = 0;

  constructor(private readonly look: LanceLook = { thrust: "lanceThrust" }) {}

  update(dt: number, ctx: CombatContext, spec: LanceSpec, color: number): void {
    if (this.pending > 0) {
      this.gap -= dt;
      if (this.gap <= 0) {
        this.pending--;
        this.gap += REPEAT_GAP;
        this.volley(spec, ctx, color);
      }
    }
    this.timer -= dt;
    if (this.timer <= 0) {
      if (this.volley(spec, ctx, color)) {
        this.timer += nextCooldown(ctx, spec.cooldown);
        this.pending = spec.repeat ?? 0;
        this.gap = REPEAT_GAP;
      } else this.timer = RETRY;
    }
  }

  clear(): void {
    this.timer = 0.4;
    this.turn = 0;
    this.pending = 0;
  }

  private volley(spec: LanceSpec, ctx: CombatContext, color: number): boolean {
    const { swarm, heroX, heroZ } = ctx;
    const length = spec.length * ctx.areaMul;
    const n = shots(ctx, spec.count);
    let aim: number;
    let gap: number;
    if (spec.cross) {
      if (!swarm.anyAliveInRadius(heroX, heroZ, length)) return false;
      aim = this.turn;
      gap = (Math.PI * 2) / n;
      this.turn += Math.PI / 4;
    } else {
      let t = biggest(swarm, heroX, heroZ, length);
      if (t < 0) t = densest(swarm, heroX, heroZ, length);
      if (t < 0) return false;
      gap = FAN;
      aim = Math.atan2(swarm.z[t] - heroZ, swarm.x[t] - heroX) - (gap * (n - 1)) / 2;
    }
    for (let k = 0; k < n; k++) this.thrust(aim + k * gap, length, spec, ctx, color);
    if (this.look.volley) ctx.cues?.emit(this.look.volley, heroX, heroZ);
    return true;
  }

  private thrust(angle: number, length: number, spec: LanceSpec, ctx: CombatContext, color: number): void {
    const { swarm, heroX, heroZ } = ctx;
    this.thrusts++;
    const ex = heroX + Math.cos(angle) * length;
    const ez = heroZ + Math.sin(angle) * length;
    const width = spec.width * ctx.areaMul;
    swarm.forEachAliveInRadius((heroX + ex) / 2, (heroZ + ez) / 2, length / 2 + width, (i) => {
      if (segmentDistance(swarm.x[i], swarm.z[i], heroX, heroZ, ex, ez) > width) return;
      const elite = !swarm.kinds[swarm.kind[i]].raisable;
      swarm.damage(i, spec.damage * (elite ? spec.eliteMul : 1), heroX, heroZ);
      ctx.cues?.emit(elite ? "lancePierce" : "lanceHit", swarm.x[i], swarm.z[i]);
    });
    ctx.effects?.zap(heroX, heroZ, ex, ez, color, FLASH);
    if (this.look.thrust) ctx.cues?.emit(this.look.thrust, heroX, heroZ, length, angle);
    if (this.look.tip) ctx.cues?.emit(this.look.tip, ex, ez);
  }
}

/** 破陣長槍: thrusts through a whole line of enemies, the elites and bosses first. */
export class BreakerLance implements Weapon {
  readonly id = "lance" as const;
  level = 1;
  readonly lances = new Lances();

  update(dt: number, ctx: CombatContext): void {
    this.lances.update(dt, ctx, WEAPONS.lance.levels[this.level - 1], WEAPON_COLORS.lance);
  }

  clear(): void {
    this.lances.clear();
  }
}
