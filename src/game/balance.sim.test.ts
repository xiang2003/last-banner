/**
 * Balance simulation: plays whole runs headless with a simple bot and reports how they go.
 * Three runs per seed: one that keeps its recruits ("army"), one that disbands them at once
 * ("solo", same upgrades otherwise), and an army run with the camp's armory fully upgraded
 * ("maxed"; the bot never rerolls or banishes, so only the stat bonuses count). M4's goals: a decent
 * player can finish the graveyard (beat the Lich King at 10:00), it is not a walkover, and the army
 * still clearly matters. M10a's: the abyss is harder for a fresh camp, and a player whose camp has
 * grown can finish it, but not as a walkover. M10b's: once the abyss is cleared, the demon legion
 * joins the recruits ("demon": a maxed camp that builds around the demons); it is a new way to build
 * an army, not a must-pick: the graveyard stays in its band and neither stage gets much easier.
 * M12b's: the same for the lizardfolk once the swamp is cleared ("lizard", against the "veteran"
 * camp's free picks on the graveyard and the swamp). M12d's: the same for the heavenly host once the
 * gate of heaven is cleared ("celestial", against the "conqueror" camp's free picks on the graveyard
 * and the gate).
 * The citadel's: a camp that won the first four stages can finish it, and never more often than the
 * same camp finishes the gate of heaven ("royal"). Beyond it: a camp that won every land and builds around
 * the soldiers that the forest and the frost sent it ("wild", against its free picks, "seasoned", on the
 * graveyard and the citadel).
 * M11's: endless mode ("endless": a maxed camp that has won both stages, on the graveyard) reports how
 * long a run lasts; the goal is a median of 18–25 minutes, asserted once the mode is tuned.
 * The games run on worker threads (sim/pool.ts). Still minutes, so it is not part of `npm test`; run it with `npm run sim` after changing
 * anything in content/ (balance, enemies, stages, upgrades, army).
 */
import { afterAll, it, type ExpectStatic } from "vitest";
import { DEFAULT_HERO, HERO_IDS, HEROES, type HeroId } from "../content/heroes";
import { PLAIN_RANKS } from "../content/ranks";
import { LAST_STAGE, STAGE_IDS, type StageId } from "../content/stages";
import { LAWS, LAW_IDS } from "../content/tower";
import { SimPool, type PlayJob } from "./sim/pool";
import { BUILT_TYPES, type Picks, type RunResult } from "./sim/run";

// On foot: the bot never misses a giant to ride, people do. What a ride is worth has a test of its own
// (mounts.sim.test.ts). SIM_MOUNTS=all brings them in.
process.env.SIM_MOUNTS ??= "none";

// Tuning switches from the environment (SIM_ONLY=army, SIM_ONLY=heroes, SIM_ONLY=abyss, SIM_ONLY=demon,
// SIM_ONLY=lizard, SIM_ONLY=celestial, SIM_ONLY=citadel, SIM_ONLY=beyond (forest and frost), SIM_ONLY=ranks,
// SIM_ONLY=endless or SIM_ONLY=tower,
// SIM_HERO=paladin, SIM_ENTRY=720 (tower: the run's time at which it goes in),
// SIM_STAGE=abyss (ranks), SIM_RANK=3 (endless), SIM_SEEDS=1,2,3,
// SIM_WORKERS=n; and sim/run.ts's SIM_FACTION, SIM_TRACE); the sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

const pool = new SimPool();
afterAll(() => pool.close());

/** Seeds 1…n. */
const firstSeeds = (n: number) => Array.from({ length: n }, (_, k) => k + 1);
// Many seeds per comparison, now that the games run on every core: with few, a change that only
// reshuffles the drafts could swing a result past its band (decisions 42 and 50).
const SEEDS = firstSeeds(20);
// The commander's own runs: at a win rate near 40% the median falls between the wins (about 650 s)
// and the losses (300–450 s), so it takes many seeds to settle (decision 51).
const ARMY_SEEDS = firstSeeds(80);
const SWAMP_SEEDS = firstSeeds(120);
const ABYSS_SEEDS = firstSeeds(60);
// The hardest heroes win about 40%: over 20 seeds that is 30% or 50% as often as not.
const HERO_SEEDS = firstSeeds(60);
const RANK_SEEDS = firstSeeds(60);

