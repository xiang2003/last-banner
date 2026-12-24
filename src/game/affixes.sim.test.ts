/**
 * 詞墜: what the lines on a full set of legendary equipment are worth. The best camp there is, once with
 * lines as they fall and once with lines a player has had reforged until all of them are about one skill,
 * against the same pieces without any, under the fifth rank and the last. Part of `npm run sim`; run it
 * after changing the numbers in content/affixes.ts.
 */
import { afterAll, expect, it } from "vitest";
import { rollAffixes, type Affix } from "../content/affixes";
import type { WornGear } from "../content/gear";
import { MAX_RANK, PLAIN_RANKS } from "../content/ranks";
import type { StageId } from "../content/stages";
import { seededRng } from "../util/rng";
import { SimPool } from "./sim/pool";
import type { RunResult } from "./sim/run";

// N=20 for a tuning run. The sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

const SEEDS = Array.from({ length: Number(process.env.N ?? 40) }, (_, k) => k + 1);
const FIELDS: readonly StageId[] = ["graveyard", "heaven"];
const RANKS = [PLAIN_RANKS, MAX_RANK];
const PIECES = ["charge", "phoenix", "echo"] as const;

const plain = (): WornGear[] => PIECES.map((id) => ({ id, quality: 3 }));

const asTheyFall = (seed: number): WornGear[] => {
  const rng = seededRng(seed * 7919);
  return PIECES.map((id) => ({ id, quality: 3, affixes: rollAffixes(3, rng) }));
};

/** (The commander's own weapon, and what helps it most.) */
const CHOSEN: readonly (readonly Affix[])[] = [
  [
    { kind: "stat", id: "power", value: 11 },
    { kind: "skill", id: "might", weapon: "whirl", value: 30 },
    { kind: "bond", synergy: "kingdom" },
    { kind: "turn", id: "storm", weapon: "whirl" },
  ],
  [
    { kind: "stat", id: "life", value: 17 },
    { kind: "skill", id: "swift", weapon: "whirl", value: 15 },
    { kind: "quirk", id: "renew", value: 5 },
    { kind: "turn", id: "legion", weapon: "whirl" },
  ],
  [
    { kind: "stat", id: "haste", value: 8 },
    { kind: "skill", id: "wide", weapon: "whirl", value: 16 },
    { kind: "bond", synergy: "guardian" },
    { kind: "turn", id: "blaze", weapon: "whirl" },
  ],
];
const reforged = (): WornGear[] => PIECES.map((id, k) => ({ id, quality: 3, affixes: CHOSEN[k] }));

const SETS = { plain, asTheyFall, reforged };
type SetId = keyof typeof SETS;

const pool = new SimPool();
const lines: string[] = [];
const wins = (runs: RunResult[]) => (100 * runs.filter((r) => r.won).length) / runs.length;
const median = (runs: RunResult[]) => runs.map((r) => r.seconds).toSorted((a, b) => a - b)[runs.length >> 1];

const play = (set: SetId, stage: StageId, rank: number) =>
  pool.playAll(
    SEEDS.map((seed) => ({
      picks: "royal" as const,
      seed,
      stage,
      rank,
      gear: SETS[set](seed),
      steed: { id: "armoredGiant" as const, level: 3 },
    })),
  );

afterAll(async () => {
  await pool.close();
  console.info(lines.join("\n"));
});

it("lines help, reforged ones more, and the last banner stays hard", { timeout: 1_800_000 }, async () => {
  const sets = Object.keys(SETS) as SetId[];
  const all = await Promise.all(
    sets.map((set) =>
      Promise.all(FIELDS.flatMap((stage) => RANKS.map(async (rank) => await play(set, stage, rank)))),
    ),
  );
  const fields = FIELDS.flatMap((stage) => RANKS.map((rank) => `${stage} ${rank}`));
  const mean = all.map((runs) => runs.reduce((sum, r) => sum + wins(r), 0) / runs.length);
  all.forEach((runs, k) => {
    const each = runs.map((r, f) => `${fields[f]}: ${wins(r).toFixed(0)}% (${median(r)}s)`);
    lines.push(`${sets[k]}: ${each.join(", ")}; mean ${mean[k].toFixed(0)}%`);
  });
  const [bare, fallen, chosen] = mean;
  expect(fallen).toBeGreaterThan(bare);
  expect(chosen).toBeGreaterThan(bare);
  // The hardest there is, with the best there is.
  expect(wins(all[2].at(-1)!)).toBeLessThan(80);
});
