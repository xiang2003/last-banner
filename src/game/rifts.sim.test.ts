/**
 * What 異界裂縫 is worth: the same runs without and with it, on every stage with the camp that comes to it
 * and the generals. Part of `npm run sim`; run it after changing content/rifts.ts.
 */
import { afterAll, describe, expect, it } from "vitest";
import { RIFT, RIFT_IDS, RIFTS } from "../content/rifts";
import { STAGE_IDS, type StageId } from "../content/stages";
import type { RiftRecord } from "./rift/Rift";
import { SimPool } from "./sim/pool";
import type { Picks, RunResult } from "./sim/run";

// SIM_SEEDS=1,2,3 for a tuning run. The sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

const SEEDS = process.env.SIM_SEEDS?.split(",").map(Number) ?? Array.from({ length: 60 }, (_, k) => k + 1);
/**
 * Which world is behind the rift, and what it looks like there, hangs on the seed alone: every stage has its
 * own, or five stages would tell of the same few visits.
 */
const seedsOn = (stage: StageId) => SEEDS.map((seed) => seed + 1000 * STAGE_IDS.indexOf(stage));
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
const past: RiftRecord[] = [];

/** Share of the runs won, in points. */
const winRate = (runs: RunResult[]) => (100 * runs.filter((r) => r.won).length) / runs.length;
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

afterAll(async () => {
  await pool.close();
  console.info(lines.join("\n"));
});

describe("the worlds behind the rifts", () => {
  it.each(STAGE_IDS)(
    "are worth a visit without deciding the run: %s",
    { timeout: 1_800_000 },
    async (stage) => {
      const jobs = seedsOn(stage).map((seed) => ({ picks: CAMP[stage], seed, stage, generals: true }));
      const [without, runs] = await Promise.all([
        pool.playAll(jobs),
        pool.playAll(jobs.map((job) => ({ ...job, rifts: true }))),
      ]);
      const visits = runs.flatMap((r) => r.rifts);
      past.push(...visits);
      // Those who lived to see it open.
      const there = runs.filter((r) => r.seconds > RIFT.at - RIFT.jitter).length;
      const gain = winRate(runs) - winRate(without);
      lines.push(
        `${stage}: ${winRate(without).toFixed(0)}% → ${winRate(runs).toFixed(0)}% won, ` +
          `${visits.length} of ${there} runs went in, ${mean(visits.map((v) => v.stars)).toFixed(1)} stars each`,
      );
      // (Sixty runs tell to about ±9 points.)
      expect(gain).toBeGreaterThanOrEqual(-12);
      expect(gain).toBeLessThanOrEqual(20);
      // (In the abyss the bot has fire to run from all the way there, and often comes too late.)
      expect(visits.length).toBeGreaterThan(there * (stage === "abyss" ? 0.25 : 0.5));
    },
  );

  it("each have a star for whoever tries, and a third that has to be earned", () => {
    const all = RIFT_IDS.map((id) => {
      const visits = past.filter((v) => v.id === id);
      const stars = (n: number) => visits.filter((v) => v.stars >= n).length / visits.length;
      const scores = visits.map((v) => v.score).toSorted((a, b) => a - b);
      lines.push(
        `${RIFTS[id].name}: ${visits.length} visits, ${RIFTS[id].counts} ${scores[0]}–${scores.at(-1)}, ` +
          `half of them ${scores[visits.length >> 1]} or more; ` +
          `stars ${[1, 2, 3].map((n) => `${Math.round(100 * stars(n))}%`).join(" / ")}`,
      );
      return [1, 2, 3].map(stars);
    });
    // (All of them are told before any of them is judged.)
    for (const [one, two, three] of all) {
      expect(one).toBeGreaterThan(0.8);
      expect(two).toBeGreaterThan(0.3);
      expect(three).toBeGreaterThan(0.05);
      expect(three).toBeLessThan(0.6);
    }
  });
});
