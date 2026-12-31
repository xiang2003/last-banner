/**
 * 遠征: how far a march gets, with the camps that set out on one, and what each kind of stop is worth. Part
 * of `npm run sim`; run it after changing content/march.ts.
 */
import { afterAll, describe, expect, it } from "vitest";
import { STOPS, type StopKind } from "../content/march";
import type { StageId } from "../content/stages";
import { SimPool, type PlayJob } from "./sim/pool";
import type { Picks, RunResult } from "./sim/run";

// N=20 for a tuning run. The sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

const SEEDS = Array.from({ length: Number(process.env.N ?? 60) }, (_, k) => k + 1);
/** Who sets out, and over which battlefields. */
const CAMPS: readonly { picks: Picks; over: readonly StageId[] }[] = [
  { picks: "veteran", over: ["graveyard", "abyss", "swamp"] },
  { picks: "conqueror", over: ["graveyard", "abyss", "swamp", "heaven"] },
  { picks: "royal", over: ["graveyard", "abyss", "swamp", "heaven", "citadel"] },
];
const LIKED: readonly StopKind[] = ["battle", "elite", "omen", "ploy", "duel", "rift", "camp", "chance"];

const pool = new SimPool();
const lines: string[] = [];
const winRate = (runs: readonly RunResult[]) => (100 * runs.filter((r) => r.won).length) / runs.length;
const mean = (of: readonly number[]) => of.reduce((sum, v) => sum + v, 0) / Math.max(1, of.length);
const told = (runs: readonly RunResult[]) =>
  `${winRate(runs).toFixed(0)}% won, ${mean(runs.map((r) => r.report.march!.stops)).toFixed(1)} stops, ` +
  `level ${mean(runs.map((r) => r.level)).toFixed(0)}, ${mean(runs.map((r) => r.chests)).toFixed(1)} chests, ` +
  `${mean(runs.map((r) => r.kills)).toFixed(0)} kills, ${mean(runs.map((r) => r.seconds)).toFixed(0)} s`;

afterAll(async () => {
  await pool.close();
  console.info(lines.join("\n"));
});

const play = (picks: Picks, over: readonly StageId[], likes?: readonly StopKind[]) =>
  pool.playAll(
    SEEDS.map((seed): PlayJob => ({ picks, seed, generals: true, rifts: true, march: { over, likes } })),
  );

describe("a march over the land", () => {
  it("can be won by whoever is let out on it, and lost", { timeout: 1_800_000 }, async () => {
    const all = await Promise.all(
      CAMPS.map(async ({ picks, over }) => {
        const [runs, field] = await Promise.all([
          play(picks, over),
          pool.playAll(
            SEEDS.map((seed): PlayJob => ({
              picks,
              seed,
              stage: over.at(-1),
              generals: true,
              rifts: true,
            })),
          ),
        ]);
        lines.push(`${picks}: ${told(runs)}`);
        lines.push(`   (on the last of those battlefields alone: ${winRate(field).toFixed(0)}% won)`);
        const died = runs.filter((r) => !r.won).map((r) => r.report.march!.stops + 1);
        lines.push(
          `   fell at stop ${died
            .toSorted((a, b) => a - b)
            .join(" ")
            .trim()}`,
        );
        const where = runs.filter((r) => !r.won).map((r) => STOPS[r.report.march!.path.at(-1)!.kind].name);
        const count = new Map<string, number>();
        for (const name of where) count.set(name, (count.get(name) ?? 0) + 1);
        lines.push(`   by kind: ${[...count].map(([name, n]) => `${name} ${n}`).join("、")}`);
        return winRate(runs);
      }),
    );
    for (const won of all) {
      expect(won).toBeGreaterThan(35);
      expect(won).toBeLessThan(97);
    }
  });

  it("is not decided by one kind of stop", { timeout: 1_800_000 }, async () => {
    const { picks, over } = CAMPS[2];
    const won = await Promise.all(
      LIKED.map(async (kind) => {
        const runs = await play(picks, over, [kind]);
        const times = mean(runs.map((r) => r.report.march!.path.filter((s) => s.kind === kind).length));
        lines.push(`goes for ${STOPS[kind].name} (${times.toFixed(1)} times): ${told(runs)}`);
        return winRate(runs);
      }),
    );
    expect(Math.max(...won) - Math.min(...won)).toBeLessThan(35);
  });
});
