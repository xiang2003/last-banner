/**
 * What a fallen banner is worth (殘旗遺志): the same runs without one, with a first banner and with one
 * of the third generation, as an army that fell at about 8:00 leaves it. Part of `npm run sim`; run it
 * after changing content/legacy.ts.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HERO_IDS } from "../content/heroes";
import type { FallenBanner } from "../content/legacy";
import type { RunResult } from "./sim/run";
import { SimPool } from "./sim/pool";

declare const process: { env: Record<string, string | undefined> };

// On foot: the bot never misses a giant to ride, people do. What a ride is worth has a test of its own
// (mounts.sim.test.ts). SIM_MOUNTS=all brings them in.
process.env.SIM_MOUNTS ??= "none";
process.env.SIM_GENERALS ??= "none";

const SEEDS = Array.from({ length: 20 }, (_, k) => k + 1);

const banner = (generation: number): FallenBanner => ({
  hero: "commander",
  seconds: 480,
  weapon: { id: "fireball", level: 4 },
  soldier: { id: "footman", star: 2 },
  passive: { id: "area", level: 3 },
  generation,
});

const pool = new SimPool();
const lines: string[] = [];
let plain: RunResult[] = [];

const play = (fallen?: FallenBanner) =>
  pool.playAll(
    HERO_IDS.flatMap((hero) => SEEDS.map((seed) => ({ picks: "army" as const, seed, hero, banner: fallen }))),
  );

/** Share of the runs won, in points. */
const winRate = (runs: RunResult[]) => (100 * runs.filter((r) => r.won).length) / runs.length;

beforeAll(async () => {
  plain = await play();
}, 1_800_000);

afterAll(async () => {
  await pool.close();
  console.info(lines.join("\n"));
});

describe("a fallen banner", () => {
  it.each([
    { generation: 1, from: -2, to: 17 },
    { generation: 3, from: 2, to: 24 },
  ])(
    "of generation $generation helps without deciding the run",
    { timeout: 1_800_000 },
    async ({ generation, from, to }) => {
      const runs = await play(banner(generation));
      const raised = runs.flatMap((r) => r.legacy?.raisedAt ?? []).toSorted((a, b) => a - b);
      const fell = runs.filter((r) => r.legacy?.fell).length;
      const gain = winRate(runs) - winRate(plain);
      lines.push(
        `banner, generation ${generation}: ${winRate(plain)}% → ${winRate(runs)}% won, ` +
          `raised in ${raised.length} of ${runs.length} (median ${raised[raised.length >> 1]} s), ${fell} died trying`,
      );
      // (Two runs in three are won or lost by a hair, so a hundred of them tell to about ±7 points.)
      expect(gain).toBeGreaterThanOrEqual(from);
      expect(gain).toBeLessThanOrEqual(to);
      expect(raised.length).toBeGreaterThan(runs.length * 0.45);
      expect(fell).toBeLessThan(runs.length * 0.05);
    },
  );
});
