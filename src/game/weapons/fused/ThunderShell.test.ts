import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../../content/enemies";
import { FUSIONS } from "../../../content/fusions";
import { Effects } from "../../../render/Effects";
import { makeSwarm } from "../../../test-support/fixtures";
import { CueLog } from "../../cues";
import type { EnemySwarm } from "../../EnemySwarm";
import type { CombatContext } from "../Weapon";
import { ThunderShell } from "./ThunderShell";

const S = FUSIONS.thunderShell.stats;
const STEP = 1 / 60;
const { deathKnight } = ENEMY_INDEX;

/** A shell thrower at the origin among still enemies at these spots, everything it told, and its orbs. */
function duel(spots: [number, number][], hp = 1e6, extra: Partial<CombatContext> = {}) {
  const { swarm } = makeSwarm({ knockback: 0 });
  for (const [x, z] of spots) swarm.spawnAt(x, z, hp);
  const weapon = new ThunderShell();
  const cues = new CueLog();
  const ctx: CombatContext = {
    swarm,
    cues,
    heroX: 0,
    heroZ: 0,
    now: 0,
    areaMul: 1,
    cooldownMul: 1,
    heal: () => {},
    ...extra,
  };
  const settle = () => swarm.update(0, 0, 0, 0.5, 0.25);
  settle();
  /** Until the first shell thrown from now on has flown to pieces, or for so long. */
  const run = (seconds = 6) => {
    const before = cues.count("shellBreak");
    for (let t = 0; t < seconds && cues.count("shellBreak") === before; t += STEP) {
      ctx.now += STEP;
      weapon.update(STEP, ctx);
      settle();
    }
  };
  const blasts = () => cues.list.filter((m) => m.name === "shellBlast");
  return { swarm, weapon, cues, ctx, run, blasts, settle };
}

const hurt = (swarm: EnemySwarm, i: number, hp = 1e6): number => hp - swarm.hp[i];

describe("震天雷", () => {
  it("goes off three times, each harder and wider than the last, and then its iron flies about", () => {
    const { swarm, weapon, run, blasts, cues } = duel([[5, 0]]);
    run();
    expect(blasts().map((b) => b.value)).toEqual([1, 2, 3]);
    const sizes = blasts().map((b) => b.size);
    expect(sizes[0]).toBeCloseTo(S.radius);
    expect(sizes[1]).toBeCloseTo(S.radius * S.wider);
    expect(sizes[2]).toBeCloseTo(S.radius * S.wider ** 2);
    const last = cues.list.find((m) => m.name === "shellBreak");
    expect(last?.size).toBeCloseTo(sizes[2] + S.shardReach);
    expect(hurt(swarm, 0)).toBeCloseTo(S.damage * (1 + S.harder + S.harder ** 2) + S.shard, 0);
    expect(weapon.count).toBe(0);
  });

  it("leaps on to where the next ones stand, straight on rather than back", () => {
    const row = [4, 7.6, 11.2].flatMap((x): [number, number][] => [
      [x, 0],
      [x, 0.6],
      [x, -0.6],
    ]);
    const { run, blasts } = duel(row);
    run();
    const at = blasts().map((b) => b.x);
    expect(at[0]).toBeCloseTo(4);
    expect(at[1]).toBeCloseTo(4 + S.leap);
    expect(at[2]).toBeCloseTo(4 + 2 * S.leap);
  });

  it("goes off once more for every burst that fells somebody, twice at most", () => {
    const crowd = Array.from({ length: 60 }, (_, k): [number, number] => [3 + (k % 10) * 0.8, (k / 10) | 0]);
    const { run, blasts } = duel(crowd, 10);
    run();
    expect(blasts()).toHaveLength(S.sure + S.more);
    const one = duel([[4, 0]], 10);
    one.run();
    expect(one.blasts()).toHaveLength(S.sure + 1);
  });

  it("goes for whoever is big, and stays with them; they feel it more", () => {
    const { swarm, run, blasts, settle } = duel([
      [2, 0],
      [2, 0.5],
      [2.5, 0],
      [2.4, 0.6],
    ]);
    const big = swarm.spawnAt(-7, 0, 1e6, deathKnight, 0, 0);
    settle();
    const full = swarm.hp[big];
    run();
    expect(blasts().map((b) => b.x)).toEqual([-7, -7, -7]);
    expect(hurt(swarm, 0)).toBe(0);
    expect(full - swarm.hp[big]).toBeCloseTo(
      S.eliteMul * (S.damage * (1 + S.harder + S.harder ** 2) + S.shard),
      0,
    );
  });

  it("has one more burst in it for every shot more, and is wider with 範圍擴大", () => {
    const { run, blasts } = duel([[5, 0]], 1e6, { extraShots: 2, areaMul: 1.5 });
    run();
    expect(blasts()).toHaveLength(S.sure + 2);
    expect(blasts()[0].size).toBeCloseTo(S.radius * 1.5);
  });

  it("waits while nobody is near, and gives back what flies when it is put away", () => {
    const { swarm, weapon, run, blasts, ctx, settle } = duel([[S.range + 6, 0]], 1e6, {
      effects: new Effects(),
    });
    run(3);
    expect([weapon.count, blasts().length]).toEqual([0, 0]);
    swarm.spawnAt(4, 0, 1e6);
    settle();
    for (let t = 0; t < 2 && weapon.count === 0; t += STEP) {
      ctx.now += STEP;
      weapon.update(STEP, ctx);
    }
    expect(weapon.count).toBe(1);
    weapon.clear(ctx);
    expect(weapon.count).toBe(0);
    expect(blasts()).toHaveLength(0);
  });
});
