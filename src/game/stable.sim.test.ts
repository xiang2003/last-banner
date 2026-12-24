/**
 * What the giant that goes along is worth (馴獸師): the same runs without it and with it, at his first, third
 * and last level. Part of `npm run sim`; run it after changing content/stable.ts.
 */
import { afterAll, describe, expect, it } from "vitest";
import type { Steed } from "../content/stable";
import type { StageId } from "../content/stages";
import { SimPool } from "./sim/pool";
import type { RunResult } from "./sim/run";

// N=20 LEVELS=1,5 for a tuning run (and SIM_TRY, see sim/tuning.ts). The sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

const SEEDS = Array.from({ length: Number(process.env.N ?? 40) }, (_, k) => k + 1);
/** Whoever has one has beaten the citadel, and flies banners. */
const FIELDS: readonly { stage: StageId; rank: number; id: Steed["id"] }[] = [
  { stage: "citadel", rank: 0, id: "armoredGiant" },
  { stage: "abyss", rank: 3, id: "magmaColossus" },
  { stage: "graveyard", rank: 5, id: "boneGolem" },
];
const LEVELS = process.env.LEVELS?.split(",").map(Number) ?? [1, 3, 5];

const pool = new SimPool();
const lines: string[] = [];
const came = (runs: RunResult[]) => runs.reduce((sum, r) => sum + r.rescues, 0) / runs.length;
const wins = (runs: RunResult[]) => (100 * runs.filter((r) => r.won).length) / runs.length;

afterAll(async () => {
  await pool.close();
  console.info(lines.join("\n"));
});

describe("馴獸師", () => {
  it.each(FIELDS)("saves some runs, not all of them: $stage", { timeout: 1_800_000 }, async (field) => {
    const { stage, rank, id } = field;
    const play = (steed?: Steed) =>
      pool.playAll(SEEDS.map((seed) => ({ picks: "royal" as const, seed, stage, rank, steed })));
    const [alone, ...along] = await Promise.all([play(), ...LEVELS.map((level) => play({ id, level }))]);
    lines.push(
      `${stage}, rank ${rank}: ${wins(alone).toFixed(0)}% → ${along.map((runs) => `${wins(runs).toFixed(0)}%`).join(" / ")} won, ` +
        `it came ${along.map((runs) => came(runs).toFixed(1)).join(" / ")} times a run`,
    );
    const best = along.at(-1)!;
    // (Forty runs tell to about ±10 points.) The most it does is on the first visits to the citadel, where
    // every second run is lost: there, one that would have been is saved about every other time.
    expect(wins(best) - wins(alone)).toBeGreaterThanOrEqual(-5);
    expect(wins(best) - wins(alone)).toBeLessThanOrEqual(40);
    expect(came(best)).toBeGreaterThan(0.3);
  });
});