/** Of the army runs, at least this share beat the Lich King… */
const ARMY_WIN_RATE: [number, number] = [0.3, 0.9];
/**
 * Every other hero (army picks, no camp) lands in this band. The banner hero, whose own weapons are weak,
 * wins a third of his runs on foot (over 120 seeds, with any one omen or none), as often as the commander
 * once there are giants to ride; over 60 seeds that is anything from 21% to 45%.
 */
const HERO_WIN_RATE: [number, number] = [0.2, 0.9];
/** A fully upgraded camp has outgrown the first stage (decision 96): the ranks make it hard again. */
const MAXED_WIN_RATE: [number, number] = [0.3, 1];
/** On the abyss, a maxed camp's army run wins in this band (and a fresh camp less than on the graveyard). */
const ABYSS_MAXED_WIN_RATE: [number, number] = [0.3, 0.9];
/**
 * On the swamp, a veteran camp wins in this band, and not clearly more often than the same camp on
 * the abyss (ORDER_SLACK).
 */
// A veteran camp wins about 35% here: with 20 seeds 0.3 was within sampling noise of the truth, so a
// change that only reshuffled the drafts could fail it (decision 42).
const SWAMP_WIN_RATE: [number, number] = [0.25, 0.9];
/**
 * A harder stage may win this share of the seeds more than the easier one before it and still pass.
 * A veteran camp wins the abyss and the swamp about equally often, so either can come out ahead by
 * chance (decision 42): over 120 runs each, two equal rates are 6.5 points apart by one standard
 * error, and every change to the rules reshuffles all the runs (decision 89).
 */
const ORDER_SLACK = 0.1;
/**
 * On the gate of heaven, a camp that has won the first three stages ("conqueror", free picks) wins
 * in this band, and not clearly more often than the same camp on the swamp
 * (ORDER_SLACK).
 */
// The floor is the swamp's: the same camp wins the swamp about a third of the time, and the last
// stage should be harder than that, not squeezed between 30% and the swamp's own rate (decision 52).
const HEAVEN_WIN_RATE: [number, number] = [0.25, 0.9];
/**
 * On the citadel, a camp that has won the first four stages ("royal", free picks) wins in this band
 * (the target is about 30%), and never more often than the same camp at the gate of heaven: the last
 * stage gets no slack.
 */
const CITADEL_WIN_RATE: [number, number] = [0.2, 0.9];
/**
 * In the two lands beyond the capital the same camp ("royal", and without the gear and the steed that people
 * have by then) wins in this band; neither is clearly easier than the one before it (ORDER_SLACK).
 */
const BEYOND_WIN_RATE: [number, number] = [0.15, 0.9];
/**
 * Built around demons, a maxed camp wins the graveyard in this band… (The abyss is hard for any build
 * that skips the commander's own kingdom: over 20 seeds the bot built around horde won 2, dwarf 0,
 * sylvan 7 and demon 2, against 8 for its free picks; so the abyss gets no floor.)
 * Like the same camps' free picks, the three builds have no ceiling on the first stage: they win nine
 * to ten in ten there, whatever the build (decision 105).
 */
