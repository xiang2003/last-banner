/**
 * Balance simulation: plays whole runs headless with a simple bot and reports how they go.
 * Three runs per seed: one that keeps its recruits ("army"), one that disbands them at once
 * ("solo", same upgrades otherwise), and an army run with the camp's armory fully upgraded
 * ("maxed"; the bot never rerolls or banishes, so only the stat bonuses count). M4's goals: a decent player can finish the stage (beat the
 * Lich King at 10:00), it is not a walkover, and the army still clearly matters.
 * Slow (minutes), so it is not part of `npm test`; run it with `npm run sim` after changing
 * anything in content/ (balance, enemies, stage1, upgrades, army).
 */
import { expect, it } from "vitest";
import { SOLDIERS } from "../content/army";
import { ARMORY, ARMORY_IDS, UNLOCK_IDS, boostsFor, NO_BOOSTS, type RunBoosts } from "../content/armory";
import { BALANCE } from "../content/balance";
import { ENEMIES } from "../content/enemies";
import { DEFAULT_HERO, HERO_IDS, HEROES, type HeroId } from "../content/heroes";
import { makeArmy, makeGameSwarm, makeGems, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import type { EnemySwarm } from "./EnemySwarm";
import type { Gems } from "./Gems";
import { Hazards } from "./Hazards";
import type { Hero } from "./Hero";
import type { MoveVector } from "./Input";
import type { Offer } from "./progression";
import { Session } from "./Session";

// Tuning switches from the environment (SIM_ONLY=army or SIM_ONLY=heroes, SIM_HERO=paladin,
// SIM_SEEDS=1,2,3, SIM_TRACE=1 to log boss fights every 20 s); the sim runs under Node.
declare const process: { env: Record<string, string | undefined> };

/** Keep recruited soldiers (army), disband them as soon as they join (solo), or army with a maxed camp. */
type Picks = "solo" | "army" | "maxed";

const MAXED_BOOSTS: RunBoosts = boostsFor(
  Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length])),
  new Set(UNLOCK_IDS),
);

/** The bot backs away from anything closer than this, so enemies queue at the whirl's edge. */
const FLEE_RADIUS = 1.8;
/** When nothing is close, the bot walks to gems up to this far away, like a player would. */
const GEM_SEEK = 10;
/** A telegraphed strike landing within this many seconds makes the bot get out of it. */
const DODGE_WITHIN = 2.5;
const STEP = 1 / 30;
const GIVE_UP_AT = 900;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Of the army runs, at least this share beat the Lich King… */
const ARMY_WIN_RATE: [number, number] = [0.3, 0.9];
/** Every other hero (army picks, no camp) lands in the same band as the commander. */
const HERO_WIN_RATE: [number, number] = [0.3, 0.9];
/** A fully upgraded camp helps but must not make the stage a walkover. */
const MAXED_WIN_RATE: [number, number] = [0.3, 0.9];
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
  /** Damage the hero took from enemy bodies vs telegraphed attacks and shots. */
  taken: { contact: number; hazard: number };
}

