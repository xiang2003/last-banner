import { ENEMY_INDEX, type EnemyId } from "../../../content/enemies";
import { DEMOLITION_MASTER, THUNDER_WARDEN } from "../../../content/lands/frost/bosses";
import { ANIM, MODE } from "../../EnemySwarm";
import { summonRing, ultimate, ULTIMATE, type BossBrain, type BossContext } from "../bosses";
import { fanOfLines, keepOff, pursue, refuges } from "./kit";

/** 霜嶺雪原: 爆破大師 and 雷霆守望者. Their numbers are in content/lands/frost/bosses.ts. */
const POWDER = 0xff9a4a;
const BOLT = 0x9ad8ff;
const GRUNT = ENEMY_INDEX.frostGrunt;
const MINER = ENEMY_INDEX.dwarfMiner;

/**
 * 爆破大師: throws bombs at the hero and all round them (walk on), then sets off the charge buried under
 * himself and a wider ring after it (out, and in again); by turns.
 */
export class DemolitionMasterBrain implements BossBrain {
  readonly enemy = "demolitionMaster" as const;
  status = "";
  private timer: number = DEMOLITION_MASTER.every;
  private moves = 0;
  private castUntil = 0;
  /** When the charge's outer ring is called (−1: not). */
  private outerAt = -1;

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    this.timer -= dt;
    if (this.outerAt >= 0 && now >= this.outerAt) this.outerRing(ctx, i);
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    this.status = "";
    pursue(ctx, i);
    if (this.timer > 0) return;
    if (Math.hypot(hx - s.x[i], hz - s.z[i]) > DEMOLITION_MASTER.reach) {
      this.timer = 0.3;
      return;
    }
    const angry = s.hp[i] <= s.maxHp[i] * 0.5;
    this.timer = DEMOLITION_MASTER.every * (angry ? DEMOLITION_MASTER.haste : 1);
    if (this.moves++ % 2 === 0) this.bombs(ctx, i);
    else this.charge(ctx, i);
  }

  /** The first where the hero stands, the others round them; they land one after another. */
  private bombs(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, rng, now, hx, hz } = ctx;
    const { bombs, bombWarn, bombGap, bombSpread, bombRadius, bombDamage } = DEMOLITION_MASTER;
    this.status = "連環爆破";
    const from = rng() * Math.PI * 2;
    for (let k = 0; k < bombs; k++) {
      const a = from + (k / (bombs - 1)) * Math.PI * 2;
      const far = k === 0 ? 0 : bombSpread;
      hazards.strike(now, bombWarn + k * bombGap, bombDamage, {
        shape: "circle",
        x: hx + Math.cos(a) * far,
        z: hz + Math.sin(a) * far,
        radius: bombRadius,
        thrown: "rock",
        fromX: s.x[i],
        fromZ: s.z[i],
        color: POWDER,
      });
    }
    s.act(i, ANIM.cast, bombWarn);
    this.castUntil = now + bombWarn;
  }

  private charge(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now } = ctx;
    const { chargeWarn, chargeRadius, chargeDelay, chargeDamage } = DEMOLITION_MASTER;
    this.status = "埋藏炸藥";
    hazards.strike(now, chargeWarn, chargeDamage, {
      shape: "circle",
      x: s.x[i],
      z: s.z[i],
      radius: chargeRadius,
      color: POWDER,
    });
    s.act(i, ANIM.attack, chargeWarn);
    this.castUntil = now + chargeWarn + chargeDelay;
    this.outerAt = now + chargeDelay;
  }

  private outerRing({ swarm: s, hazards, now }: BossContext, i: number): void {
    this.outerAt = -1;
    hazards.strike(now, DEMOLITION_MASTER.chargeWarn, DEMOLITION_MASTER.chargeDamage, {
      shape: "ring",
      x: s.x[i],
      z: s.z[i],
      radius: DEMOLITION_MASTER.chargeOuter,
      inner: DEMOLITION_MASTER.chargeRadius,
      // A full ring: no gap.
      dirX: 1,
      dirZ: 0,
      halfAngle: 0,
      color: POWDER,
    });
  }
}

const STORM = "萬鈞雷霆";
const RISEN = "雷霆之怒";

/**
 * 雷霆守望者: keeps his distance; lightning falls where the hero stands, again and again, or runs along the
 * ground in forks, and he calls the garrison. His ultimate strikes everything around the hero but the
 * ground beside two rods.
 */
