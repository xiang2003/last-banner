/**
 * 英雄外傳: how a bot gets through each hero's own story. Part of `npm run sim`; run it after changing
 * content/tales.ts.
 */
import { afterAll, describe, expect, it } from "vitest";
import { HERO_IDS, type HeroId } from "../content/heroes";
import { TALES } from "../content/tales";
import { playTale, type TaleResult } from "./sim/tale";

// N=2 for a tuning run (seeds per hero), HERO=paladin,lich.
declare const process: { env: Record<string, string | undefined> };

const { env } = process;
const SEEDS = Array.from({ length: Number(env.N ?? 4) }, (_, k) => k + 1);
const HEROES = HERO_IDS.filter((id) => !env.HERO || env.HERO.split(",").includes(id));
const lines: string[] = [];
const mean = (of: readonly number[]) => of.reduce((sum, v) => sum + v, 0) / Math.max(1, of.length);

function told(id: HeroId, runs: readonly TaleResult[]): string {
  const medals = runs.map((r) => (r.won ? r.medals : "-")).join("");
  const scores = runs.map((r) => r.score).join("/");
  const parts = [
    `${TALES[id].name}　${id}`.padEnd(18),
    `medals ${medals}`,
    `score ${scores}`,
    `${mean(runs.map((r) => r.seconds)).toFixed(0)} s`,
    `life ${(100 * mean(runs.map((r) => r.life))).toFixed(0)}%`,
    `kills ${mean(runs.map((r) => r.kills)).toFixed(0)}`,
    `crowd ${mean(runs.map((r) => r.crowd)).toFixed(0)}`,
  ];
  return parts.join(" | ");
}

afterAll(() => console.info(lines.join("\n")));

describe("英雄外傳", () => {
  it.each(HEROES)("the story of %s can be told to its end", { timeout: 600_000 }, (id) => {
    const runs = SEEDS.map((seed) => playTale(id, seed));
    lines.push(told(id, runs));
    expect(runs.every((r) => r.seconds < TALES[id].seconds + 11)).toBe(true);
  });
});
