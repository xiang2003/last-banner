import { MOMENTS, type MomentId } from "../../content/chronicle";
import type { EnemySwarm } from "../../game/EnemySwarm";
import type { OrderId } from "../../game/replay/orders";
import { Player } from "../../game/replay/Player";
import { AFTERMATH } from "../../game/replay/Recorder";
import { TICKS, type Mark, type Tape } from "../../game/replay/tape";
import { SAND_ACTS } from "../../game/sand/SandTable";
import type { Session } from "../../game/Session";

/** So fast it can be played. */
export const RATES = [0.5, 1, 2, 4, 8] as const;
/** From this rate on nobody could read a card, or hear anything but noise. */
const HASTY = 4;
/** The cards lie there so long (s), and after so much of it one sees which is taken. */
const LIES = 1.3;
const TELLS = 0.5;
const CARDS: ReadonlySet<OrderId> = new Set<OrderId>(["choose", "reroll", "banish"]);
/** 沙盤推演: from one thing that is done at the table to the next, and before the drum is struck (s). */
const BEAT = 0.2;
const DRUM = 1.1;
/** On the way to another place: so much of a frame goes into getting there (ms). */
const BUDGET = 22;
/** So much is played before one looks at the clock again (ticks). */
const STRIDE = TICKS;
/** One goes to a moment so long before it happens (s). */
const LEAD = 3;
/** And its name is read for so long after it (s). */
const NAMED = 3.2;
/** 最後一刻: so long before the end (s). */
const LAST = 10;
/** So many moments are on the time line, none closer to another than this share of it. */
const MARKS = 14;
const APART = 0.022;
/** The eye goes no further from the hero than this (m). */
const STROLL = 12;

/** A moment on the time line (s). */
export interface Stop {
  at: number;
  title: string;
  /** What kind of moment: a fight with somebody great, something of the hero's own, or how it went on. */
  kind: "foe" | "own" | "way";
}

const FOES: ReadonlySet<MomentId> = new Set<MomentId>([
  "boss",
  "slain",
  "duel",
  "beaten",
  "rival",
  "avenged",
  "mirror",
  "master",
  "brink",
  "lost",
  "felled",
]);
const OWN: ReadonlySet<MomentId> = new Set<MomentId>([
  "joined",
  "ride",
  "steed",
  "colossus",
  "fusion",
  "evolve",
  "legacy",
  "secret",
  "feat",
  "chain",
  "chord",
  "crowd",
  "art",
  "won",
  "starred",
  "swept",
]);
const kindOf = (id: MomentId): Stop["kind"] => (FOES.has(id) ? "foe" : OWN.has(id) ? "own" : "way");

/** The moments of a run that are worth going to, the greatest first served; and the last of all. */
export function stopsOf({ marks, length }: Pick<Tape, "marks" | "length">): Stop[] {
  const taken: Mark[] = [];
  const last = Math.max(0, length - (AFTERMATH + LAST) * TICKS);
  const far = (a: number, b: number) => Math.abs(a - b) >= length * APART;
  for (const mark of marks.toSorted((a, b) => MOMENTS[b.id].weight - MOMENTS[a.id].weight)) {
    if (taken.length >= MARKS - 1) break;
    // (The first is where it begins anyway, and the last ones are what the last moment is about.)
    if (mark.id === "start" || !far(mark.at, last) || mark.at > last) continue;
    if (taken.every((other) => far(mark.at, other.at))) taken.push(mark);
  }
  return [
    ...taken
      .toSorted((a, b) => a.at - b.at)
      .map(({ at, id, title }): Stop => ({ at: Math.max(0, at / TICKS - LEAD), title, kind: kindOf(id) })),
    { at: last / TICKS, title: "最後一刻", kind: "foe" },
  ];
}

export interface TheatreHost {
  /** Somebody whom card `k` brings is not in yet: resolves when they are (null: nobody is missing). */
  fetch(k: number): Promise<unknown> | null;
  /** One has come to another place: nothing of the way there may be left hanging about. */
  landed(): void;
  /** A clock (ms). */
  now(): number;
}

/** 重演: plays a tape for whoever watches, at the speed they like, and goes to any place of it. */
export class Theatre {
  private player: Player | null = null;
  private held = false;
  /** Where one is on the way to (ticks). */
  private goal: number | null = null;
  /** How long the cards have been lying there (s), and whether somebody is being waited for. */
  private lain = 0;
  private waits = false;
  private pace = 1;
  /** No card lies there any longer than it has to: a film is being made. */
  brisk = false;
  /** How far the eye has strolled from the hero (m). */
  readonly look = { x: 0, z: 0 };
  stops: readonly Stop[] = [];

  constructor(
    private readonly session: Session,
    private readonly swarm: EnemySwarm,
    private readonly time: { value: number },
    private readonly host: TheatreHost,
  ) {}

  open(tape: Tape): void {
    this.player = new Player(this.session, this.swarm, this.time, tape);
    this.stops = stopsOf(tape);
    this.pace = 1;
    this.again();
  }

  close(): void {
    this.player = null;
    this.goal = null;
    this.look.x = this.look.z = 0;
  }

  /** Once more from the start. */
  again(): void {
    this.held = this.waits = false;
    this.goal = null;
    this.lain = 0;
    this.look.x = this.look.z = 0;
    this.player?.begin();
    this.host.landed();
  }

