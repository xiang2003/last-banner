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
 * M11's: endless mode ("endless": a maxed camp that has won both stages, on the graveyard) reports how
 * long a run lasts; the goal is a median of 18–25 minutes, asserted once the mode is tuned.
 * Slow (minutes), so it is not part of `npm test`; run it with `npm run sim` after changing
 * anything in content/ (balance, enemies, stages, upgrades, army).
 */
import { expect, it } from "vitest";
import { SOLDIERS } from "../content/army";
import { ARMORY, ARMORY_IDS, UNLOCK_IDS, boostsFor, NO_BOOSTS, type RunBoosts } from "../content/armory";
import { BALANCE } from "../content/balance";
import { DEFAULT_HERO, HERO_IDS, HEROES, type HeroId } from "../content/heroes";
import type { StageId } from "../content/stages";
import { makeArmy, makeGameSwarm, makeGems, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import type { EnemySwarm } from "./EnemySwarm";
import type { Hero } from "./Hero";
import type { MoveVector } from "./Input";
import { Bot, BOT_STEP } from "./Bot";
import { Session } from "./Session";

// Tuning switches from the environment (SIM_ONLY=army, SIM_ONLY=heroes, SIM_ONLY=abyss, SIM_ONLY=demon, SIM_ONLY=lizard, SIM_ONLY=celestial or SIM_ONLY=endless,
// SIM_HERO=paladin, SIM_SEEDS=1,2,3, SIM_FACTION=horde to build the "demon" runs around another
// faction, SIM_TRACE=1 to log boss fights every 20 s); the sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

/**
 * Keep recruited soldiers (army), disband them as soon as they join (solo), army with a maxed camp,
 * a maxed camp that has cleared the abyss and builds around the demons it can now recruit (demon),
 * or a maxed camp that has won both earlier stages and picks freely (veteran: the swamp's camp).
 */
type Picks = "solo" | "army" | "maxed" | "demon" | "veteran" | "lizard" | "conqueror" | "celestial";

const MAXED_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
);

const DEMON_BOOSTS: RunBoosts = { ...MAXED_BOOSTS, factions: ["demon"] };

/**
 * A maxed camp that has won the graveyard and the abyss: the camp that reaches the swamp, and
 * endless mode's (its rotation draws on those stages' four bosses).
 */
const VETERAN_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
  ["graveyard", "abyss"],
);

/** A veteran camp that has won the swamp too: the lizardfolk join its recruits (M12b's "lizard" runs). */
const SWAMP_CLEARED_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
  ["graveyard", "abyss", "swamp"],
);

/** A camp that has won every stage: the heavenly host joins its recruits (M12d's "celestial" runs). */
const HEAVEN_CLEARED_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
  ["graveyard", "abyss", "swamp", "heaven"],
);

/** Soldier types of a faction. */
function typesOf(faction: string): Set<string> {
  return new Set(
    Object.keys(SOLDIERS).filter((id) => SOLDIERS[id as keyof typeof SOLDIERS].faction === faction),
  );
}

/**
 * The faction a "demon", "lizard" or "celestial" run builds around: its own, or SIM_FACTION=horde etc. to
 * compare another one.
 */
const BUILT_TYPES = {
  demon: typesOf(process.env.SIM_FACTION ?? "demon"),
  lizard: typesOf(process.env.SIM_FACTION ?? "lizard"),
  celestial: typesOf(process.env.SIM_FACTION ?? "heaven"),
};

const STEP = BOT_STEP;
const GIVE_UP_AT = 900;
/** Endless runs are cut off here (45 minutes). */
const ENDLESS_GIVE_UP_AT = 2700;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
// 60: the abyss and the swamp are about equally hard for a veteran camp, and 20 seeds could not
// tell them apart from noise (decision 42).
const SWAMP_SEEDS = Array.from({ length: 60 }, (_, k) => k + 1);
/** The abyss runs: ten seeds swung its maxed camp between 1 and 4 wins on noise alone. */
const ABYSS_SEEDS = Array.from({ length: 30 }, (_, k) => k + 1);

