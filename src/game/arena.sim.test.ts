/**
 * 鏡中擂台: how far each hero gets in the ring, what every round costs, and what the vows and a champion
 * with a name are worth. Part of `npm run sim`; run it after changing content/arena.ts.
 */
import { afterAll, describe, expect, it } from "vitest";
import { ARENA, CHAMPION, VOW_IDS, type Champion, type VowId } from "../content/arena";
import { HERO_IDS, type HeroId } from "../content/heroes";
import { SimPool, type PlayJob } from "./sim/pool";
import type { Picks, RunResult } from "./sim/run";

// N=6 for a tuning run, HERO=paladin for one of them, CAMP=royal for another camp, FOES=1 lists what every
// opponent cost. The sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

const seeds = (n: number) => Array.from({ length: Number(process.env.N ?? n) }, (_, k) => k + 1);
const HEROES = HERO_IDS.filter((id) => !process.env.HERO || process.env.HERO.split(",").includes(id));
const CAMP = (process.env.CAMP ?? "veteran") as Picks;
/** Too few runs for the bands to mean anything. */
const TUNING = process.env.N !== undefined || process.env.HERO !== undefined || CAMP !== "veteran";

const pool = new SimPool();
const lines: string[] = [];
const mean = (of: readonly number[]) => of.reduce((sum, v) => sum + v, 0) / Math.max(1, of.length);
const wins = (runs: readonly RunResult[]) => runs.filter((r) => r.won).length;
const rate = (runs: readonly RunResult[]) => wins(runs) / Math.max(1, runs.length);

afterAll(async () => {
  await pool.close();
  console.info(lines.join("\n"));
});

const play = (n: number, hero: HeroId, vows: readonly VowId[] = [], champion: Champion | null = null) =>
  pool.playAll(seeds(n).map((seed): PlayJob => ({ picks: CAMP, seed, hero, arena: { vows, champion } })));

const everybody = async (n: number, vows: readonly VowId[] = [], champion: Champion | null = null) =>
  (await Promise.all(HEROES.map((hero) => play(n, hero, vows, champion)))).flat();

/** Everybody against a champion who has won so often. */
const met = async (held: number) => {
  const champion: Champion = { hero: "paladin", arms: ["holy", "fireball", "lance", "quake"], held };
  return { held, runs: await everybody(12, [], champion) };
};

const told = (runs: readonly RunResult[]) => {
  const rounds = runs.map((r) => r.report.arena!.rounds);
  const at = Array.from({ length: ARENA.rounds + 1 }, (_, n) => rounds.filter((r) => r === n).length);
  return (
    `won ${wins(runs)}/${runs.length}, ${mean(rounds).toFixed(1)} rounds [${at.join(" ")}], ` +
    `${mean(runs.map((r) => r.seconds)).toFixed(0)} s, level ${mean(runs.map((r) => r.level)).toFixed(0)}, ` +
    `${mean(runs.map((r) => r.report.arena!.cheers)).toFixed(1)} cheers`
  );
};

/** What each round was like over all `runs` that came to it. */
function byRound(runs: readonly RunResult[]): string[] {
  return Array.from({ length: ARENA.rounds }, (_, n) => {
    const all = runs.flatMap((r) => r.rounds.slice(n, n + 1));
    if (all.length === 0) return `   round ${n + 1}: nobody`;
    const fell = all.filter((r) => !r.won).length;
    return (
      `   round ${n + 1}: ${all.length} came, ${fell} fell; ${mean(all.map((r) => r.seconds)).toFixed(0)} s, ` +
      `${(100 * mean(all.map((r) => r.lost))).toFixed(0)}% HP lost, level ${mean(all.map((r) => r.level)).toFixed(0)}, ` +
      `cheers ${mean(all.map((r) => r.cheers)).toFixed(1)}, boos ${mean(all.map((r) => r.boos)).toFixed(1)}`
    );
  });
}

/** What everybody who came out of the mirror cost, the most frequent first. */
function byFoe(runs: readonly RunResult[]): string[] {
  const foes = new Map<string, { n: number; lost: number; fell: number; seconds: number }>();
  for (const r of runs.flatMap((run) => run.rounds)) {
    const key = r.foes.join("+");
    const was = foes.get(key) ?? { n: 0, lost: 0, fell: 0, seconds: 0 };
    foes.set(key, {
      n: was.n + 1,
      lost: was.lost + r.lost,
      fell: was.fell + (r.won ? 0 : 1),
      seconds: was.seconds + r.seconds,
    });
  }
  return [...foes]
    .toSorted((a, b) => b[1].n - a[1].n)
    .map(
      ([key, f]) =>
        `   ${key}: ${f.n}, ${f.fell} fell, ${((100 * f.lost) / f.n).toFixed(0)}% HP, ${(f.seconds / f.n).toFixed(0)} s`,
    );
}

describe("鏡中擂台", () => {
  it("can be won by every hero, and lost", { timeout: 1_800_000 }, async () => {
    const all: RunResult[] = [];
    for (const { hero, runs } of await Promise.all(
      HEROES.map(async (id) => ({ hero: id, runs: await play(30, id) })),
    )) {
      all.push(...runs);
      lines.push(`${hero}: ${told(runs)}`);
      if (TUNING) continue;
      expect(rate(runs)).toBeGreaterThan(0.12);
      expect(rate(runs)).toBeLessThan(0.9);
    }
    lines.push(`all: ${told(all)}`, ...byRound(all));
    if (process.env.FOES) lines.push(...byFoe(all));
    expect(wins(all)).toBeGreaterThan(0);
    if (TUNING) return;
    expect(rate(all)).toBeGreaterThan(0.32);
    expect(rate(all)).toBeLessThan(0.55);
    // Nobody is stuck in there with somebody who cannot be beaten.
    expect(Math.max(...all.flatMap((r) => r.rounds.map(({ seconds }) => seconds)))).toBeLessThan(240);
  });

  it("asks something of whoever takes a vow, but not the impossible", { timeout: 1_800_000 }, async () => {
    const plain = await everybody(12);
    lines.push(`no vow: ${told(plain)}`);
    for (const { vow, runs } of await Promise.all(
      VOW_IDS.map(async (id) => ({ vow: id, runs: await everybody(12, [id]) })),
    )) {
      lines.push(`${vow}: ${told(runs)}`);
      if (TUNING) continue;
      expect(rate(runs)).toBeGreaterThan(0.08);
      expect(rate(runs)).toBeLessThan(rate(plain) + 0.08);
    }
  });

  it("is held by somebody who can be beaten, however often he has won", { timeout: 1_800_000 }, async () => {
    for (const { held, runs } of await Promise.all([met(0), met(CHAMPION.most)])) {
      const came = runs.filter((r) => r.report.arena!.challenged);
      lines.push(`champion, held ${held}: ${told(runs)}; ${wins(came)} of ${came.length} beat him`);
      if (TUNING) continue;
      expect(rate(came)).toBeGreaterThan(0.2);
    }
  });
});