  get on(): boolean {
    return this.player !== null;
  }

  /** What is being shown. */
  get tape(): Tape | null {
    return this.player?.tape ?? null;
  }

  /** The end was reached. */
  get over(): boolean {
    return this.player?.over === true;
  }

  get paused(): boolean {
    return this.held;
  }

  /** Nothing moves. */
  get still(): boolean {
    return this.on && this.goal === null && (this.held || this.over);
  }

  /** One is on the way to another place: nothing of it is to be seen or heard. */
  get rushing(): boolean {
    return this.goal !== null;
  }

  /** Too fast for cards, sounds and the blows that stop the world for a moment. */
  get hasty(): boolean {
    return this.rushing || this.pace >= HASTY;
  }

  get rate(): number {
    return this.pace;
  }

  /** It is not the run any more that was played. */
  get astray(): boolean {
    return this.player?.astray === true;
  }

  /** Where one is, and how long it is (s). */
  get at(): number {
    return (this.player?.at ?? 0) / TICKS;
  }
  get length(): number {
    return (this.player?.tape.length ?? 0) / TICKS;
  }

  /** What the rules were told when they asked whether somebody is loaded. */
  answer(): boolean {
    return this.player?.answer() ?? true;
  }

  /** The moment that is just happening. */
  get passing(): Stop | undefined {
    const { at } = this;
    return this.rushing ? undefined : this.stops.findLast((s) => s.at <= at && at - s.at < LEAD + NAMED);
  }

  /** Which of the cards on the table is about to be taken (-1: none, or one does not see it yet). */
  get taken(): number {
    const turn = this.player?.turn;
    return turn?.id === "choose" && this.lain >= TELLS ? turn.k : -1;
  }

  toggle(): void {
    if (this.over) this.again();
    else this.held = !this.held;
  }

  /** Faster (1) or slower (-1); `round`: after the fastest comes the slowest. */
  hurry(by: 1 | -1, round = false): void {
    const at = RATES.findIndex((rate) => rate === this.pace) + by;
    this.pace =
      RATES[round ? (at + RATES.length) % RATES.length : Math.min(RATES.length - 1, Math.max(0, at))];
  }

  /** To the place `at` seconds from the start. */
  go(at: number): void {
    const { player } = this;
    if (!player) return;
    const goal = Math.min(player.tape.length, Math.max(0, at * TICKS));
    this.look.x = this.look.z = 0;
    // (Time only goes on: what lies behind is reached from the start.)
    if (goal < player.at) player.begin();
    this.goal = goal;
    this.lain = 0;
    this.waits = false;
  }

  /** `by` seconds on, or back. */
  skip(by: number): void {
    this.go((this.goal ?? this.player?.at ?? 0) / TICKS + by);
  }

  /** On to the next moment, or back to the one before. */
  leap(by: 1 | -1): void {
    const { at } = this;
    const next = by > 0 ? this.stops.find((s) => s.at > at + 1) : this.stops.findLast((s) => s.at < at - 3);
    if (next) this.go(next.at);
    else if (by < 0) this.go(0);
  }

  /** The eye strolls about the field by so much (m). */
  stroll(x: number, z: number): void {
    const { look } = this;
    look.x += x;
    look.z += z;
    const far = Math.hypot(look.x, look.z) / STROLL;
    if (far <= 1) return;
    look.x /= far;
    look.z /= far;
  }

  /** A frame of `dt` seconds; returns how much of the run was played (s). */
  update(dt: number): number {
    const { player } = this;
    if (!player) return 0;
    const from = player.at;
    if (this.goal !== null) this.rush(player, this.goal);
    else if (!this.still && !this.reads(player, dt)) player.play(dt * this.pace * TICKS, this.hasty);
    return Math.max(0, player.at - from) / TICKS;
  }

  private rush(player: Player, goal: number): void {
    const { now } = this.host;
    const until = now() + BUDGET;
    while (player.at < goal && !player.over && now() < until)
      player.play(Math.min(STRIDE, goal - player.at), true);
    if (player.at < goal && !player.over) return;
    this.goal = null;
    this.host.landed();
  }

  /** The cards are on the table: whoever watches has to see what there was, and what was taken. */
  private reads(player: Player, dt: number): boolean {
    const { turn } = player;
    if (!turn || this.hasty) {
      this.lain = 0;
      return false;
    }
    if (turn.id === "sand") {
      this.lain += dt * this.pace;
      if (this.lain < (SAND_ACTS[turn.k] === "begin" ? DRUM : BEAT) && !this.brisk) return true;
      this.lain = 0;
      player.obey();
      return true;
    }
    // (Whatever else was ordered meanwhile has nothing to do with the cards.)
    if (!CARDS.has(turn.id)) {
      player.obey();
      return true;
    }
    this.lain += dt * Math.max(1, this.pace);
    if ((this.lain < LIES && !this.brisk) || this.waits) return true;
    const coming = turn.id === "choose" ? this.host.fetch(turn.k) : null;
    if (coming) {
      this.waits = true;
      const done = () => (this.waits = false);
      void coming.then(done, done);
      return true;
    }
    this.lain = 0;
    player.obey();
    return true;
  }
}
