/**
 * Balance simulation: plays whole runs headless with simple bots and reports how long they last.
 * Slow (tens of seconds), so it is not part of `npm test`; run it with `npm run sim` after
 * changing anything in content/balance.ts or content/upgrades.ts.
 */
import { expect, it } from "vitest";
import { CONFIG } from "../config";
import { BALANCE } from "../content/balance";
import { makeGems, makeHero, makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import type { EnemySwarm } from "./EnemySwarm";
import type { Hero } from "./Hero";
import type { MoveVector } from "./Input";
import { Session } from "./Session";

type Bot = "still" | "kite";

/** The kite bot backs away from anything closer than this, so enemies queue at the whirl's edge. */
const FLEE_RADIUS = 1.8;
const STEP = 1 / 60;
const GIVE_UP_AT = 900;
const SEEDS = [1, 2, 3, 4, 5];
/** M2 target: a reasonable player dies at around three minutes. */
const KITE_MEDIAN_RANGE: [number, number] = [120, 300];

interface RunResult {
  seconds: number;
  level: number;
  kills: number;
  weapons: string;
}

function steer(hero: Hero, swarm: EnemySwarm, move: MoveVector, wander: number): void {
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
  // Wander in a slow circle; the more crowded, the more it flees instead.
  const push = Math.hypot(fx, fz);
  const k = Math.min(1, push * 2);
  const mx = (push > 0 ? fx / push : 0) * k + Math.cos(wander) * (1 - k);
  const mz = (push > 0 ? fz / push : 0) * k + Math.sin(wander) * (1 - k);
  const len = Math.hypot(mx, mz) || 1;
  move.x = mx / len;
  move.z = mz / len;
}

function play(bot: Bot, seed: number): RunResult {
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
  const session = new Session({ hero, swarm, gems: makeGems(), time, rng: seededRng(seed + 100) });
  const move: MoveVector = { x: 0, z: 0 };
  let wander = seed;
  while (session.state !== "dead" && session.elapsed < GIVE_UP_AT) {
    if (session.state === "levelup") {
      // Weapons first, otherwise the first card.
      session.choose(
        Math.max(
          0,
          session.offers.findIndex((o) => o.kind === "weapon"),
        ),
      );
      continue;
    }
    if (bot === "kite") {
      wander += 0.004;
      steer(hero, swarm, move, wander);
    }
    session.update(STEP, move);
  }
  return {
    seconds: Math.round(session.elapsed),
    level: session.xp.level,
    kills: session.kills,
    weapons: [...session.weaponLevels()].map(([id, l]) => `${id} ${l}`).join(", "),
  };
}

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

it("a kiting player dies at around three minutes", { timeout: 600_000 }, () => {
  const rows: string[] = [];
  const kite: number[] = [];
  for (const bot of ["still", "kite"] as const) {
    for (const seed of SEEDS) {
      const r = play(bot, seed);
      if (bot === "kite") kite.push(r.seconds);
      rows.push(
        `${bot.padEnd(5)} seed ${seed}: ${r.seconds}s  Lv ${r.level}  kills ${r.kills}  [${r.weapons}]`,
      );
    }
  }
  console.info(`\n${rows.join("\n")}\nkite median: ${median(kite)}s`);
  expect(median(kite)).toBeGreaterThanOrEqual(KITE_MEDIAN_RANGE[0]);
  expect(median(kite)).toBeLessThanOrEqual(KITE_MEDIAN_RANGE[1]);
});
