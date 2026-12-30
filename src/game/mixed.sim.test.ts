/**
 * Everything at once: runs with a banner of any rank, any hero, equipment, a tamed giant, a rival, the
 * generals, the rifts, sometimes endless and sometimes up the tower. Nobody looks at who wins; what counts
 * is that nothing breaks (sim/sound.ts looks once a second). Part of `npm run sim`.
 */
import { afterAll, expect, it } from "vitest";
import { rollAffixes } from "../content/affixes";
import { GEAR_IDS, type Quality } from "../content/gear";
import { HERO_IDS } from "../content/heroes";
import { MOUNT_IDS } from "../content/mounts";
import { MAX_RANK } from "../content/ranks";
import { RIVAL, type Rival } from "../content/rivals";
import { STAGE_IDS } from "../content/stages";
import { seededRng } from "../util/rng";
import { SimPool, type PlayJob } from "./sim/pool";

// The sim runs under Node.
declare const process: { env: Record<string, string | undefined> };
process.env.SIM_STRICT = "1";

const RUNS = Number(process.env.N ?? 90);
const ARMS: Rival["arms"] = ["fireball", "whirl", "chain"];
const pool = new SimPool();

function mix(seed: number): PlayJob {
  const rng = seededRng(seed * 7919);
  const one = <T>(of: readonly T[]) => of[Math.floor(rng() * of.length)];
  const hero = one(HERO_IDS);
  // (Nobody becomes one without having taken a weapon.)
  const level = 1 + Math.floor(rng() * RIVAL.top);
  const arms = ARMS.slice(0, Math.min(level, RIVAL.takes));
  const rival: Rival = { enemy: "skeleton", given: 1, level, arms, hero, felled: level };
  const stage = one(STAGE_IDS);
  const climbs = stage === "citadel" && rng() < 0.5;
  return {
    picks: one(["royal", "maxed", "army", "solo", "seasoned", "wild"] as const),
    seed,
    hero,
    stage,
    rank: Math.floor(rng() * (MAX_RANK + 1)),
    endless: !climbs && rng() < 0.4,
    towerAt: climbs ? 200 + rng() * 300 : undefined,
    generals: true,
    rifts: true,
    gear: [0, 1, 2].map(() => {
      const quality = Math.floor(rng() * 4) as Quality;
      return { id: one(GEAR_IDS), quality, affixes: rollAffixes(quality, rng) };
    }),
    rival: rng() < 0.6 ? rival : undefined,
    steed: rng() < 0.7 ? { id: one(MOUNT_IDS), level: 1 + Math.floor(rng() * 5) } : undefined,
  };
}

afterAll(() => pool.close());

it("nothing breaks with everything at once", { timeout: 1_800_000 }, async () => {
  const jobs = Array.from({ length: RUNS }, (_, k) => mix(k + 1));
  const broken: string[] = [];
  const results = await Promise.all(
    jobs.map(async (job) => {
      try {
        return await pool.play(job);
      } catch (error) {
        broken.push(`${JSON.stringify(job)}\n  ${String(error).split("\n")[0]}`);
        return null;
      }
    }),
  );
  const ends = new Map<string, number>();
  for (const r of results) if (r) ends.set(r.end, (ends.get(r.end) ?? 0) + 1);
  console.info([...ends].map(([end, n]) => `${end} ${n}`).join(", "));
  if (broken.length > 0) console.info(broken.join("\n"));
  expect(broken).toEqual([]);
});
