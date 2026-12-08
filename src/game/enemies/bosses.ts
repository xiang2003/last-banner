import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import type { Effects } from "../../render/Effects";
import type { Rng } from "../../util/rng";
import { ANIM, MODE, type EnemySwarm } from "../EnemySwarm";
import type { Eruptions } from "../Eruptions";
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
  /** The stage's lava vents (a boss of the abyss can set them off). */
  eruptions?: Eruptions;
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

export const EXECUTIONER = {
  /** Seconds between attack patterns. */
  every: 3.4,
  /** Starts a pattern when the hero is this close. */
  reach: 7,
  /** Two chops along a line, each aimed at the hero when it is announced… */
  chops: 2,
  chopGap: 0.8,
  chopWarn: 0.75,
  chopLength: 9,
  chopWidth: 1.2,
  chopDamage: 22,
  /** …then the execution: a slam all around itself. */
  slamWarn: 0.9,
  slamRadius: 3.8,
  slamDamage: 26,
  /** Burn stacks the slam adds (a mini-boss: ordinary fire, it never burns the hero to death). */
  slamBurn: 1,
  /** Every n-th pattern calls imps instead. */
  summonEvery: 3,
  summonCount: 8,
  castTime: 1.2,
} as const;

export const ASH_DUKE = {
  keepDistance: 5.5,
  /** Phase 2 (the lava surge) at this HP share, phase 3 (judgement) at the second. */
  surgeAt: 0.6,
  /** …or the surge after this many seconds of phase 1 anyway: he cannot hang back forever. */
  surgeAfter: 75,
  judgementAt: 0.3,
  boltEvery: 2.6,
  bolts: 3,
  boltSpread: 0.35,
  boltSpeed: 10,
  boltDamage: 11,
  boltBurn: 1,
  /** Meteors: one on the hero, the rest scattered around it. */
  meteorEvery: 4.5,
  meteors: 4,
  meteorWarn: 1.3,
  meteorRadius: 2.3,
  meteorScatter: 6,
  meteorDamage: 20,
  /** Meteors burn (boss fire: it can kill); in phase 3 they leave burning ground. */
  meteorBurn: 2,
  meteorFireSeconds: 3,
  /** Phase 2: he walks at the hero, sets off every vent near it and bursts into flame around himself. */
  surgeImps: 6,
  lavaEvery: 4,
  lavaDamage: 22,
  novaEvery: 5,
  novaWarn: 1.1,
  novaRadius: 4.5,
  novaDamage: 24,
  /** Phase 3: lines of fire from him in a cross, turned 45° each time. */
  crossEvery: 3.8,
  crossWarn: 1.2,
  crossLength: 16,
  crossWidth: 1.1,
  crossDamage: 26,
  crossBurn: 1,
  castTime: 1.0,
} as const;

const ICE = 0x7fd8ff;
const SHADOW = 0x9a5aff;
const SLASH = 0xff2a55;
const SKELETON = ENEMY_INDEX.skeleton;
const NECROMANCER = ENEMY_INDEX.necromancer;
const IMP = ENEMY_INDEX.imp;
const FIRE = 0xff6a1a;
const EMBER = 0xffb040;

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
      const count = Math.min(DEATH_KNIGHT.summonCount, s.summonRoom);
      for (let k = 0; k < count; k++) {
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

/** Call `count` enemies of `kind` in a circle around boss `i`. */
function summonRing(ctx: BossContext, i: number, kind: number, count: number, color: number): void {
  const { swarm: s, hx, hz } = ctx;
  const hp = ctx.baseHp * ENEMIES[ENEMY_IDS[kind]].hpMul;
  const room = Math.min(count, s.summonRoom);
  for (let k = 0; k < room; k++) {
    const a = (k / count) * Math.PI * 2;
    s.spawnAt(s.x[i] + Math.cos(a) * 1.8, s.z[i] + Math.sin(a) * 1.8, hp, kind, hx, hz);
  }
  ctx.effects?.ring(s.x[i], s.z[i], 2.5, color, 0.5);
  ctx.hazards.cues?.emit("summon", s.x[i], s.z[i]);
}

/**
 * 深淵處刑者: closes in, chops twice along a line and then slams the ground all around itself, so
 * the hero must first sidestep and then back off; every third pattern calls a pack of imps.
 */
export class AbyssExecutionerBrain implements BossBrain {
  readonly enemy = "abyssExecutioner" as const;
  status = "";
  private timer: number = EXECUTIONER.every;
  /** Steps left in the current pattern: the chops, then the slam. */
  private stepsLeft = 0;
  private patterns = 0;

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, dt, now, hx, hz } = ctx;
    const dx = hx - s.x[i];
    const dz = hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    this.timer -= dt;

    if (this.stepsLeft > 0) {
      s.mode[i] = MODE.hold;
      if (this.timer > 0) return;
      if (this.stepsLeft > 1) {
        hazards.strike(now, EXECUTIONER.chopWarn, EXECUTIONER.chopDamage, {
          shape: "line",
          x: s.x[i],
          z: s.z[i],
          dirX: dx / d,
          dirZ: dz / d,
          length: EXECUTIONER.chopLength,
          width: EXECUTIONER.chopWidth,
          color: SLASH,
        });
        s.act(i, ANIM.attack, EXECUTIONER.chopGap);
        this.timer = EXECUTIONER.chopGap;
      } else {
        hazards.strike(now, EXECUTIONER.slamWarn, EXECUTIONER.slamDamage, {
          shape: "circle",
          x: s.x[i],
          z: s.z[i],
          radius: EXECUTIONER.slamRadius,
          burn: EXECUTIONER.slamBurn,
          color: FIRE,
        });
        s.act(i, ANIM.cast, EXECUTIONER.slamWarn + 0.3);
        this.timer = EXECUTIONER.every;
        this.status = "";
      }
      this.stepsLeft--;
      return;
    }

    if (s.mode[i] !== MODE.chase) {
      s.mode[i] = MODE.chase;
      s.walk(i);
    }
    if (this.timer > 0) return;
    this.patterns++;
    if (this.patterns % EXECUTIONER.summonEvery === 0) {
      s.act(i, ANIM.cast, EXECUTIONER.castTime);
      summonRing(ctx, i, IMP, EXECUTIONER.summonCount, FIRE);
      this.timer = EXECUTIONER.every;
    } else if (d <= EXECUTIONER.reach) {
      this.stepsLeft = EXECUTIONER.chops + 1;
      this.status = "處刑！";
      this.timer = 0;
    } else {
      this.patterns--;
      this.timer = 0.3;
    }
  }
}

