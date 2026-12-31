import { afterAll, describe, expect, it } from "vitest";
import { SCHOOL_IDS, SCHOOLS, type SchoolId } from "../content/schools";
import type { RunResult } from "./sim/run";
import { SimPool } from "./sim/pool";

declare const process: { env: Record<string, string | undefined> };

/**
 * Which schools, over how many seeds, and under which banner (SIM_SCHOOL=oath,mines SIM_SEEDS=60 SIM_RANK=2);
 * SIM_OWN=off leaves the hero's own way out (to try other numbers, see sim/tuning.ts).
 */
const SEEDS = Array.from({ length: Number(process.env.SIM_SEEDS ?? 60) }, (_, k) => k + 1);
const ONLY = new Set(process.env.SIM_SCHOOL?.split(","));
const RANK = Number(process.env.SIM_RANK ?? 0);
const OWN = process.env.SIM_OWN !== "off";

const share = (all: readonly RunResult[], of: (r: RunResult) => boolean) =>
  `${all.filter(of).length}/${all.length}`;
const mean = (all: readonly RunResult[], of: (r: RunResult) => number) =>
  (all.reduce((sum, r) => sum + of(r), 0) / all.length).toFixed(1);

const line = (all: readonly RunResult[]) =>
  `won ${share(all, (r) => r.won)}, ${mean(all, (r) => r.seconds / 60)} min, ${mean(all, (r) => r.kills)} kills`;

describe("流派 beside the hero's own way", () => {
  const pool = new SimPool();
  afterAll(() => pool.close());

  it.each(SCHOOL_IDS.filter((id) => ONLY.size === 0 || ONLY.has(id)))(
    "%s",
    async (school) => {
      const { hero, name } = SCHOOLS[school];
      const runs = (way?: SchoolId) =>
        pool.playAll(SEEDS.map((seed) => ({ picks: "army", seed, hero, school: way, rank: RANK })));
      const [own, other] = await Promise.all([OWN ? runs() : null, runs(school)]);
      console.info(`${name} (${hero}): ${own ? `own ${line(own)}; ` : ""}school ${line(other)}`);
      const rate = other.filter((r) => r.won).length / other.length;
      expect(rate).toBeGreaterThanOrEqual(0.2);
      expect(rate).toBeLessThanOrEqual(0.9);
    },
    1_200_000,
  );
});
