import { ENEMY_INDEX } from "../../../content/enemies";
import { THUNDER_WARDEN } from "../../../content/lands/frost/bosses";
import { HAMMER } from "../../../content/lands/frost/works";
import { ANIM, MODE } from "../../EnemySwarm";
import { summonRing, ultimate, ULTIMATE, type BossBrain, type BossContext } from "../bosses";
import type { Rod } from "./frostStorm";
import { makerOf, type Maker } from "./frostWorks";
import { fanOfLines, keepOff, pursue } from "./kit";

const BOLT = 0x9ad8ff;
const GRUNT = ENEMY_INDEX.frostGrunt;
const MINER = ENEMY_INDEX.dwarfMiner;
const LAST = "九天雷落";
const TURN = Math.PI * 2;

/** His moves by turns, phase by phase: the lines between the rods are every other one, so nothing falls on them. */
const MOVES = [
  ["charge", "rain", "charge", "call"],
  ["charge", "forks", "charge", "rain", "charge", "call"],
  ["hammer", "charge", "rain", "charge", "hammer", "charge", "call", "charge"],
] as const;
/** What he says as the second and the third begin. */
const SAYS = ["烏雲聽令！", "接我一錘！"] as const;
/** He does not throw his hammer when his ultimate is due so soon (s), and does nothing at all in the last of it. */
const CLEAR_SKY = 4.5;
const BREATH = 1.2;

/**
 * 雷霆守望者: he plants iron rods, and lightning runs along the lines between neighbours; whoever stands beside
 * one for a second topples it, and its lines are gone (frostStorm.ts). Past two thirds of his HP storm clouds
 * wander after the hero, past one third he hurls his hammer, which comes back through where they then stand.
 * His ultimate strikes everything but the ground round one rod: the last that stands, or a new one.
 */
export class ThunderWardenBrain implements BossBrain {
  readonly enemy = "thunderWarden" as const;
  status = "";
  phase: 0 | 1 | 2 = 0;
  readonly maker: Maker;
  /** The rod that shelters from his ultimate, for as long as it does. */
  shelter: Rod | null = null;
  /** Seconds until the storm opens over him at the latest; 0: it is open. */
  private opens: number = THUNDER_WARDEN.latest;
  private timer: number = THUNDER_WARDEN.first;
  private rodIn = 0;
  private moves = 0;
  private calls = 0;
  private castUntil = 0;
  /** Bolts still to fall, and when the next is called. */
  private bolts = 0;
  private boltAt = 0;
  /** When the hammer leaves his hand (−1: he is not swinging it), and which way. */
  private hurlAt = -1;
  private hurlX = 1;
  private hurlZ = 0;
  private stormIn: number = ULTIMATE.first;
  private stormUntil = 0;
  private idle = false;

  constructor(readonly uid: number) {
    this.maker = makerOf(uid, "holy");
  }

