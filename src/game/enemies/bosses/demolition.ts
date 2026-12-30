import { DEMOLITION_MASTER } from "../../../content/lands/frost/bosses";
import { FIGURE_ORDER, FUSE, RIDE } from "../../../content/lands/frost/works";
import { angleFrom } from "../../angles";
import { ANIM, MODE } from "../../EnemySwarm";
import type { BossBrain, BossContext } from "../bosses";
import { makerOf, type Maker } from "./frostWorks";
import { pursue } from "./kit";

const POWDER = 0xff9a4a;
/** His moves by turns, and those once he has lost half his HP. */
const CALM = ["figure", "bombs", "charge"] as const;
const ANGRY = ["ride", "figure", "bombs", "charge"] as const;
/** He was thrown off, or has jumped off: so long he only walks (s). */
const BREATH = 0.8;

/**
 * 爆破大師: he sets out barrels in a figure round the hero and lights a fuse that burns through all of them.
 * A foot on it before the spark puts it out, and what is left can be kicked at him (frostPowder.ts). Between
 * two figures he throws bombs (walk on), or sets off the charge buried under himself and a ring round it
 * (out, and in again). Past half his HP he rides a rolling barrel in curves as well, and drops mines.
 */
export class DemolitionMasterBrain implements BossBrain {
  readonly enemy = "demolitionMaster" as const;
  status = "";
  /** Past half his HP. */
  angry = false;
  readonly maker: Maker;
  /** Seconds he still rides, and is still dazed by his own powder. */
  rides = 0;
  dazed = 0;
  private timer: number = DEMOLITION_MASTER.first;
  private moves = 0;
  private figures = 0;
  private castUntil = 0;
  /** When the charge's outer ring is called (−1: not). */
  private outerAt = -1;
  private mineIn = 0;
  private idle = false;
  /** Where he was a step ago, on his barrel. */
  private lastX = 0;
  private lastZ = 0;

  constructor(readonly uid: number) {
    this.maker = makerOf(uid, "fire");
  }