/** Of the army runs, at least this share beat the Lich King… */
const ARMY_WIN_RATE: [number, number] = [0.3, 0.9];
/** Every other hero (army picks, no camp) lands in the same band as the commander. */
const HERO_WIN_RATE: [number, number] = [0.3, 0.9];
/** A fully upgraded camp helps but must not make the stage a walkover. */
const MAXED_WIN_RATE: [number, number] = [0.3, 0.9];
/** On the abyss, a maxed camp's army run wins in this band (and a fresh camp less than on the graveyard). */
const ABYSS_MAXED_WIN_RATE: [number, number] = [0.3, 0.9];
/**
 * On the swamp, a veteran camp wins in this band, and not clearly more often than the same camp on
 * the abyss (ORDER_SLACK).
 * Over 60 seeds: fewer are too few to tell two stages this close apart.
 */
// A veteran camp wins about 35% here: with 20 seeds 0.3 was within sampling noise of the truth, so a
// change that only reshuffled the drafts could fail it (decision 42).
const SWAMP_WIN_RATE: [number, number] = [0.25, 0.9];
/**
 * A harder stage may win this many more of the same seeds than the easier one before it and still
 * pass. A veteran camp wins the abyss and the swamp about equally often (33% and 35% over 60 seeds),
 * so either can come out a win or two ahead by chance (decision 42).
 */
const ORDER_SLACK = 2;
/**
 * On the gate of heaven, a camp that has won the first three stages ("conqueror", free picks) wins
 * in this band over 20 seeds, and not clearly more often than the same camp on the swamp
 * (ORDER_SLACK).
 */
const HEAVEN_WIN_RATE: [number, number] = [0.3, 0.9];
/**
 * Built around demons, a maxed camp wins the graveyard in this band… (The abyss is hard for any build
 * that skips the commander's own kingdom: over 20 seeds the bot built around horde won 2, dwarf 0,
 * sylvan 7 and demon 2, against 8 for its free picks; so the abyss gets no floor.)
 */
const DEMON_WIN_RATE: [number, number] = [0.3, 0.9];
/** …and on neither stage wins far more often than the bot's free picks (seeds out of ten). */
const DEMON_EXTRA_WINS = 3;
/** Built around the lizardfolk, a camp that cleared the swamp wins the graveyard in this band… */
const LIZARD_WIN_RATE: [number, number] = [0.3, 0.9];
/** …and on neither stage wins far more often than the veteran camp's free picks (seeds out of ten). */
const LIZARD_EXTRA_WINS = 3;
/** Built around the heavenly host, a camp that won every stage wins the graveyard in this band… */
const CELESTIAL_WIN_RATE: [number, number] = [0.3, 0.9];
/** …and on neither stage wins far more often than the conqueror camp's free picks (seeds out of ten). */
const CELESTIAL_EXTRA_WINS = 3;
/** …and the median army run reaches the Death Knight's minute at least. */
const ARMY_MEDIAN_MIN = 480;
/** The army matters: recruiting buys this much more time (median) than going solo. */
const ARMY_SURVIVAL_GAIN = 1.2;
/** Soldiers land at least this share of the kills (support whose main job is blocking). */
const ARMY_KILL_SHARE = 0.12;

interface RunResult {
  seconds: number;
  won: boolean;
  level: number;
  kills: number;
  armyKills: number;
  soldiers: string;
  weapons: string;
  /** What ended it: "won", "time" or the kind of enemy nearest at death. */
  end: string;
  /** Living enemies when the run ended. */
  alive: number;
  /** Damage the hero took from enemy bodies, telegraphed attacks and shots, and burning. */
  taken: { contact: number; hazard: number; burn: number };
}

/** Wrap the hero and hazards so every point of damage is booked to bodies or to hazards. */
function trackDamage(session: Session): RunResult["taken"] {
  const taken = { contact: 0, hazard: 0, burn: 0 };
  let source: "contact" | "hazard" = "contact";
  const hero = session.hero;
  const updateBurn = hero.updateBurn.bind(hero);
  hero.updateBurn = (now) => {
    const before = hero.hp;
    updateBurn(now);
    taken.burn += before - hero.hp;
  };
  const takeDamage = hero.takeDamage.bind(hero);
  hero.takeDamage = (amount, now) => {
    const before = hero.hp;
    const landed = takeDamage(amount, now);
    taken[source] += before - hero.hp;
    return landed;
  };
  const hazards = session.hazards;
  const update = hazards.update.bind(hazards);
  hazards.update = (...args) => {
    source = "hazard";
    update(...args);
    source = "contact";
  };
  return taken;
}

