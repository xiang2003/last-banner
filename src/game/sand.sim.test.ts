/**
 * 沙盤推演: how far each kind of player gets, with every hero and at every grade. Part of `npm run sim`; run it
 * after changing content/sand.ts, or what a soldier is worth.
 */
import { writeFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { HERO_IDS, type HeroId } from "../content/heroes";
import { landOf, SAND, SAND_GRADES } from "../content/sand";
import { STAGE_IDS, type StageId } from "../content/stages";
import type { SandKind } from "./sand/sandBot";
import { playSand, type SandResult } from "./sim/sand";

// N=2 for a tuning run (seeds per hero), GRADE=1 for one grade, HERO=paladin, PLAYER=hasty, LANDS=a,b,c,
// SEED=100 to begin with another seed, SAND_OUT=file to have it in a file as well.
declare const process: { env: Record<string, string | undefined> };

const { env } = process;
const FIRST = Number(env.SEED ?? 1);
const SEEDS = Array.from({ length: Number(env.N ?? 4) }, (_, k) => k + FIRST);
const HEROES = HERO_IDS.filter((id) => !env.HERO || env.HERO.split(",").includes(id));
const GRADES = SAND_GRADES.map((_, k) => k).filter(
  (k) => !env.GRADE || env.GRADE.split(",").includes(String(k)),
);
const PLAYER = (env.PLAYER ?? "plain") as SandKind;
const LANDS = env.LANDS?.split(",") as StageId[] | undefined;
/** So far apart are the seeds of one hero and the next. */
const APART = 1009;
const TUNING = ["N", "GRADE", "HERO", "PLAYER", "LANDS", "SEED"].some((name) => env[name] !== undefined);

const lines: string[] = [];
const mean = (of: readonly number[]) => of.reduce((sum, v) => sum + v, 0) / Math.max(1, of.length);
const percent = (v: number) => `${Math.round(100 * v)}%`;

function told(name: string, runs: readonly SandResult[]): string {
  const broken = Array.from({ length: SAND.waves + 1 }, (_, k) => runs.filter((r) => r.broken === k).length);
  return (
    `${name.padEnd(12)} won ${percent(mean(runs.map((r) => Number(r.won)))).padStart(4)}, broken ` +
    `${mean(runs.map((r) => r.broken)).toFixed(1)} [${broken.join(" ")}], again ` +
    `${mean(runs.map((r) => r.retries)).toFixed(1)}, ${mean(runs.map((r) => r.seconds)).toFixed(0)} s, stars ` +
    `${mean(runs.map((r) => r.lineup.reduce((s, p) => s + p.star, 0))).toFixed(1)}, own ` +
    percent(mean(runs.map((r) => r.own)))
  );
}

/** What each formation costs: how long it takes, what the hero loses, who falls, and how often it holds. */
function byWave(runs: readonly SandResult[]): string {
  const rows = Array.from({ length: SAND.waves }, (_, k) => {
    const of = runs.flatMap((r) => r.waves.filter((w) => w.wave === k + 1));
    if (of.length === 0) return "";
    return (
      `   ${String(k + 1).padStart(2)}: lost ${percent(1 - mean(of.map((w) => Number(w.won))))}`.padEnd(18) +
      `${mean(of.map((w) => w.seconds)).toFixed(0)} s (most ${Math.max(...of.map((w) => w.seconds)).toFixed(0)}), ` +
      `life −${percent(mean(of.map((w) => w.lost)))} (${(["contact", "hazard", "burn"] as const)
        .map((kind) => Math.round(100 * mean(of.map((w) => w.taken[kind]))))
        .join("/")}), fell ${mean(of.map((w) => w.fell)).toFixed(1)} of ` +
      `${mean(of.map((w) => w.stood)).toFixed(1)}, tent ${mean(of.map((w) => w.level)).toFixed(1)}, gold ` +
      `${mean(of.map((w) => w.gold)).toFixed(1)}`
    );
  });
  return rows.filter(Boolean).join("\n");
}

afterAll(() => {
  const text = lines.join("\n");
  console.info(text);
  if (env.SAND_OUT) writeFileSync(env.SAND_OUT, `${text}\n`);
});

/** How often each land's people held their own, in the first three formations, the next three, and the last four. */
function byLand(runs: readonly SandResult[]): string {
  const fought = runs.flatMap(({ lands, waves }) =>
    waves.map((w) => ({ ...w, land: landOf({ grade: 0, lands: [lands[0], lands[1], lands[2]] }, w.wave) })),
  );
  const share = (of: typeof fought) =>
    of.length === 0 ? "   –" : percent(1 - mean(of.map((w) => Number(w.won)))).padStart(4);
  return STAGE_IDS.map((land) => {
    const own = fought.filter((w) => w.land === land);
    const part = (from: number, to: number) => share(own.filter(({ wave }) => wave >= from && wave <= to));
    return `   ${land.padEnd(10)} lost ${part(1, 3)} ${part(4, 6)} ${part(7, 9)}, the last ${part(10, 10)}`;
  }).join("\n");
}

describe("沙盤推演", () => {
  it.each(GRADES)("grade %i is as hard as it says", { timeout: 1_800_000 }, (grade) => {
    const by = new Map<HeroId, SandResult[]>();
    for (const hero of HEROES)
      by.set(
        hero,
        // (Each hero draws lands of their own: whose people come makes more of a difference than who sits there.)
        SEEDS.map((seed) => playSand(hero, grade, seed + HERO_IDS.indexOf(hero) * APART, PLAYER, LANDS)),
      );
    const all = [...by.values()].flat();
    lines.push(`${SAND_GRADES[grade].name}（${PLAYER}）`, told("all", all));
    if (HEROES.length > 1) for (const [hero, runs] of by) lines.push(told(hero, runs));
    lines.push(byWave(all), byLand(all));
    if (TUNING) return;
    const rate = mean(all.map((r) => Number(r.won)));
    const [low, high] = [
      [0.8, 1],
      [0.33, 0.72],
      [0.02, 0.3],
    ][grade];
    expect(rate).toBeGreaterThanOrEqual(low);
    expect(rate).toBeLessThanOrEqual(high);
  });
});
