import { ENEMIES, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import type { Effects } from "../../render/Effects";
import type { Rng } from "../../util/rng";
import { ANIM, MODE, type EnemySwarm } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import { RITUAL } from "./EnemyAI";

/** What a boss controller may read and act on each frame. */
export interface BossContext {
  swarm: EnemySwarm;
  hazards: Hazards;
  effects?: Effects;
  rng: Rng;
  dt: number;
  now: number;
  hx: number;
  hz: number;
  /** The stage's current HP for a 1× enemy (summons scale from it). */
  baseHp: number;
}

/** Drives one boss in the swarm, found each frame by its uid. */
export interface BossBrain {
  readonly enemy: EnemyId;
  readonly uid: number;
  /** Short status for the health bar ("" when nothing special). */
  readonly status: string;
  update(ctx: BossContext, i: number): void;
}

export const DEATH_KNIGHT = {
  /** Seconds between attack patterns. */
  every: 3.2,
  /** Arc slashes per pattern, each aimed at the hero when it is announced. */
  slashes: 3,
  slashGap: 0.75,
  slashWarn: 0.7,
  slashRadius: 4.6,
  slashHalfAngle: Math.PI / 3,
  slashDamage: 18,
  /** Starts a slash pattern when the hero is this close… */
  reach: 6,
  /** …and summons instead every n-th pattern. */
  summonEvery: 3,
  summonCount: 6,
  castTime: 1.2,
} as const;

export const LICH_KING = {
  /** Hovers this far from the hero (slower than the hero, so it can be caught). */
  keepDistance: 4,
  /** Phase 1 ends (adds phase) at this HP share; phase 3 is the rest. */
  addsAt: 0.66,
  necromancers: 4,
  necromancerHpMul: 0.6,
  necromancerDistance: 9,
  ringEvery: 5.5,
  ringWarn: 1.6,
  ringInner: 2.2,
  ringOuter: 11,
  ringGap: (32 * Math.PI) / 180,
  ringDamage: 24,
  boltEvery: 2.4,
  bolts: 5,
  boltSpread: 0.5,
  boltSpeed: 9,
  boltDamage: 10,
  stormEvery: 6.5,
  stormWarn: 2.2,
  stormRadius: 13,
  stormSafe: 3,
  stormSafeRadius: 1.8,
  stormDamage: 32,
  castTime: 1.0,
} as const;

const ICE = 0x7fd8ff;
const SHADOW = 0x9a5aff;
const SLASH = 0xff2a55;
const SKELETON = ENEMY_INDEX.skeleton;
const NECROMANCER = ENEMY_INDEX.necromancer;

/** 死亡騎士: closes in, then three telegraphed cleaves in a row; every third pattern raises an escort. */
export class DeathKnightBrain implements BossBrain {
  readonly enemy = "deathKnight" as const;
  status = "";
  private timer: number = DEATH_KNIGHT.every;
  private slashesLeft = 0;
  private patterns = 0;

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, dt, now, hx, hz } = ctx;
    const dx = hx - s.x[i];
    const dz = hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    this.timer -= dt;

    if (this.slashesLeft > 0) {
      s.mode[i] = MODE.hold;
      if (this.timer > 0) return;
      hazards.strike(now, DEATH_KNIGHT.slashWarn, DEATH_KNIGHT.slashDamage, {
        shape: "arc",
        x: s.x[i],
        z: s.z[i],
        dirX: dx,
        dirZ: dz,
        radius: DEATH_KNIGHT.slashRadius,
        halfAngle: DEATH_KNIGHT.slashHalfAngle,
        color: SLASH,
      });
      s.act(i, ANIM.attack, DEATH_KNIGHT.slashGap);
      this.slashesLeft--;
      this.timer = this.slashesLeft > 0 ? DEATH_KNIGHT.slashGap : DEATH_KNIGHT.every;
      if (this.slashesLeft === 0) this.status = "";
      return;
    }

    // Between patterns: walk at the hero.
    if (s.mode[i] !== MODE.chase) {
      s.mode[i] = MODE.chase;
      s.walk(i);
    }
    if (this.timer > 0) return;
    this.patterns++;
    if (this.patterns % DEATH_KNIGHT.summonEvery === 0) {
      s.act(i, ANIM.cast, DEATH_KNIGHT.castTime);
      for (let k = 0; k < DEATH_KNIGHT.summonCount; k++) {
        const a = (k / DEATH_KNIGHT.summonCount) * Math.PI * 2;
        s.spawnAt(s.x[i] + Math.cos(a) * 1.8, s.z[i] + Math.sin(a) * 1.8, ctx.baseHp, SKELETON, hx, hz);
      }
      ctx.effects?.ring(s.x[i], s.z[i], 2.5, SHADOW, 0.5);
      ctx.hazards.cues?.emit("summon", s.x[i], s.z[i]);
      this.timer = DEATH_KNIGHT.every;
    } else if (d <= DEATH_KNIGHT.reach) {
      this.slashesLeft = DEATH_KNIGHT.slashes;
      this.status = "斬擊！";
      this.timer = 0;
    } else {
      // Not close enough yet: try again shortly.
      this.patterns--;
      this.timer = 0.3;
    }
  }
}

