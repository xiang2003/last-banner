import { describe, expect, it } from "vitest";
import { PACHINKO, POCKETS } from "../../content/pachinko";
import { HABITS, RACE, RACERS, type HabitId } from "../../content/racers";
import { seededRng } from "../../util/rng";
import { pointsOf, throwDice } from "./dice";
import { Pachinko, playOut, stopsOf, type BoardNews } from "./pachinko";
import { Bookmaker, lineUp, Race, runOut, type Entry, type RaceNews } from "./race";

const KNOWN = RACERS.map(({ id }) => id);

/** A field of runners with these habits, all on an ordinary day. */
const fieldOf = (...habits: HabitId[]): Entry[] =>
  habits.map((habit) => ({ racer: RACERS.find((r) => r.habit === habit)!, form: 0 }));

/** Run a race out and hear all that happened. */
function hear(race: Race): RaceNews[] {
  const news: RaceNews[] = [];
  while (!race.over) {
    race.update(0.05);
    news.push(...race.news.splice(0));
  }
  return news;
}

describe("骰盅", () => {
  it("throws three fair dice", () => {
    const rng = seededRng(5);
    const seen = [0, 0, 0, 0, 0, 0];
    for (let n = 0; n < 4000; n++) for (const f of throwDice(rng)) seen[f - 1]++;
    for (const n of seen) expect(n / 12_000).toBeCloseTo(1 / 6, 1);
    expect(pointsOf([1, 2, 6])).toBe(9);
  });
});

describe("群魔賽跑", () => {
  it("lines up five of those the player has met, or the first there are as long as they are too few", () => {
    const met = KNOWN.slice(6, 14);
    const field = lineUp(met, seededRng(1)).map(({ racer }) => racer.id);
    expect(new Set(field).size).toBe(RACE.runners);
    expect(field.every((id) => met.includes(id))).toBe(true);
    const first = lineUp(["skeleton"], seededRng(1)).map(({ racer }) => racer.id);
    expect(first.every((id) => KNOWN.indexOf(id) < RACE.runners + 2)).toBe(true);
  });

  it("goes the same way with the same seed, whatever the frames are", () => {
    const field = lineUp(KNOWN, seededRng(3));
    const [a, b] = [new Race(field, 9), new Race(field, 9)];
    while (!a.over) a.update(1 / 144);
    while (!b.over) b.update(0.11);
    expect(a.runners.map(({ place }) => place)).toEqual(b.runners.map(({ place }) => place));
    expect(a.runners.map(({ x }) => x)).toEqual(b.runners.map(({ x }) => x));
    expect(runOut(field, 9, null)).toBe(a.winner);
  });

  it("is over within half a minute, with a first, a second and a third", () => {
    const rng = seededRng(17);
    for (let seed = 0; seed < 60; seed++) {
      const race = new Race(lineUp(KNOWN, rng), seed);
      const news = hear(race);
      expect(race.t).toBeGreaterThan(9);
      expect(race.t).toBeLessThan(30);
      const home = news.filter((n) => n.kind === "home").map(({ place }) => place);
      expect(home).toEqual(home.map((_, k) => k + 1));
      expect(race.runners[race.winner!].place).toBe(1);
      expect(race.leader).toBe(race.winner);
      for (const { x, speed } of race.runners) expect([x, speed].every(Number.isFinite)).toBe(true);
    }
  });

  it("lets everybody do what only they do", () => {
    const seen = new Set<HabitId>();
    const rng = seededRng(4);
    for (let seed = 0; seed < 60; seed++) {
      const race = new Race(lineUp(KNOWN, rng), seed);
      for (const n of hear(race)) if (n.kind === "habit") seen.add(race.runners[n.who].racer.habit);
    }
    // (Three of the habits are no single thing.)
    const single = (Object.keys(HABITS) as HabitId[]).filter((id) => HABITS[id].every > 0);
    expect([...seen].toSorted()).toEqual(single.toSorted());
  });

  it("never trips 穩如山", () => {
    const field = fieldOf("steady", "shove", "hex", "boom", "wail");
    for (let seed = 0; seed < 30; seed++) {
      const down = hear(new Race(field, seed)).filter((n) => n.kind === "trip" && n.who === 0);
      expect(down).toEqual([]);
    }
  });

  it("takes one bone, which holds up whoever gets it and nobody else", () => {
    const field = fieldOf("steady", "late", "flee", "steady", "late");
    const [plain, helped] = [new Race(field, 2), new Race(field, 2)];
    expect(helped.bone(0)).toBe(false);
    for (const race of [plain, helped]) race.update(4);
    expect(helped.bone(1)).toBe(true);
    expect(helped.bone(3)).toBe(false);
    for (const race of [plain, helped]) race.update(2);
    const behind = plain.runners.map(({ x }, k) => x - helped.runners[k].x);
    expect(behind[1]).toBeGreaterThan(0.2);
    // (逃命 looks to whoever leads.)
    for (const k of [0, 3, 4]) expect(behind[k]).toBe(0);
  });

  it("is offered at odds that fit the field, worked out bit by bit", () => {
    const field = lineUp(KNOWN, seededRng(8));
    const [atOnce, slowly] = [new Bookmaker(field, seededRng(1)), new Bookmaker(field, seededRng(1))];
    atOnce.work();
    expect(slowly.work(10).done).toBe(false);
    while (!slowly.done) slowly.work(10);
    expect(slowly.odds).toEqual(atOnce.odds);
    for (const o of atOnce.odds) {
      expect(o).toBeGreaterThanOrEqual(RACE.odds.from);
      expect(o).toBeLessThanOrEqual(RACE.odds.to);
    }
    // All the odds together leave the house its share.
    expect(atOnce.odds.reduce((sum, o) => sum + 1 / o, 0)).toBeGreaterThan(1);
  });
});