/** True on the step where `elapsed` passes a multiple of `every` seconds. */
function crossed(elapsed: number, every: number): boolean {
  return Math.floor(elapsed / every) !== Math.floor((elapsed - STEP) / every);
}

/** One line on the boss fight in progress: boss HP and ward, distance to the hero, crowd size. */
function traceBoss(session: Session, swarm: EnemySwarm, hero: Hero): void {
  const bar = session.bossBar();
  if (!bar?.boss) return;
  let d = -1;
  for (let i = 0; i < swarm.count; i++) {
    if (swarm.isAlive(i) && swarm.kinds[swarm.kind[i]].name === bar.name) {
      d = Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z);
    }
  }
  console.info(
    `  ${Math.round(session.elapsed)}s hero ${Math.round(hero.hp)} | ${bar.name} ${Math.round(bar.hp)}/${Math.round(bar.maxHp)}` +
      ` ${bar.invulnerable ? "warded " : ""}${bar.status} | ${d.toFixed(1)} m | alive ${swarm.alive}`,
  );
}

function nearestEnemy(swarm: EnemySwarm, hero: Hero): string {
  let best = Infinity;
  let name = "?";
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i)) continue;
    const d = Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z);
    if (d < best) {
      best = d;
      name = swarm.kinds[swarm.kind[i]].name;
    }
  }
  return name;
}

function play(
  picks: Picks,
  seed: number,
  heroId: HeroId = DEFAULT_HERO,
  stageId: StageId = "graveyard",
  endless = false,
): RunResult {
  const { swarm, time } = makeGameSwarm(seededRng(seed));
  const hero = makeHero();
  const gems = makeGems(BALANCE.xp.maxGems);
  const session = new Session({ hero, army: makeArmy(seed), swarm, gems, time, rng: seededRng(seed + 100) });
  const boosts = endless
    ? VETERAN_BOOSTS
    : picks === "veteran"
      ? VETERAN_BOOSTS
      : picks === "maxed"
        ? MAXED_BOOSTS
        : picks === "demon"
          ? DEMON_BOOSTS
          : picks === "lizard" || picks === "conqueror"
            ? SWAMP_CLEARED_BOOSTS
            : picks === "celestial"
              ? HEAVEN_CLEARED_BOOSTS
              : NO_BOOSTS;
  session.restart(boosts, heroId, stageId, endless);
  const giveUpAt = endless ? ENDLESS_GIVE_UP_AT : GIVE_UP_AT;
  const taken = trackDamage(session);
  const move: MoveVector = { x: 0, z: 0 };
  const bot = new Bot(seed);
  while ((session.state === "playing" || session.state === "levelup") && session.elapsed < giveUpAt) {
    if (session.state === "levelup") {
      // A demon (lizard, celestial) run builds around that faction: it takes one whenever one is offered.
      const built =
        picks === "demon" || picks === "lizard" || picks === "celestial"
          ? session.offers.findIndex((o) => o.kind === "recruit" && BUILT_TYPES[picks].has(o.id))
          : -1;
      session.choose(built >= 0 ? built : bot.pick(session));
      if (picks === "solo" && session.loadout.roster.size > 0) {
        session.loadout.roster.reset();
        session.army.sync(session.loadout.roster, hero.position.x, hero.position.z);
      }
      continue;
    }
    bot.steer(session, swarm, gems, move);
    session.update(STEP, move);
    if (process.env.SIM_TRACE && crossed(session.elapsed, 20)) traceBoss(session, swarm, hero);
  }
  const won = session.state === "won";
  return {
    seconds: Math.round(session.elapsed),
    won,
    level: session.xp.level,
    kills: session.kills,
    armyKills: session.army.kills,
    soldiers: session.army.list.map((s) => `${s.type}${s.star}`).join(" "),
    weapons: [...session.weaponLevels()]
      .map(([id, l]) => `${session.evolvedForm(id) ?? `${id} ${l}`}`)
      .join(", "),
    end: won ? "won" : session.state === "dead" ? nearestEnemy(swarm, hero) : "time",
    taken,
    alive: swarm.alive,
  };
}

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