const DEMON_WIN_RATE: [number, number] = [0.3, 1];
/** …and on neither stage wins far more often than the bot's free picks (share of the seeds; was 3 of 10). */
const DEMON_EXTRA_WINS = 0.3;
/** Built around the lizardfolk, a camp that cleared the swamp wins the graveyard in this band… */
const LIZARD_WIN_RATE: [number, number] = [0.3, 1];
/** …and on neither stage wins far more often than the veteran camp's free picks (share of the seeds). */
const LIZARD_EXTRA_WINS = 0.3;
/** Built around the heavenly host, a camp that won every stage wins the graveyard in this band… */
const CELESTIAL_WIN_RATE: [number, number] = [0.3, 1];
/** …and on neither stage wins far more often than the conqueror camp's free picks (share of the seeds). */
const CELESTIAL_EXTRA_WINS = 0.3;
/** Built around the soldiers that the forest and the frost send, a camp that won every land wins the graveyard in this band… */
const WILD_WIN_RATE: [number, number] = [0.3, 1];
/** …and on neither stage wins far more often than the same camp's free picks (share of the seeds). */
const WILD_EXTRA_WINS = 0.3;
/** Ranks are replays for a grown camp: a maxed one still beats the top rank in this band… */
const TOP_RANK_WIN_RATE: [number, number] = [0.2, 0.6];
/** …and a rank may win this share more than all the ones below it on average, by chance alone. */
const RANK_SLACK = 0.1;
/** …and the median army run reaches the Death Knight's minute at least. */
const ARMY_MEDIAN_MIN = 480;
/** The army matters: recruiting buys this much more time (median) than going solo. */
const ARMY_SURVIVAL_GAIN = 1.2;
/** Soldiers land at least this share of the kills (support whose main job is blocking). */
const ARMY_KILL_SHARE = 0.12;

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** SIM_SEEDS when set (a tuning run, which only reports), else `defaults`. */
function seedsOr(defaults: readonly number[]): readonly number[] {
  return process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : defaults;
}

/** One game's line in the report. */
function row(label: string, seed: number, r: RunResult, hurt = true, alive = true): string {
  const taken = `hurt ${Math.round(r.taken.contact)}/${Math.round(r.taken.hazard)}/${Math.round(r.taken.burn)}  `;
  return (
    `${label} seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  ` +
    `kills ${r.kills} (army ${r.armyKills})  ${hurt ? taken : ""}${alive ? `alive ${r.alive}  ` : ""}` +
    `[${r.weapons}] {${r.soldiers}}`
  );
}

/** Every pairing of `picks` (outer) and `seeds` (inner) on `stage`, as jobs. */
function grid(picks: readonly Picks[], seeds: readonly number[], stage?: StageId, hero?: HeroId): PlayJob[] {
  return picks.flatMap((p) => seeds.map((seed) => ({ picks: p, seed, stage, hero })));
}

const wins = (results: readonly RunResult[]) => results.filter((r) => r.won).length;
const times = (results: readonly RunResult[]) => results.map((r) => r.seconds);

it.concurrent(
  "a kiting player with an army can finish the stage, and the army matters",
  { timeout: 1_800_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY as
      Picks | "heroes" | "abyss" | "swamp" | "heaven" | "citadel" | "endless" | "ranks" | "tower" | undefined;
    if (
      only === "heroes" ||
      only === "abyss" ||
      only === "swamp" ||
      only === "demon" ||
      only === "lizard" ||
      only === "celestial" ||
      only === "wild" ||
      only === "heaven" ||
      only === "citadel" ||
      only === "veteran" ||
      only === "endless" ||
      only === "ranks" ||
      only === "tower" ||
      process.env.SIM_HERO
    )
      return;
    const seeds = seedsOr(ARMY_SEEDS);
    const kinds = (["army", "solo", "maxed"] as const).filter((p) => !only || only === p);
    const results = await pool.playAll(grid(kinds, seeds));
    const by = (p: (typeof kinds)[number]) =>
      results.slice(kinds.indexOf(p) * seeds.length).slice(0, seeds.length);
    const rows = results.map((r, k) => row(kinds[Math.floor(k / seeds.length)], seeds[k % seeds.length], r));
    const armyRuns = kinds.includes("army") ? by("army") : [];
    const kills = armyRuns.reduce((n, r) => n + r.kills, 0);
    const armyKills = armyRuns.reduce((n, r) => n + r.armyKills, 0);
    const of = (p: (typeof kinds)[number]) => (kinds.includes(p) ? by(p) : []);
    const army = median(times(of("army")));
    const solo = median(times(of("solo")));
    const winRate = wins(of("army")) / seeds.length;
    const maxedRate = wins(of("maxed")) / seeds.length;
    const share = armyKills / Math.max(1, kills);
    const summary =
      `median: army ${army}s, solo ${solo}s, maxed ${median(times(of("maxed")))}s; wins: army ${wins(of("army"))}/${seeds.length}, ` +
      `solo ${wins(of("solo"))}/${seeds.length}, maxed ${wins(of("maxed"))}/${seeds.length}; army kill share ${(share * 100).toFixed(0)}%`;
    console.info(["", ...rows, summary].join("\n"));
    // A partial run (SIM_ONLY / SIM_SEEDS, for tuning) only reports.
    if (only || process.env.SIM_SEEDS) return;
    expect(winRate).toBeGreaterThanOrEqual(ARMY_WIN_RATE[0]);
    expect(winRate).toBeLessThanOrEqual(ARMY_WIN_RATE[1]);
    expect(army).toBeGreaterThanOrEqual(ARMY_MEDIAN_MIN);
    expect(army).toBeGreaterThanOrEqual(Math.min(solo * ARMY_SURVIVAL_GAIN, 600));
    expect(share).toBeGreaterThanOrEqual(ARMY_KILL_SHARE);
    expect(maxedRate).toBeGreaterThanOrEqual(MAXED_WIN_RATE[0]);
    expect(maxedRate).toBeLessThanOrEqual(MAXED_WIN_RATE[1]);
  },
);

