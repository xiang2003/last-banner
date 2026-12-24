/**
 * 宿敵: what he costs a run, and how often he is beaten. The same seeds with nobody waiting there and with
 * a rival of the first, third and highest level. He should be a fair fight at first and a grim one later,
 * and never take more from a run than the reward is worth.
 */
import { afterAll, expect, it } from "vitest";
import { RIVAL, type Rival } from "../content/rivals";
import type { StageId } from "../content/stages";
import { SimPool, type PlayJob } from "./sim/pool";
import type { Picks, RunResult } from "./sim/run";

declare const process: { env: Record<string, string | undefined> };

const pool = new SimPool();
afterAll(() => pool.close());

const SEEDS = Array.from({ length: Number(process.env.N ?? 40) }, (_, k) => k + 1);
const FIELDS: readonly { picks: Picks; stage: StageId; rivals: readonly Rival["enemy"][] }[] = [
  { picks: "army", stage: "graveyard", rivals: ["skeleton", "boneArcher", "mourner", "boneRider"] },
  { picks: "maxed", stage: "abyss", rivals: ["imp", "legionary", "nightmareRider", "cultistSummoner"] },
  { picks: "royal", stage: "citadel", rivals: ["peasant", "crossbowman", "royalKnight", "armoredGiant"] },
];
const ARMS: readonly Rival["arms"][] = [
  ["fireball", "axe", "lance"],
  ["whirl", "frost", "quake"],
  ["chain", "poison", "holy"],
  ["arcane", "shield", "gale"],
  ["trail", "fireball", "chain"],
];
const LEVELS = [1, 3, RIVAL.top];

const wins = (runs: readonly RunResult[]) => runs.filter((r) => r.won).length;
const mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / all.length;
const middle = (all: readonly number[]) => all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)] ?? 0;

it("is a fair fight at first, and a grim one later", { timeout: 900_000 }, async () => {
  const lines: string[] = [];
  const beaten: number[][] = LEVELS.map(() => []);
  const cost: number[][] = LEVELS.map(() => []);
  await Promise.all(
    FIELDS.map(async ({ picks, stage, rivals }) => {
      const play = (rival?: (seed: number) => Rival) =>
        pool.playAll(SEEDS.map((seed): PlayJob => ({ picks, stage, seed, rival: rival?.(seed) })));
      const [plain, ...met] = await Promise.all([
        play(),
        ...LEVELS.map((level) =>
          play((seed) => ({
            enemy: rivals[seed % rivals.length],
            given: seed,
            level,
            arms: ARMS[seed % ARMS.length].slice(0, Math.min(level, RIVAL.takes)),
            hero: "commander",
            felled: level,
          })),
        ),
      ]);
      met.forEach((runs, k) => {
        const awake = runs.filter((r) => r.rival?.wokeAt != null);
        const fell = awake.filter((r) => r.rival?.beatenAt != null);
        const share = fell.length / Math.max(1, awake.length);
        beaten[k].push(share);
        cost[k].push((wins(plain) - wins(runs)) / SEEDS.length);
        const took = middle(fell.map((r) => r.rival!.beatenAt! - r.rival!.wokeAt!));
        lines.push(
          `${stage} Lv ${LEVELS[k]}: wins ${wins(plain)} -> ${wins(runs)} of ${SEEDS.length}, met ${awake.length} ` +
            `(at ${middle(awake.map((r) => r.rival!.wokeAt!))} s), beaten ${Math.round(share * 100)} % in ${took} s, ` +
            `fell to him ${runs.filter((r) => r.rival?.won).length}`,
        );
      });
    }),
  );
  console.info(`\n${lines.toSorted().join("\n")}`);
  expect(mean(beaten[0])).toBeGreaterThan(0.6);
  expect(mean(beaten[2])).toBeLessThan(mean(beaten[0]));
  expect(mean(beaten[2])).toBeGreaterThan(0.25);
  expect(mean(cost[0])).toBeLessThan(0.12);
});