/** Play a round with the handle held like this, and hear all of it. */
function listen(board: Pachinko, power: number): BoardNews[] {
  const news: BoardNews[] = [];
  while (!board.over) {
    board.update(1 / 30, power);
    news.push(...board.news.splice(0));
  }
  return news;
}

describe("小鋼珠", () => {
  it("shoots nothing while nobody holds the handle", () => {
    const board = new Pachinko(1);
    board.update(3, null);
    expect(board.left).toBe(PACHINKO.balls);
    expect(board.over).toBe(false);
  });

  it("goes the same way with the same seed", () => {
    const [a, b] = [playOut(12, 0.4), playOut(12, 0.4)];
    expect([a.won, a.t, a.jackpots]).toEqual([b.won, b.t, b.jackpots]);
    expect(playOut(13, 0.4).won).not.toBe(a.won);
  });

  it("counts every ball that falls into a pocket, and keeps all of them on the board", () => {
    for (let seed = 1; seed < 14; seed++) {
      const board = new Pachinko(seed);
      let won = 0;
      let shots = 0;
      while (!board.over) {
        board.update(1 / 30, 0.5);
        for (const n of board.news.splice(0)) {
          if (n.kind === "catch") won += n.pocket.pays;
          if (n.kind === "shot") shots++;
        }
        for (const { x, y, vx, vy } of board.balls) {
          expect(Math.abs(x)).toBeLessThanOrEqual(PACHINKO.wide);
          expect(y).toBeLessThanOrEqual(PACHINKO.high);
          expect([x, y, vx, vy].every(Number.isFinite)).toBe(true);
        }
        expect(board.t).toBeLessThan(180);
      }
      expect(shots).toBe(PACHINKO.balls);
      expect(board.won).toBe(won);
    }
  });

  it("turns the reels for every ball in the demon's mouth, and opens the gate when they agree", () => {
    let turns = 0;
    let mouths = 0;
    let jackpots = 0;
    for (let seed = 1; seed < 60; seed++) {
      const board = new Pachinko(seed * 7);
      const news = listen(board, 0.4);
      const of = (kind: BoardNews["kind"]) => news.filter((n) => n.kind === kind).length;
      turns += of("turn");
      mouths += news.filter((n) => n.kind === "catch" && n.pocket.kind === "mouth").length;
      jackpots += board.jackpots;
      expect(of("stop")).toBe(3 * of("turn"));
      expect(of("jackpot")).toBe(board.jackpots);
      expect(of("gate")).toBe(2 * board.jackpots);
      expect(board.gateOpen).toBe(false);
      // The gate pays only while it is open.
      let open = false;
      let through = 0;
      for (const n of news) {
        if (n.kind === "gate") open = n.open;
        if (n.kind === "catch" && n.pocket.kind === "gate" && !open) through++;
      }
      expect(through).toBe(0);
    }
    expect(turns).toBeLessThanOrEqual(mouths);
    expect(turns).toBeGreaterThan(mouths * 0.8);
    expect(jackpots).toBeGreaterThan(3);
  });

  it("stops the reels one after another, and lets one wait for the last when the first two agree", () => {
    const waits = [PACHINKO.spin, PACHINKO.tease].map((seconds) => {
      const [first, second, last] = stopsOf({ faces: [0, 0, 0], t: 0, seconds, stopped: 0 });
      expect(first).toBeGreaterThan(0);
      expect(second).toBeGreaterThan(first);
      expect(last).toBe(seconds);
      return last - second;
    });
    expect(waits[1]).toBeGreaterThan(2 * waits[0]);
  });

  it("can be slapped three times a round, and every ball hops", () => {
    const board = new Pachinko(3);
    expect(board.slap()).toBe(false);
    board.update(1.5, 0.5);
    const before = board.balls.map(({ vy }) => vy);
    expect(board.slap()).toBe(true);
    board.balls.forEach(({ vy }, k) => expect(vy).toBeGreaterThan(before[k]));
    for (let n = 1; n < PACHINKO.slaps; n++) expect(board.slap()).toBe(true);
    expect(board.slap()).toBe(false);
  });

  it("has a gate that takes in more than it asks for", () => {
    expect(Math.max(...POCKETS.map(({ pays }) => pays))).toBe(POCKETS.find((p) => p.kind === "gate")!.pays);
  });
});