it.concurrent(
  "every other hero can finish the stage too, but not as a walkover",
  { timeout: 1_800_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only && only !== "heroes") return;
    const heroes = process.env.SIM_HERO
      ? [process.env.SIM_HERO as HeroId]
      : HERO_IDS.filter((id) => id !== DEFAULT_HERO);
    const seeds = seedsOr(HERO_SEEDS);
    const all = await Promise.all(heroes.map((id) => pool.playAll(grid(["army"], seeds, undefined, id))));
    const rates: [HeroId, number][] = [];
    heroes.forEach((id, h) => {
      const results = all[h];
      rates.push([id, wins(results) / seeds.length]);
      const rows = results.map((r, k) => row(id, seeds[k], r, true, false));
      console.info(
        [
          "",
          ...rows,
          `${HEROES[id].name}: median ${median(times(results))}s, wins ${wins(results)}/${seeds.length}`,
        ].join("\n"),
      );
    });
    if (process.env.SIM_SEEDS) return;
    for (const [id, rate] of rates) {
      // The hero's id rides along so a failure names it.
      expect({ id, inBand: rate >= HERO_WIN_RATE[0] && rate <= HERO_WIN_RATE[1] }).toEqual({
        id,
        inBand: true,
      });
    }
  },
);

it.concurrent(
  "the abyss is harder, and a grown camp can finish it but not as a walkover",
  { timeout: 1_800_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "abyss") return;
    const seeds = seedsOr(ABYSS_SEEDS);
    const n = seeds.length;
    const [graveyard, army, maxed] = await Promise.all([
      pool.playAll(grid(["army"], seeds)),
      pool.playAll(grid(["army"], seeds, "abyss")),
      pool.playAll(grid(["maxed"], seeds, "abyss")),
    ]);
    const rows = [
      ...army.map((r, k) => row("abyss army", seeds[k], r)),
      ...maxed.map((r, k) => row("abyss maxed", seeds[k], r)),
    ];
    console.info(
      [
        "",
        ...rows,
        `abyss median: army ${median(times(army))}s, maxed ${median(times(maxed))}s; wins: army ${wins(army)}/${n}, ` +
          `maxed ${wins(maxed)}/${n} (graveyard army ${wins(graveyard)}/${n})`,
      ].join("\n"),
    );
    if (process.env.SIM_SEEDS) return;
    const maxedRate = wins(maxed) / n;
    expect(maxedRate).toBeGreaterThanOrEqual(ABYSS_MAXED_WIN_RATE[0]);
    expect(maxedRate).toBeLessThanOrEqual(ABYSS_MAXED_WIN_RATE[1]);
    expect(wins(army)).toBeLessThan(wins(graveyard));
  },
);

