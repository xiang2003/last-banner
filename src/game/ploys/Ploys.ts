import { PLOY, PLOYS, PLOY_IDS, type BagId, type PloyId } from "../../content/ploys";
import type { Stage } from "../../content/stages";
import { defaultRng, deriveSeed, seededRng } from "../../util/rng";
import { Schedule } from "../Schedule";
import { Bags } from "./Bags";
import { Chain } from "./chain";
import { Cicada } from "./cicada";
import { Feint } from "./feint";
import { Fort } from "./fort";
import { Gate } from "./gate";
import { Knife } from "./knife";
import { Lure } from "./lure";
import { Passage } from "./passage";
import { Shore } from "./shore";
import { Snake } from "./snake";
import { castOf, type Outcome, type Ploy, type PloyContext, type PloyHost } from "./Ploy";

/** idle: the strategist thinks; coming: his scroll is out; playing: it is on. */
export type PloyPhase = "idle" | "coming" | "playing";

const RULES: Readonly<Record<PloyId, new () => Ploy>> = {
  feint: Feint,
  knife: Knife,
  cicada: Cicada,
  gate: Gate,
  fort: Fort,
  chain: Chain,
  lure: Lure,
  snake: Snake,
  passage: Passage,
  shore: Shore,
};

/**
 * 三十六計: the enemy's strategist. When he plays a stratagem, announcing it, and what comes of it: seen
 * through, the hero has a bag more; fallen for, it hurt. What the stratagems are is in content/ploys.ts, what
 * each does beside this file. In 通天塔 and in the rifts he has no say.
 */
export class Ploys {
  phase: PloyPhase = "idle";
  /** The stratagem announced or played. */
  id: PloyId | null = null;
  /** Seconds until it begins (coming), or until its time is up (playing). */
  left = 0;
  /** The rules at work, for the views. */
  rule: Ploy | null = null;
  /** What became of the last one, and when (shared clock). */
  last: { id: PloyId; outcome: Outcome; text: string; at: number } | null = null;
  /** All of this run, in order. */
  readonly record: { id: PloyId; outcome: Outcome }[] = [];
  readonly bags = new Bags();
  /** Those a run draws from (the balance sim tries them one by one; none: he stays at home). */
  ids: readonly PloyId[] = PLOY_IDS;

  private seed = 0;
  private schedule: Schedule<PloyId> | null = null;
  private readonly c: PloyContext;
  private readonly guard = (i: number, amount: number) => this.rule!.guard!(this.c, i, amount);

  constructor(host: PloyHost) {
    this.c = {
      ...host,
      rng: defaultRng,
      troupe: new Set(),
      cast: { foot: "gravedigger", rider: "gravedigger", heavy: "gravedigger", elite: "gravedigger" },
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

  /** A new run. `calm`: he does not come (the first run of a new save). */
  reset(seed: number, stage: Stage, endless: boolean, calm: boolean): void {
    this.stop();
    this.seed = seed;
    this.last = null;
    this.record.length = 0;
    this.bags.reset(deriveSeed(seed, "bags"));
    this.castFrom(stage);
    const none = calm || this.ids.length === 0;
    this.schedule = none ? null : new Schedule(deriveSeed(seed, "schedule"), this.ids, PLOY, endless);
  }

  /** From here on it is `stage`'s own people who play the parts (遠征 goes from field to field). */
  castFrom(stage: Stage): void {
    this.c.cast = castOf(stage);
  }

  /** A step of the field, `elapsed` seconds into the run, before the enemies move. */
  update(dt: number, now: number, elapsed: number, baseHp: number): void {
    const { c, schedule } = this;
    c.dt = dt;
    c.now = now;
    c.hx = c.hero.position.x;
    c.hz = c.hero.position.z;
    c.baseHp = baseHp;
    c.minutes = elapsed / 60;
    if (this.phase === "idle" && schedule) {
      // He does not wait for ever for a quiet moment.
      while (elapsed > schedule.at + PLOY.patience) schedule.advance();
      if (elapsed >= schedule.at && !c.busy(PLOY.lead + PLOYS[schedule.id].seconds + PLOY.toldFor)) {
        this.announce(schedule.id);
        schedule.advance();
      }
    } else if (this.phase === "coming") {
      this.left -= dt;
      if (this.left <= 0) this.begin();
    } else if (this.phase === "playing") this.play(dt);
    if (c.free()) this.bags.update(c);
  }

  /** Enemy `i` has fallen. */
  died(i: number): void {
    this.rule?.died?.(this.c, i);
  }

  /** The shared clock at the last step. */
  get now(): number {
    return this.c.now;
  }

  /** Whether enemy `i` has a part in what is played. */
  readonly acts = (i: number): boolean => this.c.troupe.has(this.c.swarm.uid[i]);

  /** How many shadows enemy `i` casts: none if it has no body, and the more the darker. */
  readonly shadows = (i: number): number => this.rule?.shadows?.(i) ?? 1;

  /** Whether enemy `i` is of straw: nothing is won by it. */
  straw(i: number): boolean {
    return this.rule?.straw?.(this.c, i) ?? false;
  }

  /** Play stratagem `id` now, whatever the schedule says (tests, the gallery, the console). */
  summon(id: PloyId): void {
    this.stop();
    this.announce(id);
  }

  /** Bag `id`, whether won or not, opens now (tests, the gallery, the console). */
  open(id: BagId): void {
    this.bags.open(this.c, id);
  }

  /** It is over at once, and nothing comes of it. */
  stop(): void {
    this.finish(null);
  }

  private announce(id: PloyId): void {
    this.phase = "coming";
    this.id = id;
    this.left = PLOY.lead;
    this.c.cues?.emit("ployComing", this.c.hx, this.c.hz, 0, PLOY_IDS.indexOf(id));
  }

  private begin(): void {
    const { c } = this;
    const id = this.id!;
    this.phase = "playing";
    this.left = PLOYS[id].seconds;
    c.t = 0;
    c.rng = seededRng(deriveSeed(this.seed, `ploy ${this.record.length} ${id}`));
    this.rule = new RULES[id]();
    if (this.rule.guard) c.swarm.guard = this.guard;
    this.rule.start(c);
  }

  private play(dt: number): void {
    const { c, rule } = this;
    c.t += dt;
    this.left -= dt;
    const outcome = rule!.update(c) ?? (this.left <= 0 ? "ignored" : null);
    if (!outcome) return;
    const id = this.id!;
    this.record.push({ id, outcome });
    const text = rule!.told?.(outcome) ?? PLOYS[id][outcome];
    this.last = { id, outcome, text, at: c.now };
    this.finish(outcome);
    if (outcome === "ignored") return;
    c.cues?.emit(outcome === "seen" ? "ploySeen" : "ployFell", c.hx, c.hz, 0, PLOY_IDS.indexOf(id));
    // Full hands: then a chest it is.
    if (outcome === "seen" && !this.bags.win(c)) c.chest(c.hx + 1.6, c.hz);
  }

  private finish(outcome: Outcome | null): void {
    const { c, rule } = this;
    if (c.swarm.guard === this.guard) c.swarm.guard = undefined;
    rule?.end?.(c, outcome);
    c.troupe.clear();
    this.rule = null;
    this.phase = "idle";
    this.id = null;
    this.left = 0;
  }
}
