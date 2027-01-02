import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../../content/armory";
import { HERO_IDS } from "../../content/heroes";
import { STAGE_IDS, type StageId } from "../../content/stages";
import { again, makeField, record } from "../../test-support/tapes";
import { AFTERMATH } from "./Recorder";
import { stickCode, stickOf, TapeReader, TapeWriter, TICKS } from "./tape";

/** What is left of a stick once it was written down. */
const at = (x: number, z: number) => stickOf(stickCode({ x, z }), { x: 9, z: 9 });

describe("a tape", () => {
  it("says what was written", () => {
    const tape = new TapeWriter();
    for (let k = 0; k < 500; k++) tape.step(24, 7000);
    tape.step(25, 7000);
    tape.step(25, 130);
    tape.order("choose", 2);
    tape.step(25, 130);
    tape.order("card", 3, -812.25, 17.5);
    tape.order("check", 0xfedcba98);
    tape.step(72, 65535);
    const read = new TapeReader(tape.track);
    const said: unknown[] = [];
    for (; !read.over; read.next())
      said.push(read.order ? [read.order, read.k, read.x, read.z] : [read.left, read.ticks, read.stick]);
    expect(said).toEqual([
      [500, 24, 7000],
      [1, 25, 7000],
      [1, 25, 130],
      ["choose", 2, 0, 0],
      [1, 25, 130],
      ["card", 3, -812.25, 17.5],
      ["check", 0xfedcba98, 0, 0],
      [1, 72, 65535],
    ]);
    expect(tape.length).toBe(500 * 24 + 25 * 3 + 72);
    expect(tape.track.length).toBeLessThan(40);
  });

  it("keeps a stick's way: straight is straight, still is still, and never more than all the way", () => {
    expect(at(0, 0)).toEqual({ x: 0, z: 0 });
    expect(at(1, 0)).toEqual({ x: 1, z: 0 });
    expect(at(0, -1)).toEqual({ x: 0, z: -1 });
    expect(at(-1, 0)).toEqual({ x: -1, z: 0 });
    for (let a = 0; a < 6.3; a += 0.1) {
      const { x, z } = at(Math.cos(a) * 0.6, Math.sin(a) * 0.6);
      expect(Math.hypot(x - Math.cos(a) * 0.6, z - Math.sin(a) * 0.6)).toBeLessThan(0.01);
      expect(Math.hypot(x, z)).toBeLessThan(1.0001);
    }
  });
});

describe("重演", () => {
  it.each(STAGE_IDS.map((stage, k) => ({ stage, hero: HERO_IDS[k] })))(
    "plays $hero's run on $stage again just as it was",
    ({ stage, hero }) => {
      const field = makeField(3);
      const { tape, states } = record(field, { stage, hero, boosts: { rerolls: 3, banishes: 3 } });
      expect(tape.length / TICKS).toBeGreaterThan(20);
      // In another browser window, and in the one it was played in.
      for (const where of [makeField(3), makeField(8), field]) {
        const { player, state } = again(where, tape);
        expect(player.astray).toBe(false);
        expect(state).toBe(states.at(-1));
      }
    },
  );

  it.each([
    { name: "a march", plan: { mode: { march: ["graveyard", "abyss"] as StageId[] } } },
    { name: "the ring", plan: { mode: { arena: { vows: [], champion: null } } } },
    { name: "the throne", plan: { mode: { throne: { grade: 1 } } } },
    {
      name: "the sand table",
      plan: {
        hero: "dancer" as const,
        mode: { sand: { grade: 1, lands: ["forest", "frost", "heaven"] as [StageId, StageId, StageId] } },
      },
    },
    {
      name: "a night at the camp",
      plan: {
        hero: "lich" as const,
        mode: {
          raid: {
            grade: 1,
            lands: ["forest", "frost", "heaven"] as [StageId, StageId, StageId],
            guards: ["paladin" as const, "gambler" as const],
            posts: { den: 2, codex: 1, smithy: 3 },
          },
        },
      },
    },
    { name: "endless", plan: { stage: "citadel" as const, endless: true, hero: "harpist" as const } },
  ])("plays $name again just as it was", ({ plan }) => {
    const field = makeField(4);
    const { tape, states } = record(field, plan, 9);
    expect(tape.length / TICKS).toBeGreaterThan(20);
    const { player, state } = again(makeField(6), tape);
    expect(player.astray).toBe(false);
    expect(state).toBe(states.at(-1));
  });

  it("is a whole number of ticks a step, none longer than the rules can take", () => {
    const { session, recorder } = makeField(2);
    const steps: number[] = [];
    const update = session.update.bind(session);
    session.update = (dt, move) => {
      steps.push(dt);
      update(dt, move);
    };
    recorder.begin("these", () => session.restart(NO_BOOSTS));
    const still = { x: 0, z: 0 };
    recorder.drive(0, still);
    expect(steps).toEqual([]);
    recorder.drive(1 / 60, still);
    recorder.drive(0.1, still);
    expect(steps).toEqual([1 / 60, 0.05, 0.05]);
    steps.length = 0;
    // (What does not make a whole tick is not lost.)
    for (let k = 0; k < 144; k++) recorder.drive(1 / 144 + 1e-5, still);
    expect(steps.every((dt) => Number.isInteger(Math.round(dt * TICKS * 1e6) / 1e6))).toBe(true);
    expect(steps.reduce((sum, dt) => sum + dt, 0)).toBeCloseTo(1 + 144e-5, 2);
  });

  it("writes down what follows the end, but no more of it than one wants to see", () => {
    const { session, recorder } = makeField(2);
    recorder.begin("these", () => session.restart(NO_BOOSTS));
    const still = { x: 0, z: 0 };
    for (let k = 0; k < 60; k++) recorder.drive(1 / 60, still);
    recorder.mark("brink", "命懸一線");
    session.retreat();
    recorder.end();
    expect(recorder.done).toBe(false);
    for (let k = 0; k < 600; k++) recorder.drive(1 / 60, still);
    expect(recorder.done).toBe(true);
    const { length, marks } = recorder.film!;
    expect(length / TICKS).toBeCloseTo(1 + AFTERMATH, 1);
    expect(marks).toEqual([{ at: TICKS, id: "brink", title: "命懸一線" }]);
  });
});