type LichPhase = 1 | 2 | 3;

/**
 * 巫妖王, three phases:
 * 1. Keeps its distance, fires frost bolts and an ice ring with one safe gap.
 * 2. At two thirds HP: invulnerable while four necromancers stand around the hero, rooted, channelling.
 * 3. When they fall: frost storms that cover everything but a few safe circles, plus rings.
 */
export class LichKingBrain implements BossBrain {
  readonly enemy = "lichKing" as const;
  status = "";
  phase: LichPhase = 1;
  private ringTimer: number = LICH_KING.ringEvery * 0.6;
  private boltTimer: number = LICH_KING.boltEvery;
  private stormTimer: number = LICH_KING.stormEvery * 0.5;
  private castUntil = 0;
  private readonly adds: number[] = [];

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    const dx = s.x[i] - hx;
    const dz = s.z[i] - hz;
    const d = Math.hypot(dx, dz) || 1;
    if (now >= this.castUntil) {
      s.mode[i] = MODE.goal;
      s.goalSpeed[i] = 0;
      s.goalX[i] = hx + (dx / d) * LICH_KING.keepDistance;
      s.goalZ[i] = hz + (dz / d) * LICH_KING.keepDistance;
      if (s.anim[i] !== ANIM.walk) s.walk(i);
    } else {
      s.mode[i] = MODE.hold;
    }