/** Wrap the hero and hazards so every point of damage is booked to bodies or to hazards. */
function trackDamage(session: Session): RunResult["taken"] {
  const taken = { contact: 0, hazard: 0 };
  let source: keyof typeof taken = "contact";
  const hero = session.hero;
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

// Candidate escape points: 16 directions at a few distances, nearest first.
const ESCAPES: [number, number][] = [];
for (const r of [1.5, 3, 5, 7.5]) {
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    ESCAPES.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
}

function inDanger(hazards: Hazards, x: number, z: number, now: number): boolean {
  for (const h of hazards.list) {
    // Strikes about to land, and aim lines (an arrow or a charge is coming down them).
    const soon =
      h.role === "strike" ? h.at - now <= DODGE_WITHIN : h.role === "warning" && h.shape === "line";
    if (soon && Hazards.contains(h, x, z, 0.6)) return true;
  }
  return false;
}

/** If a strike is about to land on the hero, the nearest safe spot to run to (else null). */
function escape(hazards: Hazards, hero: Hero, now: number): [number, number] | null {
  const hx = hero.position.x;
  const hz = hero.position.z;
  if (!inDanger(hazards, hx, hz, now)) return null;
  for (const [ox, oz] of ESCAPES) if (!inDanger(hazards, hx + ox, hz + oz, now)) return [ox, oz];
  return null;
}

function steer(session: Session, swarm: EnemySwarm, gems: Gems, move: MoveVector, wander: number): void {
  const hero = session.hero;
  const out = escape(session.hazards, hero, session.time);
  if (out) {
    const d = Math.hypot(out[0], out[1]);
    move.x = out[0] / d;
    move.z = out[1] / d;
    return;
  }
  let fx = 0;
  let fz = 0;
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i)) continue;
    const dx = hero.position.x - swarm.x[i];
    const dz = hero.position.z - swarm.z[i];
    const d2 = dx * dx + dz * dz;
    const flee = FLEE_RADIUS + swarm.kinds[swarm.kind[i]].radius;
    if (d2 < flee * flee) {
      fx += dx / (d2 + 0.1);
      fz += dz / (d2 + 0.1);
    }
  }
  // Pulled toward the richest nearby gems (closer counts more), pushed away from enemies that
  // are about to touch; with neither, wander in a slow circle.
  let gx = 0;
  let gz = 0;
  for (let g = 0; g < gems.count; g++) {
    const ox = gems.x[g] - hero.position.x;
    const oz = gems.z[g] - hero.position.z;
    const d2 = ox * ox + oz * oz;
    if (d2 > GEM_SEEK * GEM_SEEK) continue;
    const w = 1 / (d2 + 1);
    gx += ox * w;
    gz += oz * w;
  }
  // Soul crystals matter more than any gem: head for them.
  for (let k = 0; k < session.crystals.count; k++) {
    const p = session.crystals.positionOf(k);
    const ox = p.x - hero.position.x;
    const oz = p.z - hero.position.z;
    const d = Math.hypot(ox, oz);
    if (d < GEM_SEEK) {
      gx += (ox / d) * 3;
      gz += (oz / d) * 3;
    }
  }
  // A boss on the field: close in on it (or, while it is warded, on its nearest elite guard).
  const target = duelTarget(swarm, hero);
  if (target >= 0) {
    const ox = swarm.x[target] - hero.position.x;
    const oz = swarm.z[target] - hero.position.z;
    const d = Math.hypot(ox, oz);
    if (d > 2.5) {
      gx = ox / d;
      gz = oz / d;
    }
  }
  const pull = Math.hypot(gx, gz);
  const push = Math.hypot(fx, fz);
  let mx = Math.cos(wander) * 0.3;
  let mz = Math.sin(wander) * 0.3;
  if (pull > 0) {
    mx += gx / pull;
    mz += gz / pull;
  }
  if (push > 0) {
    const k = Math.min(3, push * 3);
    mx += (fx / push) * k;
    mz += (fz / push) * k;
  }
  const len = Math.hypot(mx, mz) || 1;
  move.x = mx / len;
  move.z = mz / len;
}

const DEFENSIVE = new Set(["vigor", "armor", "regen"]);

/**
 * Card choice of a sensible player: a merge first; then the recruit that builds on the synergies it
 * already has (what the recruit cards' synergy badges point to); then levelling a weapon it has; a
 * new weapon while it has fewer than four; defence when hurt; then any weapon, any passive.
 */