it.concurrent(
  "the swamp is harder still, and a veteran camp can finish it but not as a walkover",
  { timeout: 1_800_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "swamp") return;
    const seeds = seedsOr(SWAMP_SEEDS);
    const n = seeds.length;
    const [abyss, swamp] = await Promise.all([
      process.env.SIM_SEEDS ? Promise.resolve([]) : pool.playAll(grid(["veteran"], seeds, "abyss")),
      pool.playAll(grid(["veteran"], seeds, "swamp")),
    ]);
    const rows = [
      ...abyss.map((r, k) => row("abyss veteran", seeds[k], r)),
      ...swamp.map((r, k) => row("swamp veteran", seeds[k], r)),
    ];
    console.info(
      [
        "",
        ...rows,
        `swamp median ${median(times(swamp))}s; wins ${wins(swamp)}/${n} (abyss ${wins(abyss)}/${n})`,
      ].join("\n"),
    );
    if (process.env.SIM_SEEDS) return;
    expect(wins(swamp) / n).toBeGreaterThanOrEqual(SWAMP_WIN_RATE[0]);
    expect(wins(swamp) / n).toBeLessThanOrEqual(SWAMP_WIN_RATE[1]);
    expect(wins(swamp)).toBeLessThanOrEqual(wins(abyss) + Math.round(ORDER_SLACK * n));
  },
);

it.concurrent(
  "the gate of heaven is the hardest, and a camp that won the first three can finish it",
  { timeout: 3_600_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "heaven") return;
    const seeds = seedsOr(SWAMP_SEEDS);
    const n = seeds.length;
    const [swamp, heaven] = await Promise.all([
      process.env.SIM_SEEDS ? Promise.resolve([]) : pool.playAll(grid(["conqueror"], seeds, "swamp")),
      pool.playAll(grid(["conqueror"], seeds, "heaven")),
    ]);
    const rows = [
      ...swamp.map((r, k) => row("swamp conqueror", seeds[k], r)),
      ...heaven.map((r, k) => row("heaven conqueror", seeds[k], r)),
    ];
    console.info(
      [
        "",
        ...rows,
        `heaven median ${median(times(heaven))}s; wins ${wins(heaven)}/${n} (swamp ${wins(swamp)}/${n})`,
      ].join("\n"),
    );
    if (process.env.SIM_SEEDS) return;
    expect(wins(heaven) / n).toBeGreaterThanOrEqual(HEAVEN_WIN_RATE[0]);
    expect(wins(heaven) / n).toBeLessThanOrEqual(HEAVEN_WIN_RATE[1]);
    expect(wins(heaven)).toBeLessThanOrEqual(wins(swamp) + Math.round(ORDER_SLACK * n));
  },
);

it.concurrent(
  "the citadel is the last battle: a camp that won the first four can finish it, no easier than heaven",
  { timeout: 3_600_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "citadel") return;
    const seeds = seedsOr(SWAMP_SEEDS);
    const n = seeds.length;
    const [heaven, citadel] = await Promise.all([
      process.env.SIM_SEEDS ? Promise.resolve([]) : pool.playAll(grid(["royal"], seeds, "heaven")),
      pool.playAll(grid(["royal"], seeds, "citadel")),
    ]);
    const rows = [
      ...heaven.map((r, k) => row("heaven royal", seeds[k], r)),
      ...citadel.map((r, k) => row("citadel royal", seeds[k], r)),
    ];
    console.info(
      [
        "",
        ...rows,
        `citadel median ${median(times(citadel))}s; wins ${wins(citadel)}/${n} (heaven ${wins(heaven)}/${n})`,
      ].join("\n"),
    );
    if (process.env.SIM_SEEDS) return;
    expect(wins(citadel) / n).toBeGreaterThanOrEqual(CITADEL_WIN_RATE[0]);
    expect(wins(citadel) / n).toBeLessThanOrEqual(CITADEL_WIN_RATE[1]);
    expect(wins(citadel)).toBeLessThanOrEqual(wins(heaven));
  },
);

