/**
 * 換你當魔王: how often each kind of player brings the hero down, on every land and at every grade. Part of
 * `npm run sim`; run it after changing content/throne.ts.
 */
import { afterAll, describe, expect, it } from "vitest";
import { HERO_IDS, type HeroId } from "../content/heroes";
import { STAGE_IDS, type StageId } from "../content/stages";
import { CARD_IDS, CARDS, GRADES, THRONE } from "../content/throne";
import { SimPool, type PlayJob } from "./sim/pool";
import type { Picks, RunResult } from "./sim/run";
import type { Cunning } from "./throne/throneBot";

// N=2 for a tuning run (seeds per hero and land), GRADE=1 for one grade, LAND=abyss, HERO=paladin, PLAYER=hasty.
declare const process: { env: Record<string, string | undefined> };

const { env } = process;
const seeds = (n: number) => Array.from({ length: Number(env.N ?? n) }, (_, k) => k + 1);
const HEROES = HERO_IDS.filter((id) => !env.HERO || env.HERO.split(",").includes(id));
const LANDS = STAGE_IDS.filter((id) => !env.LAND || env.LAND.split(",").includes(id));
const LEVELS = GRADES.map((_, k) => k).filter((k) => !env.GRADE || env.GRADE.split(",").includes(String(k)));
const CAMP = (env.CAMP ?? "seasoned") as Picks;
/** Too few runs for the bands to mean anything. */
const TUNING = ["N", "HERO", "LAND", "GRADE", "PLAYER", "CAMP"].some((name) => env[name] !== undefined);

const pool = new SimPool();
const lines: string[] = [];
const mean = (of: readonly number[]) => of.reduce((sum, v) => sum + v, 0) / Math.max(1, of.length);
const rate = (runs: readonly RunResult[]) => mean(runs.map((r) => Number(r.won)));

afterAll(async () => {
  await pool.close();
  console.info(lines.join("\n"));
});

const nights = (
  n: number,
  player: Cunning,
  grade: number,
  heroes: readonly HeroId[],
  lands: readonly StageId[],
) =>
  pool.playAll(
    seeds(n).flatMap((seed) =>
      heroes.flatMap((hero, h) =>
        // (No two nights with the same deck.)
        lands.map((stage, l): PlayJob => ({
          picks: CAMP,
          seed: seed * 1000 + grade * 300 + h * 20 + l,
          hero,
          stage,
          throne: { grade, player },
        })),
      ),
    ),
  );

function told(runs: readonly RunResult[]): string {
  const ends = Array.from(
    { length: THRONE.watches },
    (_, w) => runs.filter((r) => r.won && r.report.throne!.watch === w).length,
  );
  const lost = runs.filter((r) => !r.won);
  return (
    `${(100 * rate(runs)).toFixed(0)}% of ${runs.length} [${ends.join(" ")}], level ` +
    `${mean(runs.map((r) => r.level)).toFixed(1)}, ${mean(runs.map((r) => r.kills)).toFixed(0)} kills, ` +
    `${mean(runs.map((r) => r.report.throne!.cards)).toFixed(0)} cards, HP left ` +
    `${(100 * mean(lost.map((r) => r.report.throne!.left))).toFixed(0)}%, army ` +
    `${mean(runs.map((r) => r.soldiers.split(" ").filter(Boolean).length)).toFixed(1)}`
  );
}

/** Who stood nearest when he fell, and what he had lost to bodies, blows and fire. */
function howItEnded(runs: readonly RunResult[]): string {
  const near = new Map<string, number>();
  for (const { end, won } of runs) if (won) near.set(end, (near.get(end) ?? 0) + 1);
  const part = (kind: keyof RunResult["taken"]) => mean(runs.map((r) => r.taken[kind])).toFixed(0);
  return (
    `   lost ${part("contact")} to bodies, ${part("hazard")} to blows, ${part("burn")} to fire; ` +
    `at ${mean(runs.filter((r) => r.won).map((r) => r.seconds)).toFixed(0)} s; ` +
    [...near]
      .toSorted((x, y) => y[1] - x[1])
      .map(([name, n]) => `${name} ${n}`)
      .join(", ")
  );
}

/** What each card has taken of all the HP that the heroes lost. */
function harmShares(runs: readonly RunResult[]): Map<string, number> {
  const all = new Map<string, number>();
  for (const { by: card, hp } of runs.flatMap((r) => r.report.throne!.harm))
    all.set(card, (all.get(card) ?? 0) + hp);
  const total = [...all.values()].reduce((sum, hp) => sum + hp, 0);
  return new Map([...all].toSorted((x, y) => y[1] - x[1]).map(([card, hp]) => [card, hp / total]));
}