export class ThunderWardenBrain implements BossBrain {
  readonly enemy = "thunderWarden" as const;
  status = "";
  /** Past half HP: his moves follow each other sooner. */
  risen = false;
  private timer: number = THUNDER_WARDEN.every;
  private moves = 0;
  private calls = 0;
  private castUntil = 0;
  /** Bolts still to fall, and when the next is called. */
  private bolts = 0;
  private boltAt = 0;
  private stormTimer: number = ULTIMATE.first;
  private stormUntil = 0;
  /** Scratch: where his rods stand (x, z pairs). */
  private readonly rods: number[] = [];

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now } = ctx;
    if (!this.risen && s.hp[i] <= s.maxHp[i] * THUNDER_WARDEN.risenAt) this.rise(ctx, i);
    this.timer -= dt;
    this.stormTimer -= dt;
    if (now < this.stormUntil) this.status = STORM;
    else this.status = this.risen ? RISEN : "";
    if (this.bolts > 0 && now >= this.boltAt) this.bolt(ctx);
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    keepOff(ctx, i, THUNDER_WARDEN.keepDistance);
    if (this.stormTimer <= 0) {
      this.stormTimer = ULTIMATE.every;
      this.storm(ctx, i);
    } else if (this.timer <= 0) {
      this.timer = THUNDER_WARDEN.every * (this.risen ? THUNDER_WARDEN.risen : 1);
      this.cast(ctx, i);
      const move = this.moves++ % THUNDER_WARDEN.callEvery;
      if (move === 0) this.bolts = THUNDER_WARDEN.bolts;
      else if (move === 1) this.forks(ctx, i);
      else this.call(ctx, i);
    }
  }

  private cast({ swarm: s, now }: BossContext, i: number): void {
    s.act(i, ANIM.cast, THUNDER_WARDEN.castTime);
    this.castUntil = now + THUNDER_WARDEN.castTime;
  }

  private rise(ctx: BossContext, i: number): void {
    const { swarm: s, effects, hazards } = ctx;
    this.risen = true;
    this.cast(ctx, i);
    effects?.blast(s.x[i], s.z[i], 3, BOLT);
    hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  /** One bolt, where the hero stands now. */
  private bolt({ hazards, now, hx, hz }: BossContext): void {
    this.bolts--;
    this.boltAt = now + THUNDER_WARDEN.boltGap;
    hazards.strike(now, THUNDER_WARDEN.boltWarn, THUNDER_WARDEN.boltDamage, {
      shape: "circle",
      x: hx,
      z: hz,
      radius: THUNDER_WARDEN.boltRadius,
      color: BOLT,
    });
  }

  private forks(ctx: BossContext, i: number): void {
    const { forks, forkFan, forkWarn, forkDamage, forkLength, forkWidth } = THUNDER_WARDEN;
    fanOfLines(ctx, i, forks, forkFan, {
      warn: forkWarn,
      damage: forkDamage,
      length: forkLength,
      width: forkWidth,
      color: BOLT,
    });
  }

  private call(ctx: BossContext, i: number): void {
    if (this.calls++ % 2 === 0) summonRing(ctx, i, GRUNT, THUNDER_WARDEN.grunts, BOLT);
    else summonRing(ctx, i, MINER, THUNDER_WARDEN.miners, BOLT);
  }

  /** His ultimate: only beside the rods is it safe. */
  private storm(ctx: BossContext, i: number): void {
    this.cast(ctx, i);
    this.stormUntil = ctx.now + ULTIMATE.warn;
    ultimate(ctx, i, STORM, {
      shape: "storm",
      x: ctx.hx,
      z: ctx.hz,
      radius: THUNDER_WARDEN.stormRadius,
      safe: refuges(ctx, THUNDER_WARDEN.rods, THUNDER_WARDEN.rodDistance, this.rods),
      safeRadius: THUNDER_WARDEN.rodRadius,
      color: BOLT,
    });
  }
}

/** The brain of a scripted enemy of this land, or undefined for any other. */
export function createFrostBrain(enemy: EnemyId, uid: number): BossBrain | undefined {
  if (enemy === "demolitionMaster") return new DemolitionMasterBrain(uid);
  if (enemy === "thunderWarden") return new ThunderWardenBrain(uid);
  return undefined;
}
