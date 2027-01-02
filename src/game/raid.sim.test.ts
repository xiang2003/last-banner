/**
 * 夜襲營地: how a night goes at every grade, with a camp as far as a player has it by then, and with every
 * hero. Part of `npm run sim`; run it after changing content/raid.ts.
 */
import { writeFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { HERO_IDS } from "../content/heroes";
import { RAID, RAID_GRADES } from "../content/raid";
import type { StageId } from "../content/stages";
import { playRaid, type CampKind, type RaidResult } from "./sim/raid";

// N=2 for a tuning run (seeds per hero), GRADE=1 for one grade, CAMP=young|grown|full, HERO=paladin,
// LANDS=a,b,c, SEED=100 to begin with another seed, STILL=1 for a hero who only stands by the fire,
// RAID_OUT=file to have it in a file as well.
declare const process: { env: Record<string, string | undefined> };

const { env } = process;
const FIRST = Number(env.SEED ?? 1);
const SEEDS = Array.from({ length: Number(env.N ?? 2) }, (_, k) => k + FIRST);
const HEROES = HERO_IDS.filter((id) => !env.HERO || env.HERO.split(",").includes(id));
const GRADES = RAID_GRADES.map((_, k) => k).filter(
  (k) => !env.GRADE || env.GRADE.split(",").includes(String(k)),
);
const CAMP: readonly CampKind[] = ["young", "grown", "full"];
const LANDS = env.LANDS?.split(",") as StageId[] | undefined;
/** So far apart are the seeds of one hero and the next. */
const APART = 1009;
const TUNING = ["N", "GRADE", "CAMP", "HERO", "LANDS", "SEED", "STILL"].some(
  (name) => env[name] !== undefined,
);

const lines: string[] = [];
const mean = (of: readonly number[]) => of.reduce((sum, v) => sum + v, 0) / Math.max(1, of.length);
const percent = (v: number) => `${Math.round(100 * v)}%`;
const over = <T>(runs: readonly T[], of: (r: T) => number) => mean(runs.map(of));

function told(name: string, runs: readonly RaidResult[]): string {
  const { own, army, posts, guards } = {
    own: over(runs, (r) => r.shares.own),
    army: over(runs, (r) => r.shares.army),
    posts: over(runs, (r) => r.shares.posts),
    guards: over(runs, (r) => r.shares.guards),
  };
  return (
    `${name.padEnd(12)} won ${percent(over(runs, (r) => Number(r.won))).padStart(4)}, stood ` +
    `${over(runs, (r) => r.stood.length).toFixed(1)}, fire ${percent(over(runs, (r) => r.fire))}, carried ` +
    `${over(runs, (r) => r.carried).toFixed(1)}, level ${over(runs, (r) => r.level).toFixed(0)}, kills ` +
    `${over(runs, (r) => r.kills).toFixed(0)}, crowd ${over(runs, (r) => r.crowd).toFixed(0)}, ` +
    `${over(runs, (r) => r.seconds).toFixed(0)} s, dealt ${[own, army, posts, guards].map(percent).join("/")}, taken ` +
    (["contact", "hazard", "burn"] as const).map((k) => over(runs, (r) => r.taken[k]).toFixed(1)).join("/")
  );
}

/** What each place, and each of the heroes round the fire, deals of it all when they are there. */
function byWhom(runs: readonly RaidResult[]): string {
  const ids = [...new Set(runs.flatMap((r) => Object.keys(r.by)))];
  const share = (id: string) =>
    over(
      runs.filter((r) => id in r.by),
      (r) => r.by[id],
    );
  return `   ${ids
    .toSorted((a, b) => share(b) - share(a))
    .map((id) => `${id} ${(100 * share(id)).toFixed(1)}`)
    .join(", ")}`;
}

function byWatch(runs: readonly RaidResult[]): string {
  return Array.from({ length: RAID.watches }, (_, k) => {
    const of = runs.flatMap(({ watches }) => watches.slice(k, k + 1));
    if (of.length === 0) return "";
    return (
      `   watch ${k + 1}: reached ${percent(of.length / runs.length)}, stood ${over(of, (w) => w.stood).toFixed(1)}, ` +
      `fire ${percent(over(of, (w) => w.fire))}, level ${over(of, (w) => w.level).toFixed(1)}, left ` +
      `${over(of, (w) => w.alive).toFixed(0)}, down ${over(of, (w) => w.downs).toFixed(1)}`
    );
  })
    .filter(Boolean)
    .join("\n");
}

afterAll(() => {
  const text = lines.join("\n");
  console.info(text);
  if (env.RAID_OUT) writeFileSync(env.RAID_OUT, `${text}\n`);
});

describe("夜襲營地", () => {
  for (const grade of GRADES) {
    const camp = (env.CAMP as CampKind | undefined) ?? CAMP[grade];
    it(`grade ${grade}, a ${camp} camp`, () => {
      const runs = HEROES.flatMap((hero) =>
        SEEDS.map((seed) =>
          playRaid(hero, grade, seed + HERO_IDS.indexOf(hero) * APART, camp, {
            lands: LANDS,
            still: env.STILL !== undefined,
          }),
        ),
      );
      lines.push(
        `\n${RAID_GRADES[grade].name}, ${camp}:`,
        ...HEROES.map((hero) =>
          told(
            hero,
            runs.filter((r) => r.hero === hero),
          ),
        ),
        told("all", runs),
        byWhom(runs),
        byWatch(runs),
      );
      expect(runs.length).toBe(HEROES.length * SEEDS.length);
      if (TUNING) return;
      expect(runs.every((r) => r.seconds < RAID.watches * RAID.watch + 10)).toBe(true);
      // (A bot's figures, with a camp as far as one has it by then: nearly every night, every other, one in three.)
      const [low, high] = [
        [0.75, 1],
        [0.3, 0.8],
        [0.1, 0.6],
      ][grade];
      const rate = mean(runs.map((r) => Number(r.won)));
      expect(rate).toBeGreaterThanOrEqual(low);
      expect(rate).toBeLessThanOrEqual(high);
    }, 600_000);
  }
});
