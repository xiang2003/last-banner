import { OMEN, OMEN_IDS, type OmenId } from "../../content/omens";
import type { Stage } from "../../content/stages";
import { ENEMIES } from "../../content/enemies";
import { defaultRng, deriveSeed, seededRng } from "../../util/rng";
import type { CueName } from "../cues";
import type { MoveVector } from "../Input";
import type { Omen, OmenContext, OmenHost } from "./Omen";
import { OmenSchedule } from "./OmenSchedule";
import { createOmen } from "./rules";

/** idle: none near; coming: announced; ruling: its rules hold. */
export type OmenPhase = "idle" | "coming" | "ruling";

/** What an omen that is due may be late (s) and still come: a run set ahead by hand skips it. */
const LATE = 2;

/**
 * 天降異象: when an omen comes, announcing it, and handing each step to its rules. The session asks it
 * a few questions a step: what becomes of the player's `move`, how fast time runs for the enemies,
 * whether the weapons strike. What the omens are is in content/omens.ts, what each does in ./rules.
 *
 * While the hero is in 通天塔 it is `away`: nothing of it holds or shows, and it goes on afterwards
 * with the time it had left.
 */
export class Omens {
  phase: OmenPhase = "idle";
  /** The omen announced or ruling. */
  id: OmenId | null = null;
  /** Seconds until it begins (coming), or until it ends (ruling). */
  left = 0;
  /** The rules at work, for the views. */
  rule: Omen | null = null;
  /** The hero is in 通天塔. */
  away = false;
  /** The omens this run has seen, in order. */
  readonly seen: OmenId[] = [];
  /** Those a run draws from (the balance sim tries them one by one); a new run applies it. */
  ids: readonly OmenId[] = OMEN_IDS;

  private seed = 0;
  /** None comes by itself in this run: the first one of a new save, while the lessons show, or 遠征. */
  private calm = true;
  /** The one announced was called (遠征), and has no place in the schedule. */
  private called = false;
  private schedule = new OmenSchedule(0);
  /** When the battlefield's own bosses arrive. */
  private bosses: number[] = [];
  /** Endless mode's rotating bosses: the next one, and the one before it. */
  private nextBoss = Infinity;
  private lastBoss = -Infinity;
  private readonly c: OmenContext;
  private readonly guard = (i: number, amount: number) => this.rule!.guard!(this.c, i, amount);
  private readonly heading: NonNullable<OmenHost["swarm"]["heading"]> = (i, way) =>
    this.rule!.heading!(i, way);

  constructor(host: OmenHost) {
    this.c = {
      ...host,
      rng: defaultRng,
      dt: 0,
      now: 0,
      t: 0,
      hx: 0,
      hz: 0,
      baseHp: 0,
      minutes: 0,
      moving: false,
    };
  }

  /** A new run: nothing left of the last one, and other omens to come. */
  reset(seed: number, stage: Stage, endless: boolean, calm: boolean, times?: readonly number[]): void {
    this.stop();
    this.seed = seed;
    this.calm = calm;
    this.away = false;
    this.seen.length = 0;
    this.schedule = new OmenSchedule(deriveSeed(seed, "schedule"), endless, this.ids, times);
    this.bosses = stage.events.filter((e) => "boss" in ENEMIES[e.enemy]).map((e) => e.at);
    this.nextBoss = Infinity;
    this.lastBoss = -Infinity;
  }

  /** An omen is announced or rules, and the hero is there to see it. */
  get showing(): boolean {
    return this.phase !== "idle" && !this.away;
  }

  /** The omen ruling here and now, if any. */
  get ruling(): OmenId | null {
    return this.phase === "ruling" && !this.away ? this.id : null;
  }

  /** Seconds the omen has ruled. */
  get ruled(): number {
    return this.c.t;
  }

  /** The hero's weapons do not strike. */
  get silent(): boolean {
    return this.force?.silent ?? false;
  }

  /** How fast time runs for the enemies. */
  get pace(): number {
    return this.force?.pace ?? 1;
  }

  /** The rules that hold now. */
  private get force(): Omen | null {
    return this.away ? null : this.rule;
  }

  /** Begin a step of `dt`: is the hero in 通天塔, and what becomes of the player's `move`? */
  steer(move: MoveVector, dt: number, inTower: boolean): MoveVector {
    if (inTower !== this.away) {
      if (inTower) this.lift();
      this.away = inTower;
      if (!inTower) this.hold();
    }
    this.c.moving = move.x !== 0 || move.z !== 0;
    return this.force?.steer?.(move, dt) ?? move;
  }