  update(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, dt, now, hx, hz } = ctx;
    hazards.frost.attend(ctx, i, this.maker);
    if (this.maker.jolt > 0) this.reel(ctx, i);
    if (this.dazed > 0) {
      this.dazed -= dt;
      s.mode[i] = MODE.hold;
      return;
    }
    if (ctx.watching) {
      // (Others fight now: nothing of his may go off among them.)
      if (!this.idle) this.stop(ctx);
      this.idle = true;
      pursue(ctx, i);
      return;
    }
    this.idle = false;
    if (!this.angry && s.hp[i] <= s.maxHp[i] * DEMOLITION_MASTER.angryAt) this.rage(ctx, i);
    if (this.rides > 0) {
      this.roll(ctx, i);
      return;
    }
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
    this.timer = DEMOLITION_MASTER.every * (this.angry ? DEMOLITION_MASTER.haste : 1);
    const turns = this.angry ? ANGRY : CALM;
    this[turns[this.moves++ % turns.length]](ctx, i);
  }

  fell({ hazards }: BossContext): void {
    hazards.withdraw(this.uid);
  }

  private stop({ hazards }: BossContext): void {
    hazards.withdraw(this.uid);
    this.rides = 0;
    this.outerAt = -1;
    this.castUntil = 0;
    this.status = "";
  }

  private rage({ swarm: s, hazards, effects }: BossContext, i: number): void {
    this.angry = true;
    // The first thing he does now is what he has not done before.
    this.moves = 0;
    this.timer = Math.min(this.timer, 0.5);
    effects?.blast(s.x[i], s.z[i], 3, POWDER);
    hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  /** His own barrel has gone up under his nose. */
  private reel(ctx: BossContext, i: number): void {
    const { swarm: s, hazards } = ctx;
    this.dazed = Math.max(this.dazed, this.maker.jolt);
    this.maker.jolt = 0;
    this.rides = 0;
    this.castUntil = 0;
    this.outerAt = -1;
    this.timer = Math.max(this.timer, BREATH);
    hazards.frost.powder.dismount(this.maker);
    this.status = "炸昏了";
    s.mode[i] = MODE.hold;
    s.walk(i);
  }

  // ---- What he does (named as in CALM and ANGRY) ----

  /** Barrels round the hero, another figure of them each time, and a fuse from his feet through them all. */
  private figure(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    const { powder } = hazards.frost;
    // One fuse at a time is enough to watch.
    if (powder.fuse) {
      this.bombs(ctx, i);
      return;
    }
    this.status = "點燃引信";
    const figure = FIGURE_ORDER[this.figures++ % FIGURE_ORDER.length];
    powder.lay(this.maker, figure, s.x[i], s.z[i], hx, hz, this.angry ? FUSE.angry : FUSE.speed);
    s.act(i, ANIM.cast, DEMOLITION_MASTER.lights);
    this.castUntil = now + DEMOLITION_MASTER.lights;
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

  /** Up onto a barrel: for a moment he finds his balance, and it shows which way he will go. */
  private ride(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, hx, hz } = ctx;
    const way = Math.atan2(hz - s.z[i], hx - s.x[i]);
    this.status = "滾桶狂歡";
    this.rides = RIDE.mounts + RIDE.seconds;
    this.mineIn = RIDE.mines;
    this.lastX = Infinity;
    hazards.frost.powder.mount(this.maker, way);
    s.mode[i] = MODE.hold;
    s.walk(i);
    hazards.cues?.emit("frostRide", s.x[i], s.z[i], 0, way);
  }

  /** He steers at the hero as well as one can steer a barrel, and drops a mine behind him now and then. */
  private roll(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, dt, now, hx, hz } = ctx;
    const { powder } = hazards.frost;
    const { ride } = powder;
    // (The field was cleared meanwhile, and the barrel with it.)
    if (ride?.by !== this.maker) {
      this.off(0);
      return;
    }
    this.rides -= dt;
    const [x, z] = [s.x[i], s.z[i]];
    const rolls = this.rides <= RIDE.seconds;
    // Up against something (the ring of a duel, a tree) he gets it round at once.
    const stuck = ride.rolled > 1 && Math.hypot(x - this.lastX, z - this.lastZ) < RIDE.speed * dt * 0.5;
    this.lastX = x;
    this.lastZ = z;
    let to = Math.atan2(hz - z, hx - x);
    let turns: number = stuck ? RIDE.edgeTurns : RIDE.turns;
    // (Over the hero he cannot steer: on he goes.)
    if (Math.hypot(hx - x, hz - z) <= RIDE.reach) turns = 0;
    const { bounds } = hazards;
    if (bounds && Math.hypot(x - bounds.x, z - bounds.z) > bounds.radius - RIDE.edge) {
      // Away from the edge of an arena at once.
      to = Math.atan2(bounds.z - z, bounds.x - x);
      turns = RIDE.edgeTurns;
    }
    const most = turns * dt;
    ride.way += Math.max(-most, Math.min(most, angleFrom(ride.way, to)));
    const [dirX, dirZ] = [Math.cos(ride.way), Math.sin(ride.way)];
    s.mode[i] = MODE.dash;
    s.goalX[i] = dirX;
    s.goalZ[i] = dirZ;
    s.goalSpeed[i] = rolls ? RIDE.speed : 0;
    if (!rolls) return;
    ride.rolled += RIDE.speed * dt;
    this.mineIn -= dt;
    if (this.mineIn <= 0) {
      this.mineIn = RIDE.mines;
      powder.drop(this.maker, x - dirX * RIDE.behind, z - dirZ * RIDE.behind);
    }
    if (this.rides > 0) return;
    // He jumps off; the barrel stops before him and goes up, and he has to get his breath back.
    powder.light(this.maker, x + dirX * RIDE.behind, z + dirZ * RIDE.behind, now);
    this.off(RIDE.lands);
    this.status = "跳桶";
    s.expose(i, now + RIDE.lands);
    s.walk(i);
    powder.dismount(this.maker);
  }

  private off(dazed: number): void {
    this.rides = 0;
    this.dazed = dazed;
    this.status = "";
    this.timer = Math.max(this.timer, BREATH);
  }
}