it.concurrent(
  "beyond the capital: the same camp can win each land, none clearly easier than the one before",
  { timeout: 3_600_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "beyond") return;
    const seeds = seedsOr(SWAMP_SEEDS);
    const n = seeds.length;
    // (SIM_LAND=frost: only that one, also while it is still to come.)
    const land = process.env.SIM_LAND as StageId | undefined;
    const lands = land ? [land] : STAGE_IDS.slice(STAGE_IDS.indexOf(LAST_STAGE));
    const all = await Promise.all(lands.map((stage) => pool.playAll(grid(["royal"], seeds, stage))));
    console.info(
      [
        "",
        ...lands.flatMap((stage, k) => all[k].map((r, i) => row(`${stage} royal`, seeds[i], r))),
        ...lands.map((stage, k) => `${stage} median ${median(times(all[k]))}s; wins ${wins(all[k])}/${n}`),
      ].join("\n"),
    );
    if (land || process.env.SIM_SEEDS) return;
    for (let k = 1; k < lands.length; k++) {
      expect(wins(all[k]) / n).toBeGreaterThanOrEqual(BEYOND_WIN_RATE[0]);
      expect(wins(all[k]) / n).toBeLessThanOrEqual(BEYOND_WIN_RATE[1]);
      expect(wins(all[k])).toBeLessThanOrEqual(wins(all[k - 1]) + Math.round(ORDER_SLACK * n));
    }
  },
);

/**
 * A faction-built camp (`built`) against the same camp's free picks (`free`) on two stages: it
 * must field that faction, win the first stage in `band`, and on neither stage win more than
 * `extra` games over the free picks.
 */
async function expectFactionBuild(
  expect: ExpectStatic,
  built: keyof typeof BUILT_TYPES,
  free: Picks,
  stages: readonly [StageId, StageId],
  band: [number, number],
  extra: number,
  label: string,
): Promise<void> {
  const seeds = seedsOr(SEEDS);
  const n = seeds.length;
  const keys = stages.flatMap((stage) => [free, built].map((picks) => ({ stage, picks })));
  const results = await Promise.all(
    keys.map(({ stage, picks }) => pool.playAll(grid([picks], seeds, stage))),
  );
  const rows: string[] = [];
  const won: Record<string, number> = {};
  const counts: number[] = [];
  keys.forEach(({ stage, picks }, k) => {
    const key = `${stage} ${picks}`;
    won[key] = wins(results[k]);
    results[k].forEach((r, s) => {
      if (picks === built)
        counts.push(r.soldiers.split(" ").filter((t) => BUILT_TYPES[built].has(t.slice(0, -1))).length);
      rows.push(row(key, seeds[s], r, false));
    });
  });
  const summary = keys.map(({ stage, picks }, k) => {
    const key = `${stage} ${picks}`;
    return `${key}: ${won[key]}/${n} wins, median ${median(times(results[k]))}s`;
  });
  console.info(["", ...rows, ...summary, `${label} soldiers at the end: ${counts.join(" ")}`].join("\n"));
  if (process.env.SIM_SEEDS) return;
  // The built runs must actually field that faction for this to mean anything.
  expect(counts.filter((d) => d >= 2).length).toBeGreaterThanOrEqual(n / 2);
  const rate = won[`${stages[0]} ${built}`] / n;
  expect(rate).toBeGreaterThanOrEqual(band[0]);
  expect(rate).toBeLessThanOrEqual(band[1]);
  for (const stage of stages)
    expect(won[`${stage} ${built}`]).toBeLessThanOrEqual(won[`${stage} ${free}`] + Math.round(extra * n));
}

it.concurrent(
  "the demon legion is a new way to build an army, not a must-pick",
  { timeout: 1_800_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "demon") return;
    await expectFactionBuild(
      expect,
      "demon",
      "maxed",
      ["graveyard", "abyss"],
      DEMON_WIN_RATE,
      DEMON_EXTRA_WINS,
      "demon",
    );
  },
);