function pick(offers: Offer[], session: Session, seed: number): number {
  // Evolutions: each seed favours one form slot, so a run of seeds tries all three of every weapon.
  if (offers[0]?.kind === "evolve") return (seed + offers.length) % offers.length;
  const find = (test: (o: Offer) => boolean) => offers.findIndex(test);
  const hurt = session.hero.hp < session.hero.maxHp * 0.6;
  const owned = session.loadout.weapons;
  const order = [
    find((o) => o.kind === "recruit" && o.star > 1),
    bestRecruit(offers, session),
    hurt ? find((o) => o.kind === "passive" && DEFENSIVE.has(o.id)) : -1,
    find((o) => o.kind === "weapon" && owned.has(o.id)),
    owned.size < 4 ? find((o) => o.kind === "weapon") : -1,
    find((o) => o.kind === "passive" && DEFENSIVE.has(o.id)),
    find((o) => o.kind === "weapon"),
    find((o) => o.kind === "passive"),
  ];
  return Math.max(0, order.find((i) => i >= 0) ?? 0);
}

/** The recruit offer whose faction and class the army has the most of already, or -1. */
function bestRecruit(offers: Offer[], session: Session): number {
  let best = -1;
  let bestScore = -1;
  offers.forEach((o, i) => {
    if (o.kind !== "recruit") return;
    const def = SOLDIERS[o.id];
    const score = session.army.synergyCount(def.faction) + session.army.synergyCount(def.class);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

/** The boss to fight, or its nearest elite guard while it cannot be hurt; -1 when no boss is up. */
function duelTarget(swarm: EnemySwarm, hero: Hero): number {
  let boss = -1;
  let guard = -1;
  let guardD = Infinity;
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i)) continue;
    const kind = swarm.kinds[swarm.kind[i]];
    if (kind.name === ENEMIES.lichKing.name || kind.name === ENEMIES.deathKnight.name) {
      if (!swarm.invulnerable[i]) boss = i;
    } else if (!kind.raisable) {
      const d = Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z);
      if (d < guardD) {
        guardD = d;
        guard = i;
      }
    }
  }
  if (boss >= 0) return boss;
  return swarm.count > 0 && hasWardedBoss(swarm) ? guard : -1;
}

function hasWardedBoss(swarm: EnemySwarm): boolean {
  for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i) && swarm.invulnerable[i]) return true;
  return false;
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

function play(picks: Picks, seed: number, heroId: HeroId = DEFAULT_HERO): RunResult {
  const { swarm, time } = makeGameSwarm(seededRng(seed));
  const hero = makeHero();
  const gems = makeGems(BALANCE.xp.maxGems);
  const session = new Session({ hero, army: makeArmy(seed), swarm, gems, time, rng: seededRng(seed + 100) });
  session.restart(picks === "maxed" ? MAXED_BOOSTS : NO_BOOSTS, heroId);
  const taken = trackDamage(session);
  const move: MoveVector = { x: 0, z: 0 };
  let wander = seed;
  while ((session.state === "playing" || session.state === "levelup") && session.elapsed < GIVE_UP_AT) {
    if (session.state === "levelup") {
      session.choose(pick(session.offers, session, seed));
      if (picks === "solo" && session.loadout.roster.size > 0) {
        session.loadout.roster.reset();
        session.army.sync(session.loadout.roster, hero.position.x, hero.position.z);
      }
      continue;
    }
    wander += 0.002;
    steer(session, swarm, gems, move, wander);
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
  const only = process.env.SIM_ONLY as Picks | "heroes" | undefined;
  if (only === "heroes" || process.env.SIM_HERO) return;
  const seeds = process.env.SIM_SEEDS ? process.env.SIM_SEEDS.split(",").map(Number) : SEEDS;
  const rows: string[] = [];
  const seconds: Record<Picks, number[]> = { solo: [], army: [], maxed: [] };
  const wins: Record<Picks, number> = { solo: 0, army: 0, maxed: 0 };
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
        `${picks} seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  hurt ${Math.round(r.taken.contact)}/${Math.round(r.taken.hazard)}  alive ${r.alive}  [${r.weapons}] {${r.soldiers}}`,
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
        `${id} seed ${String(seed).padStart(2)}: ${String(r.seconds).padStart(3)}s ${r.end.padEnd(5)} Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  hurt ${Math.round(r.taken.contact)}/${Math.round(r.taken.hazard)}  [${r.weapons}] {${r.soldiers}}`,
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
