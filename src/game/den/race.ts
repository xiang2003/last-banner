import type { EnemyId } from "../../content/enemies";
import { FLEE, HABITS, LATE, RACE, RACERS, type Racer } from "../../content/racers";
import { deriveSeed, seededRng, shuffled, type Rng } from "../../util/rng";

/** Somebody at the start, and how good a day they have (a share of their pace: above 0 a good one). */
export interface Entry {
  racer: Racer;
  form: number;
}

/** What a runner is about: running, held up by something, or doing what only they do. */
export type Doing = "runs" | "down" | "habit";

export interface Runner extends Entry {
  /** Metres from the start, and how fast they are going. */
  x: number;
  speed: number;
  doing: Doing;
  /** Until when (the race's clock). */
  until: number;
  /** Where in the order they came in (0: not yet). */
  place: number;
}

export type RaceNews =
  | { kind: "habit"; who: number }
  | { kind: "trip"; who: number; by: number | null }
  | { kind: "bone"; who: number }
  | { kind: "home"; who: number; place: number };

/** The race goes by steps of so long (s), whatever the frames are. */
const STEP = 1 / 20;
/** It is over so long after the first is home (s), or when so many are. */
const TAIL = 2.2;
const PLACES = 3;
/** Whoever is this near (m along the track) is beside somebody in the next lane. */
const BESIDE = 1.9;

/** Five of those the player knows (or, as long as they know too few, of the first there are). */
export function lineUp(known: readonly EnemyId[], rng: Rng): Entry[] {
  const met = RACERS.filter(({ id }) => known.includes(id));
  const from = met.length >= RACE.runners ? met : RACERS.slice(0, RACE.runners + 2);
  return shuffled(from, rng)
    .slice(0, RACE.runners)
    .map((racer) => ({ racer, form: (rng() * 2 - 1) * RACE.form }));
}

/** One race. Every runner has a stream of their own, so a bone thrown before one changes nobody else's day. */
export class Race {
  readonly runners: Runner[];
  readonly news: RaceNews[] = [];
  t = 0;
  /** Whether the bone has been thrown. */
  thrown = false;
  private readonly rngs: Rng[];
  /** What nobody could have known before: how it goes for each of them today (times their pace). */
  private readonly luck: number[];
  private readonly waver: { rate: number; at: number }[];
  /** When each does next what only they do. */
  private readonly next: number[];
  private readonly slow: { until: number; mul: number }[];
  private readonly fast: { until: number; mul: number }[];
  private home = 0;
  private firstAt = Infinity;
  private spare = 0;

  constructor(field: readonly Entry[], seed: number) {
    this.rngs = field.map((_, k) => seededRng(deriveSeed(seed, `lane${k}`)));
    this.runners = field.map((entry) => ({
      ...entry,
      x: 0,
      speed: 0,
      doing: "runs",
      until: 0,
      place: 0,
    }));
    this.luck = field.map((_, k) => 1 + (this.rngs[k]() + this.rngs[k]() - 1) * RACE.luck);
    this.waver = field.map((_, k) => ({ rate: 0.9 + this.rngs[k]() * 0.9, at: this.rngs[k]() * 6.28 }));
    this.next = field.map((_, k) => this.wait(k) * 0.7 + 0.8);
    this.slow = field.map(() => ({ until: 0, mul: 1 }));
    this.fast = field.map(() => ({ until: 0, mul: 1 }));
  }

  /** Whoever is in front. */
  get leader(): number {
    let best = 0;
    for (let k = 1; k < this.runners.length; k++) if (ahead(this.runners[k], this.runners[best])) best = k;
    return best;
  }

  get winner(): number | null {
    const k = this.runners.findIndex(({ place }) => place === 1);
    return k < 0 ? null : k;
  }

  get over(): boolean {
    return this.home >= PLACES || this.t >= this.firstAt + TAIL;
  }