it.concurrent(
  "the lizardfolk are a new way to build an army, not a must-pick",
  { timeout: 1_800_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "lizard") return;
    await expectFactionBuild(
      expect,
      "lizard",
      "veteran",
      ["graveyard", "swamp"],
      LIZARD_WIN_RATE,
      LIZARD_EXTRA_WINS,
      "lizard",
    );
  },
);

it.concurrent(
  "the heavenly host is a new way to build an army, not a must-pick",
  { timeout: 1_800_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "celestial") return;
    await expectFactionBuild(
      expect,
      "celestial",
      "conqueror",
      ["graveyard", "heaven"],
      CELESTIAL_WIN_RATE,
      CELESTIAL_EXTRA_WINS,
      "heavenly",
    );
  },
);

it.concurrent(
  "the riders and diggers of the far lands are a new way to build an army, not a must-pick",
  { timeout: 1_800_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "wild") return;
    await expectFactionBuild(
      expect,
      "wild",
      "seasoned",
      ["graveyard", "citadel"],
      WILD_WIN_RATE,
      WILD_EXTRA_WINS,
      "far lands'",
    );
  },
);

it.concurrent(
  "banner ranks: each is harder, and the top one can be won",
  { timeout: 1_800_000 },
  async ({ expect }) => {
    const only = process.env.SIM_ONLY;
    if (only && only !== "ranks") return;
    const seeds = seedsOr(RANK_SEEDS);
    const stage = process.env.SIM_STAGE as StageId | undefined;
    const ranks = Array.from({ length: PLAIN_RANKS + 1 }, (_, k) => k);
    const all = await Promise.all(
      ranks.map((rank) =>
        pool.playAll(seeds.map((seed) => ({ picks: "maxed" as const, seed, rank, stage }))),
      ),
    );
    const rates = all.map((results) => wins(results) / seeds.length);
    const line = (rank: number) =>
      `rank ${rank}: median ${median(times(all[rank]))}s, wins ${wins(all[rank])}/${seeds.length}`;
    console.info(["", ...ranks.map(line)].join("\n"));
    if (stage || process.env.SIM_SEEDS) return;
    for (const rank of ranks.slice(1)) {
      const below = rates.slice(0, rank).reduce((a, b) => a + b, 0) / rank;
      expect(rates[rank]).toBeLessThanOrEqual(below + RANK_SLACK);
    }
    expect(rates[PLAIN_RANKS]).toBeGreaterThanOrEqual(TOP_RANK_WIN_RATE[0]);
    expect(rates[PLAIN_RANKS]).toBeLessThanOrEqual(TOP_RANK_WIN_RATE[1]);
  },
);

it.concurrent("endless mode: how long a grown camp lasts", { timeout: 3_600_000 }, async ({ expect }) => {
  if (process.env.SIM_ONLY !== "endless") return;
  const seeds = seedsOr(SEEDS);
  const rank = Number(process.env.SIM_RANK ?? 0);
  const results = await pool.playAll(
    seeds.map((seed) => ({ picks: "maxed" as const, seed, endless: true, rank })),
  );
  const rows = results.map((r, k) => row("endless", seeds[k], r));
  const seconds = times(results);
  const sorted = seconds.toSorted((a, b) => a - b).join(" ");
  console.info(["", ...rows, `endless median ${median(seconds)}s (${sorted})`].join("\n"));
  // The Lich King's fall does not end an endless run: only the hero's does (or the cut-off).
  expect(wins(results)).toBe(0);
  if (rank > 0) return;
  // The target: a grown camp lasts 18–25 minutes (the bot takes every curse offered).
  expect(median(seconds)).toBeGreaterThanOrEqual(18 * 60);
  expect(median(seconds)).toBeLessThanOrEqual(25 * 60);
});

/** When the climbers go in (s), and the floors their median should clear. */
const CLIMBS: readonly { at: number; floors: readonly [number, number] }[] = [
  { at: 720, floors: [4, 7] },
  { at: 1080, floors: [5, 10] },
  // Three bosses later (one at 15:00, two at 20:00): three 塔印.
  { at: 1380, floors: [6, 12] },
];
/** No build climbs for ever. */
const HIGHEST_FLOOR = 20;
/** Fights longer than this (s) are listed, and none may take three times as long. */
const LONG_FIGHT = 240;

