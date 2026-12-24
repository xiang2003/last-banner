/**
 * 三十六計: what the strategist costs a run, and what seeing through him brings. The same seeds without him,
 * with a player who sees through nothing, and with one who sees through everything. A fool should pay for it but
 * not with the run, and a sage's bags should help him but not win it for him.
 */
import { afterAll, expect, it } from "vitest";
import { BAG_IDS, PLOY_IDS } from "../content/ploys";
import type { StageId } from "../content/stages";
import { SimPool, type PlayJob } from "./sim/pool";
import type { Picks, RunResult } from "./sim/run";

declare const process: { env: Record<string, string | undefined> };

const pool = new SimPool();
afterAll(() => pool.close());

const SEEDS = Array.from({ length: Number(process.env.N ?? 40) }, (_, k) => k + 1);
const FIELDS: readonly { picks: Picks; stage: StageId }[] = [
  { picks: "army", stage: "graveyard" },
  { picks: "maxed", stage: "abyss" },
  { picks: "royal", stage: "citadel" },
];
const WAYS: readonly PlayJob["ploys"][] = ["none", "fool", undefined, "sage"];

const wins = (runs: readonly RunResult[]) => runs.filter((r) => r.won).length;
const percent = (n: number, of: number) => Math.round((100 * n) / Math.max(1, of));

it("hurts who falls for it, and helps who does not", { timeout: 900_000 }, async () => {
  const played = await Promise.all(
    WAYS.map((ploys) =>
      Promise.all(
        FIELDS.map((field) => pool.playAll(SEEDS.map((seed): PlayJob => ({ ...field, seed, ploys })))),
      ),
    ),
  );
  const of = (way: PlayJob["ploys"]) => played[WAYS.indexOf(way)].flat();
  const total = SEEDS.length * FIELDS.length;
  /** How a kind of stratagem ended, in all runs of a way: seen through, fallen for, left alone. */
  const ends = (way: PlayJob["ploys"], id: string) => {
    const all = of(way)
      .flatMap((r) => r.report.ploys ?? [])
      .filter((p) => p.id === id);
    const n = (outcome: string) => all.filter((p) => p.outcome === outcome).length;
    return { times: all.length, seen: n("seen"), fallen: n("fallen"), ignored: n("ignored") };
  };
  const lines = WAYS.map((way, k) => {
    const all = of(way);
    const per = played[k].map((runs) => wins(runs)).join("+");
    const met = all.reduce((sum, r) => sum + (r.report.ploys?.length ?? 0), 0) / all.length;
    const seen = all.map((r) => (r.report.ploys ?? []).filter((p) => p.outcome === "seen").length);
    const least = (n: number) => percent(seen.filter((s) => s >= n).length, all.length);
    const kinds = PLOY_IDS.map((id) => {
      const e = ends(way, id);
      return `${id} ${e.seen}/${e.fallen}/${e.ignored}`;
    });
    const bags = BAG_IDS.map((id) => `${id} ${all.filter((r) => r.report.bags?.includes(id)).length}`);
    return (
      `${way ?? "half"}: wins ${per} = ${wins(all)}/${total}, ${met.toFixed(2)} a run, seen >=1 ${least(1)} % ` +
      `>=2 ${least(2)} % >=3 ${least(3)} %\n   ${kinds.join(", ")}\n   bags: ${bags.join(", ")}`
    );
  });
  console.info(`\n${lines.join("\n")}`);

  // The tells are true: who goes by them is seldom caught.
  const caught = PLOY_IDS.map((id) => ({ id, ...ends("sage", id) })).filter((e) => e.seen < e.times * 0.6);
  expect(caught).toEqual([]);
  // (120 runs tell a rate to within some 9 points.)
  const [none, fool, , sage] = WAYS.map((way) => wins(of(way)) / total);
  expect(fool).toBeGreaterThan(none - 0.15);
  expect(sage).toBeLessThan(none + 0.2);
  expect(sage).toBeGreaterThan(fool - 0.05);
});