it("a kiting player with an army can finish the stage, and the army matters", { timeout: 1_800_000 }, () => {
  const only = process.env.SIM_ONLY as
    Picks | "heroes" | "abyss" | "swamp" | "heaven" | "endless" | undefined;
  if (
    only === "heroes" ||
    only === "abyss" ||
    only === "swamp" ||
    only === "demon" ||
    only === "lizard" ||
    only === "celestial" ||
    only === "heaven" ||
    only === "veteran" ||
    only === "endless" ||
    process.env.SIM_HERO
  )
    return;
  const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : SEEDS;
  const rows: string[] = [];
  const seconds: Record<"solo" | "army" | "maxed", number[]> = { solo: [], army: [], maxed: [] };
  const wins: Record<"solo" | "army" | "maxed", number> = { solo: 0, army: 0, maxed: 0 };
  let kills = 0;
  let armyKills = 0;
  for (const picks of ["army", "solo", "maxed"] as const) {
    if (only && only !== picks) continue;
    for (const seed of seeds) {
      const r = play(picks, seed);
      seconds[picks].push(r.seconds);
      if (r.won) wins[picks]++;
      if (picks === "army") {
        kills += r.kills;
        armyKills += r.armyKills;
      }
      rows.push(
        `${picks} seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  hurt ${Math.round(r.taken.contact)}/${Math.round(r.taken.hazard)}/${Math.round(r.taken.burn)}  alive ${r.alive}  [${r.weapons}] {${r.soldiers}}`,
      );
      console.info(rows.at(-1));
    }
  }
  const army = median(seconds.army);
  const solo = median(seconds.solo);
  const winRate = wins.army / seeds.length;
  const maxedRate = wins.maxed / seeds.length;
  const share = armyKills / Math.max(1, kills);
  const summary =
    `median: army ${army}s, solo ${solo}s, maxed ${median(seconds.maxed)}s; wins: army ${wins.army}/${seeds.length}, ` +
    `solo ${wins.solo}/${seeds.length}, maxed ${wins.maxed}/${seeds.length}; army kill share ${(share * 100).toFixed(0)}%`;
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
});

it("every other hero can finish the stage too, but not as a walkover", { timeout: 1_800_000 }, () => {
  const only = process.env.SIM_ONLY;
  if (only && only !== "heroes") return;
  const heroes = process.env.SIM_HERO
    ? [process.env.SIM_HERO as HeroId]
    : HERO_IDS.filter((id) => id !== DEFAULT_HERO);
  const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : SEEDS;
  const rates: [HeroId, number][] = [];
  for (const id of heroes) {
    const rows: string[] = [];
    const seconds: number[] = [];
    let wins = 0;
    for (const seed of seeds) {
      const r = play("army", seed, id);
      seconds.push(r.seconds);
      if (r.won) wins++;
      rows.push(
        `${id} seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  hurt ${Math.round(r.taken.contact)}/${Math.round(r.taken.hazard)}/${Math.round(r.taken.burn)}  [${r.weapons}] {${r.soldiers}}`,
      );
      console.info(rows.at(-1));
    }
    rates.push([id, wins / seeds.length]);
    console.info(
      ["", ...rows, `${HEROES[id].name}: median ${median(seconds)}s, wins ${wins}/${seeds.length}`].join(
        "\n",
      ),
    );
  }
  if (process.env.SIM_SEEDS) return;
  for (const [id, rate] of rates) {
    // The hero's id rides along so a failure names it.
    expect({ id, inBand: rate >= HERO_WIN_RATE[0] && rate <= HERO_WIN_RATE[1] }).toEqual({
      id,
      inBand: true,
    });
  }
});