type DukePhase = 1 | 2 | 3;

/**
 * 灰燼公爵, three phases:
 * 1. Keeps his distance, throws fireballs and calls meteors on and around the hero.
 * 2. At 60% HP (or 75 s into the fight, so he cannot hang back forever), the lava surge: he walks
 *    at the hero, every vent near it erupts in turn and fire bursts around him; imps pour out.
 * 3. At 30% HP, judgement: he keeps his distance again and sends lines of fire out in a turning
 *    cross, with meteors between that leave pools of fire.
 */
export class AshDukeBrain implements BossBrain {
  readonly enemy = "ashDuke" as const;
  status = "";
  phase: DukePhase = 1;
  private boltTimer: number = ASH_DUKE.boltEvery;
  private meteorTimer: number = ASH_DUKE.meteorEvery * 0.6;
  private lavaTimer = 0;
  private novaTimer = 0;
  private crossTimer = 0;
  private crossTurn = 0;
  private castUntil = 0;
  /** When phase 1 ends even if he is barely hurt (set on his first update). */
  private surgeBy = -1;
  /** Phase-3 meteors still falling: (time it lands, x, z) triples; each lights a pool on landing. */
  private readonly pools: number[] = [];

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    if (this.surgeBy < 0) this.surgeBy = now + ASH_DUKE.surgeAfter;
    if (this.phase === 1 && (s.hp[i] <= s.maxHp[i] * ASH_DUKE.surgeAt || now >= this.surgeBy))
      this.surge(ctx, i);
    if (this.phase === 2 && s.hp[i] <= s.maxHp[i] * ASH_DUKE.judgementAt) this.judgement(ctx, i);
    this.move(ctx, i);
    this.lightPools(ctx);