  /** Throw the bone to runner `k`, who gnaws it on the way. Once a race, and not to whoever is home already. */
  bone(k: number): boolean {
    const r = this.runners[k];
    if (this.thrown || !r || r.place > 0 || this.t <= 0) return false;
    this.thrown = true;
    const { seconds, mul } = RACE.bone;
    this.slow[k] = { until: this.t + seconds, mul };
    this.news.push({ kind: "bone", who: k });
    return true;
  }

  update(dt: number): void {
    this.spare += dt;
    while (this.spare >= STEP && !this.over) {
      this.spare -= STEP;
      this.step();
    }
  }

  /** Where runner `k` is between two steps. */
  at(k: number): number {
    const r = this.runners[k];
    return r.x + r.speed * Math.min(this.spare, STEP);
  }

  private wait(k: number): number {
    const { every } = HABITS[this.runners[k].racer.habit];
    return every === 0 ? Infinity : every * (0.55 + 0.9 * this.rngs[k]());
  }

  private step(): void {
    this.t += STEP;
    const { runners, t } = this;
    const front = runners[this.leader].x;
    for (let k = 0; k < runners.length; k++) {
      const r = runners[k];
      if (r.doing !== "runs" && t >= r.until) r.doing = "runs";
      const { habit, pace } = r.racer;
      if (r.place === 0 && r.doing === "runs" && t >= this.next[k]) this.act(k);
      let v = pace * (1 + r.form) * this.luck[k];
      const { rate, at } = this.waver[k];
      v *= 1 + RACE.wavers * (habit === "steady" ? 0.35 : 1) * Math.sin(t * rate + at);
      if (habit === "late") v *= r.x > RACE.length * RACE.stretch ? LATE : 1;
      if (habit === "flee") v *= 1 + Math.min(FLEE.most, FLEE.perMetre * (front - r.x));
      if (t < this.fast[k].until) v *= this.fast[k].mul;
      if (t < this.slow[k].until) v *= this.slow[k].mul;
      const { leaps } = HABITS[habit];
      if (r.doing === "down") v = 0;
      else if (r.doing === "habit" && leaps) v = leaps.metres / leaps.seconds;
      // Off the mark, and past the line, nobody is at full speed at once.
      v *= Math.min(1, 0.25 + t * 1.2);
      if (r.place > 0) v *= 0.7;
      r.speed = v;
      r.x += v * STEP;
    }
    // (Of two in the same step, whoever is further past the line was there first.)
    const over = runners
      .map((_, k) => k)
      .filter((k) => runners[k].place === 0 && runners[k].x >= RACE.length);
    for (const k of over.toSorted((a, b) => runners[b].x - runners[a].x)) {
      runners[k].place = ++this.home;
      if (this.home === 1) this.firstAt = t;
      this.news.push({ kind: "home", who: k, place: this.home });
    }
  }

  /** Runner `k` does what only they do. */
  private act(k: number): void {
    const { runners, t } = this;
    const r = runners[k];
    const { stops, runs, leaps, others } = HABITS[r.racer.habit];
    this.next[k] = t + this.wait(k);
    let met = !others || !!leaps;
    if (others) {
      for (let o = 0; o < runners.length; o++) {
        if (o === k || !this.touches(others.who, k, o)) continue;
        if (this.trip(o, k, others)) met = true;
      }
    }
    // (Nobody was there to do it to: another time, and soon.)
    if (!met) {
      this.next[k] = t + 0.6;
      return;
    }
    if (stops) {
      // (A nap or a heap of bones is a stop like any other.)
      r.doing = "down";
      r.until = t + stops;
    } else if (leaps) {
      r.doing = "habit";
      r.until = t + leaps.seconds;
    } else if (runs) this.fast[k] = { until: t + runs.seconds, mul: runs.mul };
    this.news.push({ kind: "habit", who: k });
  }

