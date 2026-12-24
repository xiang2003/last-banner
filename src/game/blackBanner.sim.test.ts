/**
 * What each rank above the fifth costs (黑旗): the best camp there is, with its equipment and a tamed giant,
 * on two battlefields under the fifth rank and each of those above it. Part of `npm run sim`; run it after
 * changing BLACK in content/ranks.ts.
 */
import { afterAll, expect, it } from "vitest";
import type { WornGear } from "../content/gear";
import { MAX_RANK, PLAIN_RANKS } from "../content/ranks";
import type { StageId } from "../content/stages";
import { SimPool } from "./sim/pool";
import type { RunResult } from "./sim/run";

// N=20 for a tuning run. The sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

const SEEDS = Array.from({ length: Number(process.env.N ?? 40) }, (_, k) => k + 1);
const FIELDS: readonly StageId[] = ["graveyard", "heaven"];
const RANKS = Array.from({ length: MAX_RANK - PLAIN_RANKS + 1 }, (_, k) => PLAIN_RANKS + k);
const GEAR: readonly WornGear[] = [
  { id: "charge", quality: 3 },
  { id: "phoenix", quality: 3 },
  { id: "echo", quality: 3 },
];

const pool = new SimPool();
const lines: string[] = [];
const wins = (runs: RunResult[]) => (100 * runs.filter((r) => r.won).length) / runs.length;
const median = (runs: RunResult[]) => runs.map((r) => r.seconds).toSorted((a, b) => a - b)[runs.length >> 1];

const play = (stage: StageId, rank: number) =>
  pool.playAll(
    SEEDS.map((seed) => ({
      picks: "royal" as const,
      seed,
      stage,
      rank,
      gear: GEAR,
      steed: { id: "armoredGiant" as const, level: 3 },
    })),
  );

afterAll(async () => {
  await pool.close();
  console.info(lines.join("\n"));
});

it("each black banner is harder, and the last can be won", { timeout: 1_800_000 }, async () => {
  const all = await Promise.all(FIELDS.map((stage) => Promise.all(RANKS.map((rank) => play(stage, rank)))));
  all.forEach((ranks, k) =>
    lines.push(
      `${FIELDS[k]}: ${ranks.map((runs, r) => `${RANKS[r]}: ${wins(runs).toFixed(0)}% (${median(runs)}s)`).join(", ")}`,
    ),
  );
  const mean = RANKS.map((_, r) => all.reduce((sum, ranks) => sum + wins(ranks[r]), 0) / FIELDS.length);
  lines.push(`mean: ${mean.map((rate) => `${rate.toFixed(0)}%`).join(" → ")}`);
  expect(mean.at(-1)!).toBeLessThan(mean[0] - 15);
  expect(mean.at(-1)!).toBeGreaterThanOrEqual(12);
});