it.concurrent("the tower: how high each hero climbs", { timeout: 3_600_000 }, async ({ expect }) => {
  if (process.env.SIM_ONLY !== "tower") return;
  // Nobody falls before the tower, and it stands when they come for it (sim/run.ts): what is measured
  // is how strong a build of that time is.
  const seeds = seedsOr(firstSeeds(8));
  const heroes = HERO_IDS.filter((id) => !process.env.SIM_HERO || id === process.env.SIM_HERO);
  const entries = CLIMBS.filter(({ at }) => !process.env.SIM_ENTRY || at === Number(process.env.SIM_ENTRY));
  const lines: string[] = [""];
  /** Per law: floors fought under it, falls, seconds and HP lost there. */
  const laws = new Map(LAW_IDS.map((id) => [id, { fought: 0, fell: 0, seconds: 0, lost: 0 }]));
  const medians: number[] = [];
  let highest = 0;
  let longest = 0;
  const jobs = entries.flatMap(({ at }) =>
    heroes.flatMap((hero) =>
      seeds.map((seed) => ({
        picks: "royal" as const,
        seed,
        hero,
        stage: "citadel" as const,
        endless: true,
        towerAt: at,
      })),
    ),
  );
  const results = await pool.playAll(jobs);
  for (const { at } of entries) {
    const all: number[] = [];
    for (const hero of heroes) {
      const runs = results.filter((_, k) => jobs[k].towerAt === at && jobs[k].hero === hero);
      for (const [k, { floors, seconds, end }] of runs.entries()) {
        const last = floors.at(-1);
        if (!last) {
          lines.push(`${at}s ${hero} #${seeds[k]}: never went in (${end} at ${seconds}s)`);
          continue;
        }
        const cleared = floors.filter((f) => f.cleared).length;
        all.push(cleared);
        highest = Math.max(highest, cleared);
        for (const f of floors) {
          // A fight that will not end is as bad as one that cannot be won.
          longest = Math.max(longest, f.seconds);
          if (f.seconds > LONG_FIGHT)
            lines.push(
              `long: ${Math.round(f.seconds)}s ${hero} #${seeds[k]} ${f.bosses.join("+")} [${f.laws}]`,
            );
          for (const id of f.laws) {
            const l = laws.get(id)!;
            l.fought++;
            l.seconds += f.seconds;
            l.lost += f.lost;
            if (!f.cleared) l.fell++;
          }
        }
        const pace = floors.map((f) => `${Math.round(f.seconds)}s/${Math.round(f.lost * 100)}%`).join(" ");
        const by = `${last.bosses.join("+")} [${last.laws.join(" ")}]`;
        lines.push(
          `${at}s ${hero} #${seeds[k]}: ${cleared} floors, ${last.cleared ? "cut off" : by} | ${pace}`,
        );
      }
    }
    medians.push(median(all));
    lines.push(`entering at ${at}s: median ${median(all)} (${all.toSorted((a, b) => a - b).join(" ")})`);
  }
  for (const [id, l] of laws) {
    const per = Math.max(1, l.fought);
    lines.push(
      `${LAWS[id].name} ${id}: fell ${l.fell} of ${l.fought}, ${Math.round(l.seconds / per)}s and ${Math.round((l.lost / per) * 100)}% HP a floor`,
    );
  }
  console.info(lines.join("\n"));
  if (process.env.SIM_SEEDS) return;
  entries.forEach(({ floors }, k) => {
    expect(medians[k]).toBeGreaterThanOrEqual(floors[0]);
    expect(medians[k]).toBeLessThanOrEqual(floors[1]);
  });
  expect(highest).toBeLessThanOrEqual(HIGHEST_FLOOR);
  expect(longest).toBeLessThanOrEqual(LONG_FIGHT * 3);
});