  /**
   * A step of the field, `elapsed` seconds into the run, before the enemies move. `nextBoss` is when
   * endless mode's next boss comes; `baseHp` a common enemy's HP now.
   */
  update(dt: number, now: number, elapsed: number, baseHp: number, nextBoss = Infinity): void {
    if (nextBoss !== this.nextBoss) {
      this.lastBoss = this.nextBoss;
      this.nextBoss = nextBoss;
    }
    const c = this.c;
    c.dt = dt;
    c.now = now;
    c.hx = c.hero.position.x;
    c.hz = c.hero.position.z;
    c.baseHp = baseHp;
    c.minutes = elapsed / 60;
    if (this.phase === "ruling") {
      this.left -= dt;
      if (this.left <= 0 || this.rule!.over || this.bossNear(elapsed)) {
        c.cues?.emit("omenEnd", c.hx, c.hz);
        this.stop();
        return;
      }
      c.t += dt;
      this.rule!.update(c);
      return;
    }
    if (this.called) {
      this.left -= dt;
      if (this.left > 0) return;
      this.called = false;
      this.begin();
      return;
    }
    if (this.calm) return;
    const { schedule } = this;
    // Set ahead past it (tests, the bench): that one is gone.
    while (elapsed > schedule.at + LATE) {
      schedule.advance();
      this.phase = "idle";
    }
    if (this.phase === "idle") {
      schedule.avoid(this.nextBoss);
      if (elapsed >= schedule.at - OMEN.lead) this.announce(schedule.id);
    }
    if (this.phase === "coming") {
      this.left = Math.max(0, schedule.at - elapsed);
      if (this.left === 0) {
        schedule.advance();
        this.begin();
      }
    }
  }

  /** Enemy `i` has fallen at (x, z). */
  died(x: number, z: number, kind: number, i: number): void {
    this.force?.died?.(this.c, x, z, kind, i);
  }

  /** The hero's weapons have made a moment to see and hear. */
  heard(name: CueName, x = 0, z = 0, size = 0, value = 0): void {
    this.force?.heard?.(this.c, name, x, z, size, value);
  }

  /** Whether one holds, or will be announced before the run's second `until`. */
  before(until: number): boolean {
    return this.phase !== "idle" || (!this.calm && this.schedule.at - OMEN.lead < until);
  }

  /** Omen `id` has been waiting here (遠征): it is announced now, and comes like any other. */
  call(id: OmenId): void {
    this.stop();
    this.announce(id);
    this.called = true;
  }

  /** Bring omen `id` down now, whatever the schedule says (tests, the gallery, the console). */
  summon(id: OmenId): void {
    this.stop();
    this.announce(id);
    this.begin();
  }

  /** All is as it was, at once. */
  stop(): void {
    if (this.rule) {
      this.rule.end?.(this.c);
      if (!this.away) this.lift();
      this.rule = null;
    }
    this.phase = "idle";
    this.called = false;
    this.id = null;
    this.left = 0;
    this.c.t = 0;
  }

  private announce(id: OmenId): void {
    this.phase = "coming";
    this.id = id;
    this.left = OMEN.lead;
    this.c.cues?.emit("omenComing", this.c.hx, this.c.hz, 0, OMEN_IDS.indexOf(id));
  }

  private begin(): void {
    const { c } = this;
    const id = this.id!;
    this.phase = "ruling";
    this.left = OMEN.seconds;
    c.t = 0;
    c.rng = seededRng(deriveSeed(this.seed, `omen ${this.seen.length} ${id}`));
    this.seen.push(id);
    this.rule = createOmen(id);
    this.hold();
    this.rule.start?.(c);
    c.cues?.emit("omenBegin", c.hx, c.hz, 0, OMEN_IDS.indexOf(id));
  }

  /** Let the rules reach the enemies and whatever else they change. */
  private hold(): void {
    const { rule, c } = this;
    if (!rule) return;
    if (rule.guard) c.swarm.guard = this.guard;
    if (rule.heading) c.swarm.heading = this.heading;
    rule.hold?.(c);
  }

  private lift(): void {
    const { rule, c } = this;
    if (!rule) return;
    if (c.swarm.guard === this.guard) c.swarm.guard = undefined;
    c.swarm.heading = undefined;
    rule.lift?.(c);
  }

  /** No omen while a boss arrives. */
  private bossNear(elapsed: number): boolean {
    const near = (boss: number) => Math.abs(elapsed - boss) < OMEN.clear;
    return this.bosses.some(near) || near(this.nextBoss) || near(this.lastBoss);
  }
}
