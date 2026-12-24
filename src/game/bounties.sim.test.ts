/**
 * 懸賞: how often the bot, who does not know of them, does what each poster asks. The easy ones should be in
 * reach of most runs, the ones about somebody within reach at all, and the quick kill stay a feat.
 */
import { afterAll, expect, it } from "vitest";
import { FULL_CAMP, bountyOf, isMet, postersFor, type Tier } from "../content/bounties";
import type { StageId } from "../content/stages";
import { SimPool } from "./sim/pool";
import type { Picks } from "./sim/run";

const pool = new SimPool();
afterAll(() => pool.close());

const SEEDS = Array.from({ length: 40 }, (_, k) => k + 1);
const CAMPS: readonly { picks: Picks; stage: StageId }[] = [
  { picks: "army", stage: "graveyard" },
  { picks: "maxed", stage: "graveyard" },
  { picks: "maxed", stage: "abyss" },
  { picks: "royal", stage: "citadel" },
];

it("asks for things that a run can do", { timeout: 900_000 }, async () => {
  const played = await Promise.all(
    CAMPS.map(({ picks, stage }) =>
      pool.playAll(SEEDS.map((seed) => ({ picks, stage, seed, generals: true, rifts: true }))),
    ),
  );
  /** The share of a camp's runs that met `id`, for each of the camps. */
  const shares = (id: string) =>
    played.map((runs) => runs.filter((r) => isMet(bountyOf(id), r.report)).length / runs.length);
  const table = (tier: Tier, but: readonly string[] = []) =>
    postersFor(tier, FULL_CAMP)
      .filter((id) => !but.includes(id.split(":")[0]))
      .map((id) => ({ id, shares: shares(id) }));
  const print = (rows: ReturnType<typeof table>) =>
    rows.map((r) => `${r.id} ${r.shares.map((s) => Math.round(s * 100)).join("/")}`).join(", ");

  const easy = table(0);
  // (Nobody lost a banner in these runs, and only the commander led them, on three of the battlefields.)
  const about = table(1, ["banner", "hero"]);
  const swift = table(2).filter((r) => r.id.startsWith("swift"));
  console.info(
    `\neasy: ${print(easy)}\nabout: ${print(about)}\nswift: ${print(swift)}\nall: ${print([{ id: "all", shares: shares("all") }])}`,
  );

  // (Forty runs tell a share to within 8 points; the scarcest, two forms at the citadel, is 47 % of 400.)
  for (const { shares: s } of easy) expect(Math.min(...s)).toBeGreaterThanOrEqual(0.3);
  const fought = new Set(CAMPS.map((c) => `win:${c.stage}`));
  const seen = about.filter((r) => !r.id.startsWith("win") || fought.has(r.id));
  // Something about most of the names there are happens by itself now and then.
  expect(seen.filter((r) => Math.max(...r.shares) > 0).length / seen.length).toBeGreaterThan(0.6);
  for (const { shares: s } of swift) expect(Math.max(...s)).toBeLessThanOrEqual(0.7);
  expect(Math.max(...swift.map((r) => Math.max(...r.shares)))).toBeGreaterThan(0.05);
});
