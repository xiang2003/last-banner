import { describe, expect, it } from "vitest";
import type { StageId } from "../../content/stages";
import { pulse } from "../../game/replay/Recorder";
import { TICKS, type Mark, type Tape } from "../../game/replay/tape";
import { makeField, record } from "../../test-support/tapes";
import { RATES, stopsOf, Theatre, type TheatreHost } from "./Theatre";

const FRAME = 1 / 60;
const mark = (at: number, id: Mark["id"]): Mark => ({ at: at * TICKS, id, title: `${id}${at}` });

/** One run for all of them: half a minute with a few cards in it. */
const { tape: RUN } = record(makeField(3), { hero: "paladin", seconds: 45 }, 7);

function show(tape: Tape = RUN, host: Partial<TheatreHost> = {}) {
  const { session, swarm, time } = makeField(5);
  let landed = 0;
  let clock = 0;
  const theatre = new Theatre(session, swarm, time, {
    fetch: () => null,
    landed: () => landed++,
    // (Every look at the clock takes a little.)
    now: () => (clock += 1),
    ...host,
  });
  theatre.open(tape);
  const frames = (n: number) => {
    let played = 0;
    for (let k = 0; k < n; k++) played += theatre.update(FRAME);
    return played;
  };
  return { theatre, session, state: () => pulse(session, swarm), frames, landed: () => landed };
}
type Show = ReturnType<typeof show>;

/** On until the cards lie there. */
function toDraft({ theatre, session }: Show): void {
  for (let k = 0; k < 9000 && session.state !== "levelup"; k++) theatre.update(FRAME);
}
/** On until one is where one wanted to go. */
function arrive({ theatre }: Show): void {
  for (let k = 0; k < 9000 && theatre.rushing; k++) theatre.update(FRAME);
}