it(
  "the abyss is harder, and a grown camp can finish it but not as a walkover",
  { timeout: 1_800_000 },
  () => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "abyss") return;
    const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : ABYSS_SEEDS;
    const wins: Record<"army" | "maxed", number> = { army: 0, maxed: 0 };
    const seconds: Record<"army" | "maxed", number[]> = { army: [], maxed: [] };
    const rows: string[] = [];
    let graveyardWins = 0;
    for (const seed of seeds) if (play("army", seed).won) graveyardWins++;
    for (const picks of ["army", "maxed"] as const) {
      for (const seed of seeds) {
        const r = play(picks, seed, DEFAULT_HERO, "abyss");
        seconds[picks].push(r.seconds);
        if (r.won) wins[picks]++;
        rows.push(
          `abyss ${picks} seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  hurt ${Math.round(r.taken.contact)}/${Math.round(r.taken.hazard)}/${Math.round(r.taken.burn)}  alive ${r.alive}  [${r.weapons}] {${r.soldiers}}`,
        );
        console.info(rows.at(-1));
      }
    }
    const n = seeds.length;
    console.info(
      [
        "",
        ...rows,
        `abyss median: army ${median(seconds.army)}s, maxed ${median(seconds.maxed)}s; wins: army ${wins.army}/${n}, ` +
          `maxed ${wins.maxed}/${n} (graveyard army ${graveyardWins}/${n})`,
      ].join("\n"),
    );
    if (process.env.SIM_SEEDS) return;
    const maxedRate = wins.maxed / n;
    expect(maxedRate).toBeGreaterThanOrEqual(ABYSS_MAXED_WIN_RATE[0]);
    expect(maxedRate).toBeLessThanOrEqual(ABYSS_MAXED_WIN_RATE[1]);
    expect(wins.army).toBeLessThan(graveyardWins);
  },
);

it(
  "the swamp is harder still, and a veteran camp can finish it but not as a walkover",
  { timeout: 1_800_000 },
  () => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "swamp") return;
    const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : SWAMP_SEEDS;
    const rows: string[] = [];
    const seconds: number[] = [];
    let wins = 0;
    let abyssWins = 0;
    if (!process.env.SIM_SEEDS)
      for (const seed of seeds) if (play("veteran", seed, DEFAULT_HERO, "abyss").won) abyssWins++;
    for (const seed of seeds) {
      const r = play("veteran", seed, DEFAULT_HERO, "swamp");
      seconds.push(r.seconds);
      if (r.won) wins++;
      rows.push(
        `swamp veteran seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  hurt ${Math.round(r.taken.contact)}/${Math.round(r.taken.hazard)}/${Math.round(r.taken.burn)}  alive ${r.alive}  [${r.weapons}] {${r.soldiers}}`,
      );
      console.info(rows.at(-1));
    }
    const n = seeds.length;
    console.info(
      ["", ...rows, `swamp median ${median(seconds)}s; wins ${wins}/${n} (abyss ${abyssWins}/${n})`].join(
        "\n",
      ),
    );
    if (process.env.SIM_SEEDS) return;
    expect(wins / n).toBeGreaterThanOrEqual(SWAMP_WIN_RATE[0]);
    expect(wins / n).toBeLessThanOrEqual(SWAMP_WIN_RATE[1]);
    expect(wins).toBeLessThanOrEqual(abyssWins + ORDER_SLACK);
  },
);

it(
  "the gate of heaven is the hardest, and a camp that won the first three can finish it",
  { timeout: 3_600_000 },
  () => {
    const only = process.env.SIM_ONLY;
    if (only !== undefined && only !== "heaven") return;
    const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : SWAMP_SEEDS;
    const rows: string[] = [];
    const seconds: number[] = [];
    let wins = 0;
    let swampWins = 0;
    if (!process.env.SIM_SEEDS)
      for (const seed of seeds) if (play("conqueror", seed, DEFAULT_HERO, "swamp").won) swampWins++;
    for (const seed of seeds) {
      const r = play("conqueror", seed, DEFAULT_HERO, "heaven");
      seconds.push(r.seconds);
      if (r.won) wins++;
      rows.push(
        `heaven conqueror seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  hurt ${Math.round(r.taken.contact)}/${Math.round(r.taken.hazard)}/${Math.round(r.taken.burn)}  alive ${r.alive}  [${r.weapons}] {${r.soldiers}}`,
      );
      console.info(rows.at(-1));
    }
    const n = seeds.length;
    console.info(
      ["", ...rows, `heaven median ${median(seconds)}s; wins ${wins}/${n} (swamp ${swampWins}/${n})`].join(
        "\n",
      ),
    );
    if (process.env.SIM_SEEDS) return;
    expect(wins / n).toBeGreaterThanOrEqual(HEAVEN_WIN_RATE[0]);
    expect(wins / n).toBeLessThanOrEqual(HEAVEN_WIN_RATE[1]);
    expect(wins).toBeLessThanOrEqual(swampWins + ORDER_SLACK);
  },
);

