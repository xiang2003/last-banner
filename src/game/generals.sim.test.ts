/**
 * What 叫陣 and 降將 are worth: the same runs without and with them, on every stage with the camp that comes
 * to it, all on foot. Part of `npm run sim`; run it after changing content/generals.ts.
 */
import { afterAll, describe, expect, it } from "vitest";
import { STAGE_IDS, type StageId } from "../content/stages";
import { SimPool } from "./sim/pool";
import type { Picks, RunResult } from "./sim/run";

// SIM_SEEDS=1,2,3 for a tuning run. The sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

const SEEDS = process.env.SIM_SEEDS?.split(",").map(Number) ?? Array.from({ length: 60 }, (_, k) => k + 1);
/** The camp that plays each stage (see Picks). */
const CAMP: Record<StageId, Picks> = {
  graveyard: "army",
  abyss: "maxed",
  swamp: "veteran",
  heaven: "conqueror",
  citadel: "royal",
  forest: "royal",
  frost: "royal",
};

const pool = new SimPool();
const lines: string[] = [];

/** Share of the runs won, in points. */
const winRate = (runs: RunResult[]) => (100 * runs.filter((r) => r.won).length) / runs.length;
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

afterAll(async () => {
  await pool.close();
  console.info(lines.join("\n"));
});

describe("the duel and the generals", () => {
  it.each(STAGE_IDS)("help without deciding the run: %s", { timeout: 1_800_000 }, async (stage) => {
    const jobs = SEEDS.map((seed) => ({ picks: CAMP[stage], seed, stage, onFoot: true }));
    const [without, runs] = await Promise.all([
      pool.playAll(jobs),
      pool.playAll(jobs.map((job) => ({ ...job, generals: true }))),
    ]);
    const duels = runs.flatMap((r) => (r.duel ? [r.duel] : []));
    const ended = (end: string) => duels.filter((d) => d.end === end).length;
    const served = runs.flatMap((r) => r.generals);
    const share = mean(runs.map((r) => r.generalShare));
    const gain = winRate(runs) - winRate(without);
    lines.push(
      `${stage}: ${winRate(without).toFixed(0)}% → ${winRate(runs).toFixed(0)}% won, ` +
        `${duels.length} duels: ${ended("won")} won in ${mean(duels.filter((d) => d.end === "won").map((d) => d.seconds)).toFixed(0)} s, ` +
        `${ended("drawn")} drawn, ${ended("fled")} fled; ` +
        `${(served.length / runs.length).toFixed(1)} generals a run for ${mean(served.map((g) => g.seconds)).toFixed(0)} s, ` +
        `${(100 * share).toFixed(1)}% of the damage`,
    );
    // (Sixty runs tell to about ±9 points; on the citadel, over 240 runs, it is 25.)
    expect(gain).toBeGreaterThanOrEqual(-10);
    expect(gain).toBeLessThanOrEqual(35);
    // He comes in nearly every run (on the swamp in five of six, by twice as many), and is there to be beaten.
    expect(duels.length).toBeGreaterThan(runs.length * 0.72);
    expect(ended("won")).toBeGreaterThan(duels.length * 0.45);
    // One of many who fight, not the one who does it all.
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.3);
  });
});
