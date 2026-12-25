import { describe, expect, it } from "vitest";
import { PLAIN_RUN, Session } from "../game/Session";
import { makeArmy, makeGems, makeHero, makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { NO_BOOSTS } from "./armory";
import { BALANCE } from "./balance";
import { DAILY_HEROES, DAILY_STAGES, dailyBoosts, dailyFor, dayKey } from "./daily";
import { MAX_RANK, PLAIN_RANKS, rankEffects, rankRules } from "./ranks";

function makeSession(seed: number): Session {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  return new Session({
    hero: makeHero(),
    army: makeArmy(),
    swarm,
    gems: makeGems(),
    time,
    rng: seededRng(seed),
  });
}

describe("daily challenge", () => {
  it("uses the player's own calendar day", () => {
    expect(dayKey(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
  });

  it("is the same all day and visits all its heroes and stages over time", () => {
    expect(dailyFor("2026-12-22")).toEqual(dailyFor("2026-12-22"));
    const days = Array.from({ length: 200 }, (_, k) => dailyFor(dayKey(new Date(2027, 0, 1 + k))));
    expect(new Set(days.map((d) => d.hero)).size).toBe(DAILY_HEROES.length);
    expect(new Set(days.map((d) => d.stage)).size).toBe(DAILY_STAGES.length);
  });

  it("draws what it always has, whatever heroes and battlefields have come since", () => {
    const drawn = ["2026-12-22", "2027-01-01", "2027-03-15", "2027-06-30"].map((date) => {
      const { hero, stage, curse } = dailyFor(date);
      return [hero, stage, curse];
    });
    expect(drawn).toEqual([
      ["commander", "graveyard", "tough"],
      ["banner", "graveyard", "horde"],
      ["paladin", "abyss", "frenzy"],
      ["commander", "swamp", "horde"],
    ]);
  });

  it("deals the same opening cards to everyone, on every try, with its curse on", () => {
    const daily = dailyFor("2026-12-22");
    const mode = { rank: 0, daily };
    const [a, b] = [makeSession(1), makeSession(2)];
    b.restart();
    for (const s of [a, b]) s.restart(dailyBoosts(), daily.hero, daily.stage, false, mode);
    expect(a.offers.length).toBeGreaterThan(0);
    expect(a.offers).toEqual(b.offers);
    expect(a.report().daily).toBe("2026-12-22");
    expect(a.report().curses).toBe(0);
    // The next plain run is free of it.
    a.restart(NO_BOOSTS, "commander", "graveyard", false);
    expect(a.mode).toBe(PLAIN_RUN);
    expect(a.report().daily).toBeNull();
  });
});

describe("banner ranks", () => {
  it("stack, and never get easier", () => {
    for (let r = 1; r <= MAX_RANK; r++) {
      const [now, below] = [rankEffects(r), rankEffects(r - 1)];
      // (Those above the fifth add a rule instead: see game/BlackBanner.)
      expect(rankRules(r).size > rankRules(r - 1).size).toBe(r > PLAIN_RANKS);
      expect(now).not.toEqual(below);
      for (const key of ["hurtMul", "hpMul", "speedMul", "rateMul"] as const)
        expect(now[key]).toBeGreaterThanOrEqual(below[key]);
      expect(now.healMul).toBeLessThanOrEqual(below.healMul);
    }
  });

  it("make blows on the hero harder, and leave with the run", () => {
    const s = makeSession(1);
    s.restart(NO_BOOSTS, "commander", "graveyard", false, { rank: MAX_RANK, daily: null });
    s.update(1 / 60, { x: 0, z: 0 });
    expect(s.hero.hurtMul).toBeCloseTo(BALANCE.hero.hurt * rankEffects(MAX_RANK).hurtMul);
    expect(s.hero.healMul).toBeCloseTo(0.7);
    s.restart();
    s.update(1 / 60, { x: 0, z: 0 });
    expect(s.hero.hurtMul).toBe(BALANCE.hero.hurt);
    expect(s.hero.healMul).toBe(1);
  });
});