  private touches(who: "beside" | "ahead" | "leader", k: number, o: number): boolean {
    const [me, other] = [this.runners[k], this.runners[o]];
    if (other.place > 0) return false;
    if (who === "beside") return Math.abs(k - o) === 1 && Math.abs(other.x - me.x) < BESIDE;
    if (who === "leader") return o === this.leader;
    return other.x > me.x + 0.3;
  }

  /** Runner `k` does something to `o`; false: it leaves them cold. */
  private trip(
    o: number,
    k: number,
    { stops, slows }: { stops?: number; slows?: { seconds: number; mul: number } },
  ): boolean {
    const { runners, t } = this;
    const other = runners[o];
    const { habit } = other.racer;
    const { safe, every, runs } = HABITS[habit];
    const now = every === 0 || other.doing === "habit" || (runs !== undefined && t < this.fast[o].until);
    if ((safe && now) || other.doing === "down") return false;
    if (stops) {
      other.doing = "down";
      other.until = t + stops;
      this.fast[o].until = 0;
      this.news.push({ kind: "trip", who: o, by: k });
    } else if (slows) this.slow[o] = { until: t + slows.seconds, mul: slows.mul };
    return true;
  }
}

function ahead(a: Runner, b: Runner): boolean {
  if (a.place > 0 || b.place > 0) return a.place > 0 && (b.place === 0 || a.place < b.place);
  return a.x > b.x;
}

/** A player who bets on `mine` and knows when to throw the bone: to the best of the others, near the end. */
export function throwWell(race: Race, mine: number): void {
  if (race.thrown) return;
  let best = -1;
  for (let k = 0; k < race.runners.length; k++)
    if (k !== mine && (best < 0 || race.runners[k].x > race.runners[best].x)) best = k;
  if (race.runners[best].x > RACE.length * 0.72 && race.runners[best].doing !== "down") race.bone(best);
}

/** Run a race out at once: who wins it, if whoever bets on `mine` throws the bone well (null: nobody throws). */
export function runOut(field: readonly Entry[], seed: number, mine: number | null): number {
  const race = new Race(field, seed);
  while (race.winner === null) {
    race.update(STEP);
    if (mine !== null) throwWell(race, mine);
  }
  return race.winner;
}

/** Races the house has seen of a field before it names its odds: as they are, and for each with the bone thrown. */
const SEEN = { plain: 200, thrown: 60 };

/**
 * What the house pays on each of a field (times the stake): it has seen them run many times, sometimes with
 * the bone thrown well for one of them, and keeps its share. It works them out a few races at a time.
 */
export class Bookmaker {
  private readonly plain: number[];
  private readonly helped: number[];
  private seen = 0;

  constructor(
    private readonly field: readonly Entry[],
    private readonly rng: Rng,
  ) {
    this.plain = field.map(() => 0);
    this.helped = field.map(() => 0);
  }

  get done(): boolean {
    return this.seen >= SEEN.plain + SEEN.thrown * this.field.length;
  }

  /** Watch up to `races` more of them. */
  work(races = Infinity): this {
    const { field, rng } = this;
    for (let n = 0; n < races && !this.done; n++, this.seen++) {
      const seed = Math.floor(rng() * 2 ** 31);
      if (this.seen < SEEN.plain) this.plain[runOut(field, seed, null)]++;
      else {
        const mine = (this.seen - SEEN.plain) % field.length;
        if (runOut(field, seed, mine) === mine) this.helped[mine]++;
      }
    }
    return this;
  }

  get odds(): number[] {
    const { edge, odds } = RACE;
    return this.field.map((_, k) => {
      const plain = (this.plain[k] + 1) / (SEEN.plain + this.field.length);
      const helped = (this.helped[k] + 0.4) / (SEEN.thrown + 2);
      const pays = Math.min(odds.to, Math.max(odds.from, (1 - edge) / (plain * 0.3 + helped * 0.7)));
      return pays < 10 ? Math.floor(pays * 10) / 10 : Math.floor(pays);
    });
  }
}