    if (this.phase === 1 && s.hp[i] <= s.maxHp[i] * LICH_KING.addsAt) this.summonAdds(ctx, i);
    if (this.phase === 2) {
      // Stay untouchable until every necromancer is gone.
      for (let k = this.adds.length - 1; k >= 0; k--) {
        const j = s.indexOf(this.adds[k]);
        if (j < 0 || !s.isAlive(j)) this.adds.splice(k, 1);
      }
      this.status = `無敵：剩 ${this.adds.length} 名死靈法師`;
      if (this.adds.length === 0) {
        this.phase = 3;
        this.status = "";
        s.invulnerable[i] = 0;
        ctx.effects?.blast(s.x[i], s.z[i], 3, ICE);
        ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 3);
      }
    }

    this.boltTimer -= dt;
    if (this.boltTimer <= 0) {
      this.boltTimer = LICH_KING.boltEvery;
      this.frostBolts(ctx, i);
    }
    if (this.phase !== 2) {
      this.ringTimer -= dt;
      if (this.ringTimer <= 0) {
        this.ringTimer = this.phase === 3 ? LICH_KING.ringEvery * 1.6 : LICH_KING.ringEvery;
        this.iceRing(ctx, i);
      }
    }
    if (this.phase === 3) {
      this.stormTimer -= dt;
      if (this.stormTimer <= 0) {
        this.stormTimer = LICH_KING.stormEvery;
        this.storm(ctx, i);
      }
    }
  }

  private cast(ctx: BossContext, i: number): void {
    ctx.swarm.act(i, ANIM.cast, LICH_KING.castTime);
    this.castUntil = ctx.now + LICH_KING.castTime;
  }

  private frostBolts(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, hx, hz } = ctx;
    const base = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const n = LICH_KING.bolts;
    for (let k = 0; k < n; k++) {
      const a = base + (k - (n - 1) / 2) * (LICH_KING.boltSpread / (n - 1)) * 2;
      hazards.shoot(
        s.x[i],
        s.z[i],
        Math.cos(a),
        Math.sin(a),
        LICH_KING.boltSpeed,
        LICH_KING.boltDamage,
        18,
        ICE,
      );
    }
  }

  /** A ring around the lich with one gap, turned roughly toward the hero so it can be reached. */
  private iceRing(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz, rng } = ctx;
    const toHero = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const gap = toHero + (rng() - 0.5) * Math.PI * 0.9;
    this.cast(ctx, i);
    hazards.strike(now, LICH_KING.ringWarn, LICH_KING.ringDamage, {
      shape: "ring",
      x: s.x[i],
      z: s.z[i],
      inner: LICH_KING.ringInner,
      radius: LICH_KING.ringOuter,
      dirX: Math.cos(gap),
      dirZ: Math.sin(gap),
      halfAngle: LICH_KING.ringGap,
      color: ICE,
    });
  }

  private summonAdds(ctx: BossContext, i: number): void {
    const { swarm: s, hx, hz, rng } = ctx;
    this.phase = 2;
    s.invulnerable[i] = 1;
    this.cast(ctx, i);
    const hp = ctx.baseHp * ENEMIES.necromancer.hpMul * LICH_KING.necromancerHpMul;
    const start = rng() * Math.PI * 2;
    for (let k = 0; k < LICH_KING.necromancers; k++) {
      const a = start + (k / LICH_KING.necromancers) * Math.PI * 2;
      const r = LICH_KING.necromancerDistance;
      const j = s.spawnAt(hx + Math.cos(a) * r, hz + Math.sin(a) * r, hp, NECROMANCER, hx, hz);
      if (j < 0) continue;
      // They stand and channel the ward: the hero has to go to them, not chase them.
      s.phase[j] = RITUAL;
      s.mode[j] = MODE.hold;
      s.act(j, ANIM.cast);
      this.adds.push(s.uid[j]);
    }
    ctx.effects?.ring(s.x[i], s.z[i], 4, SHADOW, 0.6);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  /** Frost everywhere around the hero except a few safe circles nearby. */
  private storm(ctx: BossContext, i: number): void {
    const { hazards, now, hx, hz, rng } = ctx;
    this.cast(ctx, i);
    const safe: number[] = [];
    const start = rng() * Math.PI * 2;
    for (let k = 0; k < LICH_KING.stormSafe; k++) {
      const a = start + (k / LICH_KING.stormSafe) * Math.PI * 2 + (rng() - 0.5) * 0.6;
      const r = 2.5 + rng() * 3;
      safe.push(hx + Math.cos(a) * r, hz + Math.sin(a) * r);
    }
    hazards.strike(now, LICH_KING.stormWarn, LICH_KING.stormDamage, {
      shape: "storm",
      x: hx,
      z: hz,
      radius: LICH_KING.stormRadius,
      safe,
      safeRadius: LICH_KING.stormSafeRadius,
      color: ICE,
    });
  }
}

/** The controller for a scripted boss, or undefined for enemies that need none. */
export function createBossBrain(enemy: EnemyId, uid: number): BossBrain | undefined {
  if (enemy === "deathKnight") return new DeathKnightBrain(uid);
  if (enemy === "lichKing") return new LichKingBrain(uid);
  return undefined;
}