  update(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, dt, now } = ctx;
    const { storm } = hazards.frost;
    hazards.frost.attend(ctx, i, this.maker);
    if (ctx.watching) {
      // (Others fight now: his storm is no part of it.)
      if (!this.idle) this.stop(ctx);
      this.idle = true;
      pursue(ctx, i);
      return;
    }
    this.idle = false;
    this.stormIn -= dt;
    if (this.opens > 0) {
      this.come(ctx, i);
      return;
    }
    if (this.phase !== 2 && s.hp[i] <= s.maxHp[i] * THUNDER_WARDEN.phases[this.phase]) this.rise(ctx, i);
    if (this.shelter && now >= this.stormUntil) {
      this.shelter.kept = false;
      this.shelter = null;
    }
    this.plant(ctx, i);
    this.timer -= dt;
    if (this.bolts > 0 && now >= this.boltAt) this.bolt(ctx);
    if (this.hurlAt >= 0 && now >= this.hurlAt) this.hurl(ctx, i);
    // He waits for his hammer, and catches it before he does anything else.
    if (storm.hammer) this.timer = Math.max(this.timer, BREATH / 2);
    if (now < this.castUntil || storm.hammer) {
      s.mode[i] = MODE.hold;
      return;
    }
    this.status = "";
    keepOff(ctx, i, THUNDER_WARDEN.keepDistance);
    if (this.stormIn <= 0) this.unleash(ctx, i);
    else if (this.timer <= 0 && this.stormIn > BREATH) {
      const turns = MOVES[this.phase];
      this.timer = THUNDER_WARDEN.every[this.phase];
      this[turns[this.moves++ % turns.length]](ctx, i);
    }
  }

  fell({ hazards }: BossContext): void {
    // (His rods fall as well, by themselves: frostStorm.ts.)
    hazards.withdraw(this.uid);
  }

  private stop({ hazards }: BossContext): void {
    hazards.withdraw(this.uid);
    this.shelter = null;
    this.bolts = 0;
    this.hurlAt = -1;
    this.castUntil = 0;
    this.status = "";
  }

  /** He walks up through the snow; then the storm opens over him, and the first rods come down round the hero. */
  private come(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, rng, dt, now, hx, hz } = ctx;
    this.opens -= dt;
    keepOff(ctx, i, THUNDER_WARDEN.keepDistance);
    if (this.opens > 0 && Math.hypot(hx - s.x[i], hz - s.z[i]) > THUNDER_WARDEN.opens) return;
    this.opens = 0;
    const { storm } = hazards.frost;
    storm.open(this.maker, hx, hz, rng() * TURN);
    for (let k = 0; k < THUNDER_WARDEN.opening; k++) storm.plant(this.maker, now, hx, hz);
    this.rodIn = THUNDER_WARDEN.rodEvery;
    this.cast(ctx, i, THUNDER_WARDEN.castTime);
  }

  private cast({ swarm: s, now }: BossContext, i: number, seconds: number): void {
    s.act(i, ANIM.cast, seconds);
    s.mode[i] = MODE.hold;
    this.castUntil = now + seconds;
  }

  /** The next phase: what is new in it comes first. */
  private rise(ctx: BossContext, i: number): void {
    const { swarm: s, effects, hazards } = ctx;
    if (this.phase !== 2) ctx.announce?.(SAYS[this.phase]);
    this.phase = this.phase === 0 ? 1 : 2;
    this.moves = 0;
    this.timer = Math.min(this.timer, BREATH);
    this.gather(ctx, i);
    effects?.blast(s.x[i], s.z[i], 3, BOLT);
    hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  /** One rod after another, as many at a time as the phase allows; none while his ultimate is coming down. */
  private plant(ctx: BossContext, i: number): void {
    const { hazards, dt, now, hx, hz } = ctx;
    const { storm } = hazards.frost;
    this.rodIn -= dt;
    if (this.rodIn > 0 || this.shelter) return;
    this.rodIn = THUNDER_WARDEN.rodEvery;
    if (storm.standing(this.maker) < THUNDER_WARDEN.rods[this.phase]) storm.plant(this.maker, now, hx, hz);
    // (The field may have been cleared of his clouds meanwhile.)
    this.gather(ctx, i);
  }

  private gather({ swarm: s, hazards }: BossContext, i: number): void {
    hazards.frost.storm.gather(this.maker, THUNDER_WARDEN.clouds[this.phase], s.x[i], s.z[i]);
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

  private hurl({ swarm: s, hazards }: BossContext, i: number): void {
    this.hurlAt = -1;
    hazards.frost.storm.hurl(this.maker, s.x[i], s.z[i], this.hurlX, this.hurlZ);
  }

  // ---- What he does (named as in MOVES) ----

  /** The lines between the rods grow bright. With no two of them side by side it rains bolts instead. */
  private charge(ctx: BossContext, i: number): void {
    if (ctx.hazards.frost.storm.charge(this.maker, ctx.now) === 0) {
      this.rain(ctx, i);
      return;
    }
    this.status = "引雷";
    this.cast(ctx, i, THUNDER_WARDEN.castTime);
  }

  private rain(ctx: BossContext, i: number): void {
    this.status = "落雷";
    this.bolts = THUNDER_WARDEN.bolts;
    this.boltAt = ctx.now;
    this.cast(ctx, i, THUNDER_WARDEN.castTime);
  }

  private forks(ctx: BossContext, i: number): void {
    const { forks, forkFan, forkWarn, forkDamage, forkLength, forkWidth } = THUNDER_WARDEN;
    this.status = "裂地雷";
    fanOfLines(ctx, i, forks, forkFan, {
      warn: forkWarn,
      damage: forkDamage,
      length: forkLength,
      width: forkWidth,
      color: BOLT,
    });
    this.cast(ctx, i, forkWarn);
  }

  /** Orcs and dwarves by turns; where there is nobody to call, the ground splits instead. */
  private call(ctx: BossContext, i: number): void {
    if (ctx.swarm.summonRoom <= 0) {
      this.forks(ctx, i);
      return;
    }
    this.status = "號令兩軍";
    const orcs = this.calls++ % 2 === 0;
    summonRing(ctx, i, orcs ? GRUNT : MINER, orcs ? THUNDER_WARDEN.grunts : THUNDER_WARDEN.miners, BOLT);
    this.cast(ctx, i, THUNDER_WARDEN.castTime);
  }

  /** He swings it, and the way it will fly is shown. */
  private hammer(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    if (this.stormIn < CLEAR_SKY) {
      this.rain(ctx, i);
      return;
    }
    const [x, z] = [s.x[i], s.z[i]];
    const d = Math.hypot(hx - x, hz - z) || 1;
    this.hurlX = (hx - x) / d;
    this.hurlZ = (hz - z) / d;
    this.hurlAt = now + HAMMER.warn;
    hazards.frost.warning(this.maker, now, HAMMER.warn + HAMMER.reach / HAMMER.speed, {
      shape: "line",
      x,
      z,
      dirX: this.hurlX,
      dirZ: this.hurlZ,
      length: HAMMER.reach,
      width: HAMMER.width,
      color: BOLT,
    });
    this.status = "擲錘";
    s.act(i, ANIM.attack, HAMMER.warn);
    this.castUntil = this.hurlAt;
    s.mode[i] = MODE.hold;
  }

  /** His ultimate: everything is struck but the ground round the last rod that stands, or round a new one. */
  private unleash(ctx: BossContext, i: number): void {
    const { hazards, now, hx, hz } = ctx;
    const { storm } = hazards.frost;
    this.stormIn = ULTIMATE.every;
    this.stormUntil = now + ULTIMATE.warn;
    this.rodIn = ULTIMATE.warn + BREATH / 2;
    this.timer = Math.max(this.timer, ULTIMATE.warn + BREATH);
    this.bolts = 0;
    this.shelter = storm.shelter(this.maker, now, hx, hz, THUNDER_WARDEN.near, THUNDER_WARDEN.far);
    storm.hushed = ULTIMATE.warn + BREATH;
    this.status = LAST;
    this.cast(ctx, i, ULTIMATE.warn);
    ultimate(ctx, i, LAST, {
      shape: "storm",
      x: hx,
      z: hz,
      radius: THUNDER_WARDEN.stormRadius,
      safe: this.shelter ? [this.shelter.x, this.shelter.z] : [hx, hz],
      safeRadius: THUNDER_WARDEN.shelter,
      color: BOLT,
    });
  }
}