it("the demon legion is a new way to build an army, not a must-pick", { timeout: 1_800_000 }, () => {
  const only = process.env.SIM_ONLY;
  if (only !== undefined && only !== "demon") return;
  const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : SEEDS;
  const stages: StageId[] = ["graveyard", "abyss"];
  const wins: Record<string, number> = {};
  const seconds: Record<string, number[]> = {};
  const demons: number[] = [];
  const rows: string[] = [];
  for (const stage of stages) {
    for (const picks of ["maxed", "demon"] as const) {
      const key = `${stage} ${picks}`;
      wins[key] = 0;
      seconds[key] = [];
      for (const seed of seeds) {
        const r = play(picks, seed, DEFAULT_HERO, stage);
        seconds[key].push(r.seconds);
        if (r.won) wins[key]++;
        if (picks === "demon")
          demons.push(r.soldiers.split(" ").filter((t) => BUILT_TYPES.demon.has(t.slice(0, -1))).length);
        rows.push(
          `${key} seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  alive ${r.alive}  [${r.weapons}] {${r.soldiers}}`,
        );
        console.info(rows.at(-1));
      }
    }
  }
  const n = seeds.length;
  const summary = Object.keys(wins).map((k) => `${k}: ${wins[k]}/${n} wins, median ${median(seconds[k])}s`);
  console.info(["", ...rows, ...summary, `demon soldiers at the end: ${demons.join(" ")}`].join("\n"));
  if (process.env.SIM_SEEDS) return;
  // The demon runs must actually field demons for this to mean anything.
  expect(demons.filter((d) => d >= 2).length).toBeGreaterThanOrEqual(n / 2);
  const rate = wins["graveyard demon"] / n;
  expect(rate).toBeGreaterThanOrEqual(DEMON_WIN_RATE[0]);
  expect(rate).toBeLessThanOrEqual(DEMON_WIN_RATE[1]);
  for (const stage of stages) {
    expect(wins[`${stage} demon`]).toBeLessThanOrEqual(wins[`${stage} maxed`] + DEMON_EXTRA_WINS);
  }
});

it("the lizardfolk are a new way to build an army, not a must-pick", { timeout: 1_800_000 }, () => {
  const only = process.env.SIM_ONLY;
  if (only !== undefined && only !== "lizard") return;
  const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : SEEDS;
  const stages: StageId[] = ["graveyard", "swamp"];
  const wins: Record<string, number> = {};
  const seconds: Record<string, number[]> = {};
  const lizards: number[] = [];
  const rows: string[] = [];
  for (const stage of stages) {
    for (const picks of ["veteran", "lizard"] as const) {
      const key = `${stage} ${picks}`;
      wins[key] = 0;
      seconds[key] = [];
      for (const seed of seeds) {
        const r = play(picks, seed, DEFAULT_HERO, stage);
        seconds[key].push(r.seconds);
        if (r.won) wins[key]++;
        if (picks === "lizard")
          lizards.push(r.soldiers.split(" ").filter((t) => BUILT_TYPES.lizard.has(t.slice(0, -1))).length);
        rows.push(
          `${key} seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  alive ${r.alive}  [${r.weapons}] {${r.soldiers}}`,
        );
        console.info(rows.at(-1));
      }
    }
  }
  const n = seeds.length;
  const summary = Object.keys(wins).map((k) => `${k}: ${wins[k]}/${n} wins, median ${median(seconds[k])}s`);
  console.info(["", ...rows, ...summary, `lizard soldiers at the end: ${lizards.join(" ")}`].join("\n"));
  if (process.env.SIM_SEEDS) return;
  expect(lizards.filter((d) => d >= 2).length).toBeGreaterThanOrEqual(n / 2);
  const rate = wins["graveyard lizard"] / n;
  expect(rate).toBeGreaterThanOrEqual(LIZARD_WIN_RATE[0]);
  expect(rate).toBeLessThanOrEqual(LIZARD_WIN_RATE[1]);
  for (const stage of stages) {
    expect(wins[`${stage} lizard`]).toBeLessThanOrEqual(wins[`${stage} veteran`] + LIZARD_EXTRA_WINS);
  }
});

