/**
 * Balance simulation: plays whole runs headless with simple bots and reports how long they last.
 * Two runs are compared: one that keeps its recruits ("army") and one that disbands them at once
 * ("solo", same upgrades otherwise); M3's goal is that the army clearly matters.
 * Slow (tens of seconds), so it is not part of `npm test`; run it with `npm run sim` after
 * changing anything in content/balance.ts or content/upgrades.ts.
 */
import { expect, it } from "vitest";
import { CONFIG } from "../config";
import { BALANCE } from "../content/balance";
import { makeArmy, makeGems, makeHero, makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import type { EnemySwarm } from "./EnemySwarm";
import type { Gems } from "./Gems";
import type { Hero } from "./Hero";
import type { MoveVector } from "./Input";
import type { Offer } from "./progression";
import { Session } from "./Session";

type Bot = "still" | "kite";
/** Keep recruited soldiers (army) or disband them as soon as they join (solo). */
type Picks = "solo" | "army";

/** The kite bot backs away from anything closer than this, so enemies queue at the whirl's edge. */
const FLEE_RADIUS = 1.8;
const STEP = 1 / 60;
const GIVE_UP_AT = 900;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** A run (with an army, the intended play) still ends at around three minutes until M4's waves. */
const ARMY_MEDIAN_RANGE: [number, number] = [120, 300];
/** M3 target ("the army matters"): recruiting buys at least this much more time… */
const ARMY_SURVIVAL_GAIN = 1.3;
/**
 * …and soldiers land at least this share of the kills. Low on purpose: recruits come in their own
 * drafts and weapons get every other level, so soldiers are support whose main job is blocking.
 */
const ARMY_KILL_SHARE = 0.15;

interface RunResult {
  seconds: number;
  level: number;
  kills: number;
  armyKills: number;
  soldiers: string;
  weapons: string;
}

/** When nothing is close, the kite bot walks to gems up to this far away, like a player would. */
const GEM_SEEK = 8;

function steer(hero: Hero, swarm: EnemySwarm, gems: Gems, move: MoveVector, wander: number): void {
  let fx = 0;
  let fz = 0;
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i)) continue;
    const dx = hero.position.x - swarm.x[i];
    const dz = hero.position.z - swarm.z[i];
    const d2 = dx * dx + dz * dz;
    if (d2 < FLEE_RADIUS * FLEE_RADIUS) {
      fx += dx / (d2 + 0.1);
      fz += dz / (d2 + 0.1);
    }
  }
  // Head for the nearest gem in reach, else wander in a slow circle; the more crowded, the more
  // it flees instead.
  let wx = Math.cos(wander);
  let wz = Math.sin(wander);
  let best = GEM_SEEK * GEM_SEEK;
  for (let g = 0; g < gems.count; g++) {
    const gx = gems.x[g] - hero.position.x;
    const gz = gems.z[g] - hero.position.z;
    const d2 = gx * gx + gz * gz;
    if (d2 < best) {
      best = d2;
      const d = Math.sqrt(d2) || 1;
      wx = gx / d;
      wz = gz / d;
    }
  }
  const push = Math.hypot(fx, fz);
  const k = Math.min(1, push * 2);
  const mx = (push > 0 ? fx / push : 0) * k + wx * (1 - k);
  const mz = (push > 0 ? fz / push : 0) * k + wz * (1 - k);
  const len = Math.hypot(mx, mz) || 1;
  move.x = mx / len;
  move.z = mz / len;
}

/** Weapons before passives; in a recruit draft, a merge before a new soldier. */
function pick(offers: Offer[]): number {
  const merge = offers.findIndex((o) => o.kind === "recruit" && o.star > 1);
  if (merge >= 0) return merge;
  return Math.max(
    0,
    offers.findIndex((o) => o.kind === "weapon"),
  );
}

function play(bot: Bot, picks: Picks, seed: number): RunResult {
  const { swarm, time } = makeSwarm({
    capacity: CONFIG.enemyCapacity,
    speedMin: CONFIG.enemySpeedMin,
    speedMax: CONFIG.enemySpeedMax,
    spawnRadiusMin: CONFIG.spawnRadiusMin,
    spawnRadiusMax: CONFIG.spawnRadiusMax,
    despawnRadius: CONFIG.despawnRadius,
    corpseTime: BALANCE.enemy.corpseTime,
    knockback: BALANCE.enemy.knockback,
    rng: seededRng(seed),
  });
  const hero = makeHero();
  const gems = makeGems();
  const session = new Session({
    hero,
    army: makeArmy(seed),
    swarm,
    gems,
    time,
    rng: seededRng(seed + 100),
  });
  const move: MoveVector = { x: 0, z: 0 };
  let wander = seed;
  while (session.state !== "dead" && session.elapsed < GIVE_UP_AT) {
    if (session.state === "levelup") {
      session.choose(pick(session.offers));
      if (picks === "solo" && session.loadout.roster.size > 0) {
        session.loadout.roster.reset();
        session.army.sync(session.loadout.roster, hero.position.x, hero.position.z);
      }
      continue;
    }
    if (bot === "kite") {
      wander += 0.004;
      steer(hero, swarm, gems, move, wander);
    }
    session.update(STEP, move);
  }
  return {
    seconds: Math.round(session.elapsed),
    level: session.xp.level,
    kills: session.kills,
    armyKills: session.army.kills,
    soldiers: session.army.list.map((s) => `${s.type}${s.star}`).join(" "),
    weapons: [...session.weaponLevels()].map(([id, l]) => `${id} ${l}`).join(", "),
  };
}

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

it("the army keeps a kiting player alive noticeably longer", { timeout: 600_000 }, () => {
  const rows: string[] = [];
  const seconds: Record<Picks, number[]> = { solo: [], army: [] };
  let kills = 0;
  let armyKills = 0;
  for (const picks of ["solo", "army"] as const) {
    for (const bot of ["still", "kite"] as const) {
      for (const seed of SEEDS) {
        const r = play(bot, picks, seed);
        if (bot === "kite") seconds[picks].push(r.seconds);
        if (bot === "kite" && picks === "army") {
          kills += r.kills;
          armyKills += r.armyKills;
        }
        rows.push(
          `${picks} ${bot.padEnd(5)} seed ${seed}: ${r.seconds}s  Lv ${r.level}  kills ${r.kills} (army ${r.armyKills})  [${r.weapons}] {${r.soldiers}}`,
        );
      }
    }
  }
  const solo = median(seconds.solo);
  const army = median(seconds.army);
  const share = armyKills / Math.max(1, kills);
  const summary = `kite median: solo ${solo}s, army ${army}s; army kill share ${(share * 100).toFixed(0)}%`;
  console.info(["", ...rows, summary].join("\n"));
  expect(army).toBeGreaterThanOrEqual(ARMY_MEDIAN_RANGE[0]);
  expect(army).toBeLessThanOrEqual(ARMY_MEDIAN_RANGE[1]);
  expect(army).toBeGreaterThanOrEqual(solo * ARMY_SURVIVAL_GAIN);
  expect(share).toBeGreaterThanOrEqual(ARMY_KILL_SHARE);
});
