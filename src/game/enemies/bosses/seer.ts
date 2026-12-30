import { ENEMY_INDEX } from "../../../content/enemies";
import { ORC_SEER } from "../../../content/lands/frost/bosses";
import { AVALANCHE } from "../../../content/lands/frost/works";
import { ANIM, MODE } from "../../EnemySwarm";
import { summonRing, type BossBrain, type BossContext } from "../bosses";
import { makerOf, type Maker } from "./frostWorks";
import { keepOff, pursue } from "./kit";

const ICE = 0xbfe4ff;
const GRUNT = ENEMY_INDEX.frostGrunt;
const TURN = Math.PI * 2;
/** His moves by turns. */
const MOVES = ["mountain", "bones", "mountain", "call"] as const;
/** He stands open to blows for a little longer than he is dazed (s). */
const OPEN = 1;

/**
 * 獸人先知 (an aide): he calls the mountain. A lane across the whole field is shown for a long moment, then an
 * avalanche sweeps through it and carries everybody off, his own people too (frostSnow.ts). Struck hard while
 * he calls, he loses the thread. Between two of them grow totems of bone that slow whoever is near.
 */
export class OrcSeerBrain implements BossBrain {
  readonly enemy = "orcSeer" as const;
  status = "";
  readonly maker: Maker;
  /** Until when he calls the mountain, and until when he is dazed. */
  callsUntil = 0;
  dazedUntil = 0;
  private timer: number = ORC_SEER.first;
  private moves = 0;
  private side = 1;
  private castUntil = 0;
  private hpBefore = 0;
  private idle = false;

  constructor(readonly uid: number) {
    this.maker = makerOf(uid, "steel");
  }

  update(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, dt, now, hx, hz } = ctx;
    hazards.frost.attend(ctx, i, this.maker);
    if (ctx.watching) {
      // (Others fight now: no snow comes down on them.)
      if (!this.idle) this.stop(ctx);
      this.idle = true;
      pursue(ctx, i);
      return;
    }
    this.idle = false;
    const calls = now < this.callsUntil;
    if (calls && this.hpBefore - s.hp[i] >= s.maxHp[i] * AVALANCHE.breaks) this.lose(ctx, i);
    if (calls || now < this.dazedUntil || now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    this.status = "";
    keepOff(ctx, i, ORC_SEER.keepDistance);
    this.timer -= dt;
    if (this.timer > 0 || Math.hypot(hx - s.x[i], hz - s.z[i]) > ORC_SEER.reach) return;
    // One avalanche at a time: another of them has called it.
    if (hazards.frost.snow.slides.length > 0) return;
    this.timer = ORC_SEER.every;
    this[MOVES[this.moves++ % MOVES.length]](ctx, i);
  }

  fell({ hazards }: BossContext): void {
    hazards.withdraw(this.uid);
  }

  private stop({ hazards }: BossContext): void {
    hazards.withdraw(this.uid);
    hazards.frost.snow.halt(this.uid);
    this.callsUntil = this.dazedUntil = this.castUntil = 0;
    this.status = "";
  }

  /** What he has called does not come: he stands there dazed, and open to every blow. */
  private lose({ swarm: s, hazards, now }: BossContext, i: number): void {
    hazards.frost.snow.breakOff(this.uid);
    this.callsUntil = 0;
    this.dazedUntil = now + AVALANCHE.stunned;
    this.timer = Math.max(this.timer, AVALANCHE.stunned + ORC_SEER.first);
    this.status = "失神";
    s.expose(i, this.dazedUntil + OPEN);
    s.walk(i);
    hazards.cues?.emit("frostBreak", s.x[i], s.z[i]);
  }

  // ---- What he does (named as in MOVES) ----

  /** The lane runs through the hero, square to his own way to them: from the one side and the other by turns. */
  private mountain(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    const [dx, dz] = [hx - s.x[i], hz - s.z[i]];
    const d = Math.hypot(dx, dz) || 1;
    hazards.frost.snow.call(this.maker, now, hx, hz, (-dz / d) * this.side, (dx / d) * this.side);
    this.side = -this.side;
    this.status = "召喚雪崩";
    this.hpBefore = s.hp[i];
    this.callsUntil = now + AVALANCHE.warn;
    s.mode[i] = MODE.hold;
    s.act(i, ANIM.cast, AVALANCHE.warn);
    hazards.cues?.emit("frostCall", s.x[i], s.z[i]);
  }

  /** Three totems round the hero, as long as none of the last ones stands. */
  private bones(ctx: BossContext, i: number): void {
    const { snow } = ctx.hazards.frost;
    if (snow.totems.length > 0) {
      this.call(ctx, i);
      return;
    }
    this.status = "立骨圖騰";
    snow.raise(this.maker, ctx.hx, ctx.hz, ctx.rng() * TURN);
    this.cast(ctx, i);
  }

  private call(ctx: BossContext, i: number): void {
    this.status = "號令獸人";
    if (ctx.swarm.summonRoom > 0) summonRing(ctx, i, GRUNT, ORC_SEER.grunts, ICE);
    this.cast(ctx, i);
  }

  private cast({ swarm: s, now }: BossContext, i: number): void {
    s.act(i, ANIM.cast, ORC_SEER.castTime);
    s.mode[i] = MODE.hold;
    this.castUntil = now + ORC_SEER.castTime;
  }
}