it("the heavenly host is a new way to build an army, not a must-pick", { timeout: 1_800_000 }, () => {
  const only = process.env.SIM_ONLY;
  if (only !== undefined && only !== "celestial") return;
  const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : SEEDS;
  const stages: StageId[] = ["graveyard", "heaven"];
  const wins: Record<string, number> = {};
  const seconds: Record<string, number[]> = {};
  const host: number[] = [];
  const rows: string[] = [];
  for (const stage of stages) {
    for (const picks of ["conqueror", "celestial"] as const) {
      const key = `${stage} ${picks}`;
      wins[key] = 0;
      seconds[key] = [];
      for (const seed of seeds) {
        const r = play(picks, seed, DEFAULT_HERO, stage);
        seconds[key].push(r.seconds);
        if (r.won) wins[key]++;
        if (picks === "celestial")
          host.push(r.soldiers.split(" ").filter((t) => BUILT_TYPES.celestial.has(t.slice(0, -1))).length);
        rows.push(
          `${key} seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  alive ${r.alive}  [${r.weapons}] {${r.soldiers}}`,
        );
        console.info(rows.at(-1));
      }
    }
  }
  const n = seeds.length;
  const summary = Object.keys(wins).map((k) => `${k}: ${wins[k]}/${n} wins, median ${median(seconds[k])}s`);
  console.info(["", ...rows, ...summary, `heavenly soldiers at the end: ${host.join(" ")}`].join("\n"));
  if (process.env.SIM_SEEDS) return;
  expect(host.filter((d) => d >= 2).length).toBeGreaterThanOrEqual(n / 2);
  const rate = wins["graveyard celestial"] / n;
  expect(rate).toBeGreaterThanOrEqual(CELESTIAL_WIN_RATE[0]);
  expect(rate).toBeLessThanOrEqual(CELESTIAL_WIN_RATE[1]);
  for (const stage of stages) {
    expect(wins[`${stage} celestial`]).toBeLessThanOrEqual(wins[`${stage} conqueror`] + CELESTIAL_EXTRA_WINS);
  }
});

it("endless mode: how long a grown camp lasts", { timeout: 3_600_000 }, () => {
  if (process.env.SIM_ONLY !== "endless") return;
  const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : SEEDS;
  const seconds: number[] = [];
  const rows: string[] = [];
  let won = 0;
  for (const seed of seeds) {
    const r = play("maxed", seed, DEFAULT_HERO, "graveyard", true);
    seconds.push(r.seconds);
    if (r.won) won++;
    rows.push(
      `endless seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(4)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  hurt ${Math.round(r.taken.contact)}/${Math.round(r.taken.hazard)}/${Math.round(r.taken.burn)}  alive ${r.alive}  [${r.weapons}] {${r.soldiers}}`,
    );
    console.info(rows.at(-1));
  }
  const sorted = seconds.toSorted((a, b) => a - b).join(" ");
  console.info(["", ...rows, `endless median ${median(seconds)}s (${sorted})`].join("\n"));
  // The Lich King's fall does not end an endless run: only the hero's does (or the cut-off).
  expect(won).toBe(0);
  // The target: a grown camp lasts 18–25 minutes (the bot takes every curse offered).
  expect(median(seconds)).toBeGreaterThanOrEqual(18 * 60);
  expect(median(seconds)).toBeLessThanOrEqual(25 * 60);
});
