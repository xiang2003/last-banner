/**
 * What riding a beaten giant is worth (坐騎): the same runs on foot and with mounts, on every stage with
 * the camp that comes to it. Part of `npm run sim`; run it after changing content/mounts.ts.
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

describe("riding", () => {
  it.each(STAGE_IDS)("helps without deciding the run: %s", { timeout: 1_800_000 }, async (stage) => {
    const jobs = SEEDS.map((seed) => ({ picks: CAMP[stage], seed, stage }));
    const [onFoot, runs] = await Promise.all([
      pool.playAll(jobs.map((job) => ({ ...job, onFoot: true }))),
      pool.playAll(jobs),
    ]);
    const beasts = runs.flatMap((r) => r.mounts);
    const rides = beasts.filter((b) => b.seconds > 0);
    const gain = winRate(runs) - winRate(onFoot);
    lines.push(
      `${stage}: ${winRate(onFoot).toFixed(0)}% → ${winRate(runs).toFixed(0)}% won, ` +
        `${(beasts.length / runs.length).toFixed(1)} knelt and ${(rides.length / runs.length).toFixed(1)} ridden a run, ` +
        `${mean(rides.map((b) => b.seconds)).toFixed(1)} s and ${mean(rides.map((b) => b.kills)).toFixed(0)} kills a ride, ` +
        `${(100 * mean(runs.map((r) => r.mountShare))).toFixed(1)}% of the damage, ` +
        `kills a run ${mean(onFoot.map((r) => r.kills)).toFixed(0)} → ${mean(runs.map((r) => r.kills)).toFixed(0)}`,
    );
    // (Sixty runs tell to about ±9 points.)
    expect(gain).toBeGreaterThanOrEqual(-10);
    // More than half of this is chests: the way to a giant leads the bot past the ones it leaves lying when
    // on foot (4.9 opened a run against 8.3 in the graveyard), as people do not.
    expect(gain).toBeLessThanOrEqual(25);
    expect(rides.length).toBeGreaterThan(runs.length * 0.7);
  });
});