function harms(runs: readonly RunResult[]): string {
  const total = runs.flatMap((r) => r.report.throne!.harm).reduce((sum, { hp }) => sum + hp, 0);
  const cards = runs.reduce((sum, r) => sum + r.report.throne!.cards, 0);
  const shares = [...harmShares(runs)].map(([card, share]) => `${card} ${(100 * share).toFixed(0)}%`);
  return `   by ${shares.join(", ")}; ${(total / Math.max(1, cards)).toFixed(1)} HP a card`;
}

/** The same by one of their traits. */
function by(runs: readonly RunResult[], key: (r: RunResult) => string): string[] {
  const names = [...new Set(runs.map(key))];
  return names.map((name) => `   ${name}: ${told(runs.filter((r) => key(r) === name))}`);
}

/** How often each of them should win, grade by grade: whoever does nothing sees the sun rise. */
const BANDS: Readonly<Record<Cunning, readonly (readonly [number, number])[]>> = {
  idle: [
    [0, 0],
    [0, 0],
    [0, 0],
  ],
  hasty: [
    [0.65, 0.95],
    [0.25, 0.55],
    [0.08, 0.35],
  ],
  cunning: [
    [0.88, 1],
    [0.65, 0.92],
    [0.35, 0.7],
  ],
};
/** Every land is about as hard to hold (at the middle grade), and nobody is much harder prey than the others. */
const LAND_BAND = [0.3, 0.85] as const;
const HERO_BAND = [0.25, 0.9] as const;

const outside = (name: string, runs: readonly RunResult[], [least, most]: readonly [number, number]) =>
  rate(runs) < least || rate(runs) > most
    ? [`${name}: ${(100 * rate(runs)).toFixed(0)}%, not ${100 * least} to ${100 * most}%`]
    : [];

/** All nights of a kind of player, grade by grade, and the lines about them. */
async function watched(player: Cunning) {
  const all = await Promise.all(
    LEVELS.map(async (grade) => ({
      grade,
      runs: await nights(player === "idle" ? 1 : 2, player, grade, HEROES, LANDS),
    })),
  );
  for (const { grade, runs } of all) {
    lines.push(`${player}, ${GRADES[grade].name}: ${told(runs)}`, howItEnded(runs), harms(runs));
    if (player !== "idle") lines.push(...by(runs, (r) => r.report.stage), ...by(runs, (r) => r.report.hero));
  }
  return {
    middle: all.filter(({ grade }) => grade === 1).flatMap(({ runs }) => runs),
    outside: all.flatMap(({ grade, runs }) =>
      outside(`${player}, ${GRADES[grade].name}`, runs, BANDS[player][grade]),
    ),
  };
}

const PLAYERS = (["idle", "hasty", "cunning"] as const).filter(
  (id) => !env.PLAYER || env.PLAYER.split(",").includes(id),
);
const TIME = { timeout: 1_800_000 };

describe("換你當魔王", () => {
  it.runIf(TUNING)("is tried out", TIME, async () => {
    expect(await Promise.all(PLAYERS.map((id) => watched(id)))).toHaveLength(PLAYERS.length);
  });

  it.skipIf(TUNING)("ends at sunrise when nobody is sent", TIME, async () => {
    expect((await watched("idle")).outside).toEqual([]);
  });

  it.skipIf(TUNING)(
    "is won as often as it should be, on every land and against everybody",
    TIME,
    async () => {
      const [hasty, cunning] = [await watched("hasty"), await watched("cunning")];
      expect([...hasty.outside, ...cunning.outside]).toEqual([]);
      const both = [...hasty.middle, ...cunning.middle];
      expect([
        ...LANDS.flatMap((id) =>
          outside(
            id,
            both.filter((r) => r.report.stage === id),
            LAND_BAND,
          ),
        ),
        ...HEROES.flatMap((id) =>
          outside(
            id,
            both.filter((r) => r.report.hero === id),
            HERO_BAND,
          ),
        ),
      ]).toEqual([]);
      // It is the horde that brings him down, not the traps; and no card is the only one worth playing.
      const share = harmShares(both);
      const troops = CARD_IDS.filter((id) => CARDS[id].band).reduce(
        (sum, id) => sum + (share.get(id) ?? 0),
        0,
      );
      expect(troops).toBeGreaterThan(0.38);
      expect(Math.max(...share.values())).toBeLessThan(0.25);
    },
  );
});
