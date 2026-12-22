// Throwaway measurement, to be deleted before the branch is merged: plays a grid of games and writes the
// results as JSON to $OUT (skipped without it).
// @ts-expect-error The project has no Node types.
import { writeFileSync } from "node:fs";
import { afterAll, expect, it } from "vitest";
import { HERO_IDS, type HeroId } from "../content/heroes";
import type { StageId } from "../content/stages";
import { SimPool, type PlayJob } from "./sim/pool";
import type { Picks } from "./sim/run";

declare const process: { env: Record<string, string | undefined> };
const env = process.env;
const pool = new SimPool();
afterAll(() => pool.close());

it.skipIf(!env.OUT)("measure", { timeout: 3_600_000 }, async () => {
  const heroes = (env.HEROES ? env.HEROES.split(",") : [...HERO_IDS]) as HeroId[];
  const [a, b] = (env.SEEDS ?? "1-20").split("-").map(Number);
  const picks = (env.PICKS ?? "army") as Picks;
  const stage = env.STAGE as StageId | undefined;
  const jobs: PlayJob[] = heroes.flatMap((hero) =>
    Array.from({ length: b - a + 1 }, (_, k) => ({
      picks,
      seed: a + k,
      hero,
      stage,
      endless: env.ENDLESS === "1",
    })),
  );
  const results = await pool.playAll(jobs);
  expect(results).toHaveLength(jobs.length);
  writeFileSync(env.OUT, JSON.stringify(jobs.map((j, k) => ({ ...j, ...results[k] }))));
});