describe("watching a run again", () => {
  it("goes as fast as one likes", () => {
    const one = show();
    expect(one.frames(60)).toBeCloseTo(1, 1);
    one.theatre.hurry(1);
    expect(one.theatre.rate).toBe(2);
    expect(one.frames(60)).toBeCloseTo(2, 1);
    for (let k = 0; k < 9; k++) one.theatre.hurry(-1);
    expect(one.theatre.rate).toBe(RATES[0]);
    for (let k = 0; k < RATES.length; k++) one.theatre.hurry(1, true);
    expect(one.theatre.rate).toBe(RATES[0]);
  });

  it("shows the cards, and then which was taken", () => {
    const one = show();
    toDraft(one);
    const { theatre, session } = one;
    expect(session.state).toBe("levelup");
    const { offers } = session;
    expect(theatre.taken).toBe(-1);
    one.frames(45);
    expect(theatre.taken).toBeGreaterThanOrEqual(0);
    expect(session.offers).toBe(offers);
    one.frames(60);
    expect(session.offers).not.toBe(offers);
  });

  it("does not wait for cards when nobody could read them", () => {
    const one = show();
    while (one.theatre.rate < 8) one.theatre.hurry(1);
    let drafts = 0;
    while (!one.theatre.over) {
      one.frames(1);
      if (one.session.state === "levelup") drafts++;
    }
    expect(one.session.xp.level).toBeGreaterThan(1);
    expect(drafts).toBeLessThan(2);
    expect(one.theatre.astray).toBe(false);
  });

  it("does not let the cards lie there while a film is made, but still waits for who is missing", () => {
    const one = show();
    one.theatre.brisk = true;
    toDraft(one);
    const { offers } = one.session;
    one.frames(2);
    expect(one.session.offers).not.toBe(offers);
    const other = show(RUN, { fetch: () => new Promise(() => {}) });
    other.theatre.brisk = true;
    toDraft(other);
    const waited = other.session.offers;
    other.frames(300);
    expect(other.session.offers).toBe(waited);
  });

  it("shows one thing after the other at the sand table, and the drum after a while", () => {
    const sand = { grade: 0, lands: ["graveyard", "abyss", "swamp"] as [StageId, StageId, StageId] };
    const { tape } = record(makeField(3), { mode: { sand }, seconds: 30 }, 7);
    const one = show(tape);
    const { session, theatre } = one;
    const { board } = session.sand;
    const first = board.pieces.length;
    expect([session.draft, theatre.taken]).toEqual(["plan", -1]);
    one.frames(6);
    expect(board.pieces).toHaveLength(first);
    let frames = 6;
    const seen = new Set<number>();
    for (; session.state === "levelup" && frames < 2000; frames++) {
      one.frames(1);
      seen.add(session.sand.turns);
    }
    // (Everything that is done is seen by itself.)
    expect(seen.size).toBeGreaterThan(3);
    expect(frames / 60).toBeGreaterThan(1.5);
    expect(theatre.astray).toBe(false);
    // Too fast to see any of it: nothing is waited for.
    const fast = show(tape);
    while (fast.theatre.rate < 8) fast.theatre.hurry(1);
    fast.frames(2);
    expect(fast.session.state).toBe("playing");
  });

  it("waits for whoever a card brings", async () => {
    let arrives!: () => void;
    const away = new Promise<void>((ok) => {
      arrives = ok;
    });
    let asked = 0;
    const one = show(RUN, { fetch: () => (asked++ === 0 ? away : null) });
    toDraft(one);
    const { offers } = one.session;
    one.frames(600);
    expect(one.session.offers).toBe(offers);
    expect(asked).toBe(1);
    arrives();
    await away;
    await Promise.resolve();
    one.frames(5);
    expect(one.session.offers).not.toBe(offers);
  });

  it("finds the same place on any way", () => {
    const places = [31, 12, 12, 24].map((at) => {
      const one = show();
      one.theatre.go(at);
      arrive(one);
      expect(one.theatre.at).toBeCloseTo(at, 1);
      return one;
    });
    expect(places[1].state()).toBe(places[2].state());
    // Back from half a minute, and on again.
    const [far] = places;
    const landed = far.landed();
    far.theatre.go(12);
    arrive(far);
    expect(far.state()).toBe(places[1].state());
    far.theatre.go(24);
    arrive(far);
    expect(far.state()).toBe(places[3].state());
    far.theatre.skip(-10);
    arrive(far);
    expect(far.theatre.at).toBeCloseTo(14, 1);
    expect(far.landed()).toBe(landed + 3);
    expect(far.theatre.astray).toBe(false);
  });

  it("stands still when it is told to, and at the end", () => {
    const one = show();
    one.frames(60);
    one.theatre.toggle();
    expect(one.theatre.still).toBe(true);
    expect(one.frames(60)).toBe(0);
    one.theatre.toggle();
    expect(one.frames(60)).toBeCloseTo(1, 1);
    one.theatre.go(1e6);
    arrive(one);
    expect([one.theatre.over, one.theatre.still]).toEqual([true, true]);
    expect(one.theatre.at).toBeCloseTo(one.theatre.length, 5);
    // Once more.
    one.theatre.toggle();
    expect([one.theatre.over, one.theatre.at]).toEqual([false, 0]);
  });

  it("lets the eye stroll, but not out of sight of the hero", () => {
    const { theatre } = show();
    theatre.stroll(3, -4);
    expect(theatre.look).toEqual({ x: 3, z: -4 });
    theatre.stroll(60, -80);
    expect(Math.hypot(theatre.look.x, theatre.look.z)).toBeCloseTo(12);
    theatre.go(3);
    expect(theatre.look).toEqual({ x: 0, z: 0 });
  });

  it("is nothing once it is closed", () => {
    const { theatre, frames } = show();
    theatre.close();
    expect([theatre.on, theatre.still, theatre.hasty, theatre.over]).toEqual([false, false, false, false]);
    expect(frames(3)).toBe(0);
  });
});

describe("the moments on the time line", () => {
  it("are the great ones, in their order, a little before they happen", () => {
    const marks = [
      mark(0, "start"),
      mark(100, "evolve"),
      // (A boss next to it is worth more.)
      mark(102, "slain"),
      mark(300, "colossus"),
      mark(560, "omen"),
      mark(598, "lost"),
    ];
    const stops = stopsOf({ marks, length: 603 * TICKS });
    expect(stops.map(({ title, at, kind }) => [title, at, kind])).toEqual([
      ["slain102", 99, "foe"],
      ["colossus300", 297, "own"],
      ["omen560", 557, "way"],
      ["最後一刻", 590, "foe"],
    ]);
  });

  it("are not more than one can tell apart", () => {
    const marks = Array.from({ length: 200 }, (_, k) => mark(k * 3, k % 2 ? "boss" : "slain"));
    const stops = stopsOf({ marks, length: 600 * TICKS });
    expect(stops.length).toBeLessThanOrEqual(14);
    for (let k = 2; k < stops.length; k++) expect(stops[k].at - stops[k - 1].at).toBeGreaterThan(9);
  });

  it("are only the last one in a run that was over at once", () => {
    expect(stopsOf({ marks: [mark(0, "start"), mark(2, "lost")], length: 5 * TICKS })).toEqual([
      { at: 0, title: "最後一刻", kind: "foe" },
    ]);
  });
});