    this.boltTimer -= dt;
    if (this.boltTimer <= 0) {
      this.boltTimer = ASH_DUKE.boltEvery;
      this.fireballs(ctx, i);
    }
    if (this.phase !== 2) {
      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) {
        this.meteorTimer = this.phase === 3 ? ASH_DUKE.meteorEvery * 0.8 : ASH_DUKE.meteorEvery;
        this.meteors(ctx, i);
      }
    }
    if (this.phase === 2) {
      this.lavaTimer -= dt;
      if (this.lavaTimer <= 0) {
        this.lavaTimer = ASH_DUKE.lavaEvery;
        ctx.eruptions?.erupt(now, hx, hz, Infinity, ASH_DUKE.lavaDamage, ctx.hazards, ctx.rng);
      }
      this.novaTimer -= dt;
      if (this.novaTimer <= 0) {
        this.novaTimer = ASH_DUKE.novaEvery;
        this.cast(ctx, i);
        ctx.hazards.strike(now, ASH_DUKE.novaWarn, ASH_DUKE.novaDamage, {
          shape: "circle",
          x: s.x[i],
          z: s.z[i],
          radius: ASH_DUKE.novaRadius,
          color: FIRE,
        });
      }
    }
    if (this.phase === 3) {
      this.crossTimer -= dt;
      if (this.crossTimer <= 0) {
        this.crossTimer = ASH_DUKE.crossEvery;
        this.cross(ctx, i);
      }
    }
  }

  /** Phase 2 walks at the hero; the others hover at a distance. Casting roots him. */
  private move(ctx: BossContext, i: number): void {
    const { swarm: s, now, hx, hz } = ctx;
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    if (this.phase === 2) {
      if (s.mode[i] !== MODE.chase) {
        s.mode[i] = MODE.chase;
        s.walk(i);
      }
      return;
    }
    const dx = s.x[i] - hx;
    const dz = s.z[i] - hz;
    const d = Math.hypot(dx, dz) || 1;
    s.mode[i] = MODE.goal;
    s.goalSpeed[i] = 0;
    s.goalX[i] = hx + (dx / d) * ASH_DUKE.keepDistance;
    s.goalZ[i] = hz + (dz / d) * ASH_DUKE.keepDistance;
    if (s.anim[i] !== ANIM.walk) s.walk(i);
  }

  /** Light the pools of the meteors that have landed. */
  private lightPools(ctx: BossContext): void {
    const pools = this.pools;
    let kept = 0;
    for (let k = 0; k < pools.length; k += 3) {
      if (ctx.now < pools[k]) {
        pools[kept++] = pools[k];
        pools[kept++] = pools[k + 1];
        pools[kept++] = pools[k + 2];
        continue;
      }
      ctx.hazards.fire(ctx.now, ASH_DUKE.meteorFireSeconds, {
        shape: "circle",
        x: pools[k + 1],
        z: pools[k + 2],
        radius: ASH_DUKE.meteorRadius * 0.8,
        burn: 1,
        burnLethal: true,
        color: EMBER,
      });
    }
    pools.length = kept;
  }

  private cast(ctx: BossContext, i: number): void {
    ctx.swarm.act(i, ANIM.cast, ASH_DUKE.castTime);
    this.castUntil = ctx.now + ASH_DUKE.castTime;
  }

  private surge(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.phase = 2;
    this.status = "熔岩湧動";
    this.cast(ctx, i);
    this.lavaTimer = ASH_DUKE.castTime;
    this.novaTimer = ASH_DUKE.novaEvery * 0.5;
    summonRing(ctx, i, IMP, ASH_DUKE.surgeImps, FIRE);
    ctx.effects?.blast(s.x[i], s.z[i], 3, FIRE);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  private judgement(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.phase = 3;
    this.status = "灰燼審判";
    this.crossTimer = ASH_DUKE.castTime;
    ctx.effects?.blast(s.x[i], s.z[i], 3, EMBER);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 3);
  }

  private fireballs(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, hx, hz } = ctx;
    const base = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const n = ASH_DUKE.bolts;
    for (let k = 0; k < n; k++) {
      const a = base + (k - (n - 1) / 2) * (ASH_DUKE.boltSpread / (n - 1)) * 2;
      hazards.shoot(
        s.x[i],
        s.z[i],
        Math.cos(a),
        Math.sin(a),
        ASH_DUKE.boltSpeed,
        ASH_DUKE.boltDamage,
        18,
        FIRE,
        ASH_DUKE.boltBurn,
      );
    }
  }

  private meteors(ctx: BossContext, i: number): void {
    const { hazards, now, hx, hz, rng } = ctx;
    this.cast(ctx, i);
    for (let k = 0; k < ASH_DUKE.meteors; k++) {
      const a = rng() * Math.PI * 2;
      const r = k === 0 ? 0 : 2 + rng() * (ASH_DUKE.meteorScatter - 2);
      const x = hx + Math.cos(a) * r;
      const z = hz + Math.sin(a) * r;
      hazards.strike(now, ASH_DUKE.meteorWarn, ASH_DUKE.meteorDamage, {
        shape: "circle",
        x,
        z,
        radius: ASH_DUKE.meteorRadius,
        burn: ASH_DUKE.meteorBurn,
        burnLethal: true,
        color: EMBER,
      });
      // Judgement: where a meteor lands, the ground burns on (lit only once it has landed).
      if (this.phase === 3) this.pools.push(now + ASH_DUKE.meteorWarn, x, z);
    }
  }

  private cross(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now } = ctx;
    this.cast(ctx, i);
    const turn = this.crossTurn++ % 2 === 0 ? 0 : Math.PI / 4;
    for (let k = 0; k < 4; k++) {
      const a = turn + (k * Math.PI) / 2;
      hazards.strike(now, ASH_DUKE.crossWarn, ASH_DUKE.crossDamage, {
        shape: "line",
        x: s.x[i],
        z: s.z[i],
        dirX: Math.cos(a),
        dirZ: Math.sin(a),
        length: ASH_DUKE.crossLength,
        width: ASH_DUKE.crossWidth,
        burn: ASH_DUKE.crossBurn,
        burnLethal: true,
        color: FIRE,
      });
    }
  }
}

/** The controller for a scripted boss, or undefined for enemies that need none. */
export function createBossBrain(enemy: EnemyId, uid: number): BossBrain | undefined {
  if (enemy === "deathKnight") return new DeathKnightBrain(uid);
  if (enemy === "lichKing") return new LichKingBrain(uid);
  if (enemy === "abyssExecutioner") return new AbyssExecutionerBrain(uid);
  if (enemy === "ashDuke") return new AshDukeBrain(uid);
  return undefined;
}
