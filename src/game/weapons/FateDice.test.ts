import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { EVOLUTIONS } from "../../content/evolutions";
import { FUSIONS } from "../../content/fusions";
import { WEAPONS } from "../../content/upgrades";
import { showFace, TOPS } from "../../render/vfx/dieFaces";
import { makeSwarm } from "../../test-support/fixtures";
import { seededRng } from "../../util/rng";
import { CueLog, type CueName } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";
import { ColossalDie, Jackpot, LoadedDice, read } from "./evolved/dice";
import { blast, DiceTray, FateDice } from "./FateDice";
import { Windfall } from "./fused/Windfall";
import type { CombatContext, Weapon } from "./Weapon";

const STEP = 1 / 60;

function arena(spots: [number, number][], hp = 1e6): EnemySwarm {
  const { swarm } = makeSwarm({ knockback: 0 });
  for (const [x, z] of spots) swarm.spawnAt(x, z, hp, 0);
  swarm.update(0, 0, 0, 0.5, 0.25);
  return swarm;
}

/** The world a weapon is tried in; every die shows `pips` unless there is a seed. */
function world(swarm: EnemySwarm, pips = 0): Omit<CombatContext, "cues"> & { cues: CueLog } {
  const rng = pips > 0 ? () => (pips - 0.5) / 6 : seededRng(7);
  return { swarm, cues: new CueLog(), heroX: 0, heroZ: 0, now: 0, areaMul: 1, cooldownMul: 1, rng };
}

function run(w: Weapon, ctx: CombatContext, seconds: number): void {
  for (let t = 0; t < seconds; t += STEP) {
    ctx.now += STEP;
    w.update(STEP, ctx);
    ctx.swarm.update(0, 0, 0, 0.5, 0.25);
  }
}

const lost = (swarm: EnemySwarm, i: number) => 1e6 - swarm.hp[i];
const of = (cues: CueLog, name: CueName) => cues.list.filter((c) => c.name === name);
/** What the dice showed, in order. */
const shown = (cues: CueLog) => of(cues, "diceLand").map((c) => c.value);

describe("命運骰子", () => {
  it("shows every number, and never less than 4 after a 1", () => {
    const tray = new DiceTray();
    const ctx = world(arena([]));
    const rolls = Array.from({ length: 4000 }, () => tray.roll(ctx));
    expect([...new Set(rolls)].toSorted()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rolls.filter((n, k) => rolls[k - 1] === 1 && n < 4)).toEqual([]);
  });

  it("hits harder and wider the more pips it shows", () => {
    const dealt = [1, 3, 6].map((pips) => {
      const swarm = arena([
        [0, 0],
        [2.1, 0],
      ]);
      blast(world(swarm), 0, 0, 35, 2, pips);
      return [Math.round(lost(swarm, 0)), lost(swarm, 1) > 0];
    });
    expect(dealt).toEqual([
      [10, false],
      [30, false],
      [60, true],
    ]);
  });

  it("goes on from a 6 to somebody else, as often as its level says", () => {
    const spots: [number, number][] = [
      [3, 0],
      [6, 0],
      [3, 4],
    ];
    for (const level of [1, 5]) {
      const w = new FateDice();
      w.level = level;
      const { count, rerolls } = WEAPONS.dice.levels[level - 1];
      // (One throw, and no other after it.)
      const ctx = { ...world(arena(spots), 6), cooldownMul: 1e6 };
      run(w, ctx, 4);
      expect(of(ctx.cues, "diceSix")).toHaveLength(count * rerolls);
      expect(shown(ctx.cues)).toHaveLength(count * (1 + rerolls));
    }
  });

  it("puts every die on the one there is", () => {
    const ctx = world(arena([[3, 0]]), 3);
    const w = new FateDice();
    w.level = 5;
    run(w, ctx, 1.5);
    const { count, damage } = WEAPONS.dice.levels[4];
    expect(lost(ctx.swarm, 0)).toBeCloseTo((count * damage * 3) / 3.5, 0);
  });
});

describe("its forms", () => {
  it("豹子 reads its hand, and three of a kind shake everyone around", () => {
    expect([read([2, 2, 5]), read([4, 2, 3]), read([6, 6, 6]), read([1, 3, 6]), read([5, 1, 5])]).toEqual([
      "pair",
      "straight",
      "triple",
      "nothing",
      "pair",
    ]);
    const { damage, triple, wave } = EVOLUTIONS.dice.jackpot.stats;
    const swarm = arena([
      [3, 0],
      [3 - wave + 0.6, 0],
    ]);
    const ctx = world(swarm, 4);
    run(new Jackpot(), ctx, 1.4);
    expect(of(ctx.cues, "diceTriple")).toHaveLength(1);
    expect(lost(swarm, 1)).toBeCloseTo((damage * triple * 4) / 3.5, 0);
  });

  it("灌鉛骰 never shows less than 4, and stops after its last 6", () => {
    const ctx = world(
      arena([
        [3, 0],
        [6, 0],
      ]),
    );
    run(new LoadedDice(), ctx, 60);
    expect(new Set(shown(ctx.cues))).toEqual(new Set([4, 5, 6]));
    const sixes = { ...world(ctx.swarm, 6), cooldownMul: 1e6 };
    run(new LoadedDice(), sixes, 9);
    const { count, rerolls } = EVOLUTIONS.dice.loaded.stats;
    expect(shown(sixes.cues)).toHaveLength(count * (1 + rerolls));
  });

  it("巨骰 runs over who is on the way once, and stops where its target stands", () => {
    const { crush, damage } = EVOLUTIONS.dice.colossal.stats;
    const { swarm } = makeSwarm({ knockback: 0 });
    swarm.spawnAt(2.4, 0, 1e6, 0);
    swarm.spawnAt(8, 0, 1e6, 0);
    swarm.invulnerable[0] = 0;
    swarm.update(0, 0, 0, 0.5, 0.25);
    const ctx = world(swarm, 3);
    const w = new ColossalDie();
    run(w, ctx, 0.62);
    ctx.cooldownMul = 1e6;
    run(w, ctx, 2);
    const [{ x }] = of(ctx.cues, "diceLand");
    const target = Math.abs(x - 8) < 1 ? 1 : 0;
    expect(lost(swarm, target)).toBeCloseTo(crush + (damage * 3) / 3.5, 0);
    expect(Math.abs(x - swarm.x[target])).toBeLessThan(0.8);
  });
});

describe("天降橫財", () => {
  it("saves up every pip, then pays: a wave over everyone near, and gems", () => {
    const { pot, wave, gems, prize } = FUSIONS.windfall.stats;
    const swarm = arena([
      [2, 0],
      [-wave + 0.5, 0],
    ]);
    const found: number[] = [];
    const field = { x: new Float32Array(0), z: new Float32Array(0), count: 0 };
    const ctx = world(swarm, 5);
    ctx.gems = { ...field, drop: (x, z) => found.push(Math.hypot(x, z)) };
    // (The far one stands out of the dice's reach.)
    const w = new Windfall();
    run(w, ctx, 20);
    const wins = of(ctx.cues, "windfall").length;
    const pips = shown(ctx.cues).reduce((a, b) => a + b, 0);
    expect(wins).toBe(Math.floor(pips / pot));
    expect(w.pot).toBe(pips % pot);
    expect(found).toHaveLength(wins * gems);
    expect(Math.max(...found)).toBeLessThan(5);
    expect(lost(swarm, 1)).toBeCloseTo(wins * prize, 0);
    // Every win drops one huge golden die where they stand thickest (the last may still be falling).
    const crowns = of(ctx.cues, "colossalDie").length;
    expect([wins, wins - 1]).toContain(crowns);
    expect(crowns).toBeGreaterThan(0);
  });
});

describe("the die itself", () => {
  it("lies with its number on top, however it was thrown", () => {
    const lies = new THREE.Quaternion();
    for (let pips = 1; pips <= 6; pips++) {
      // The face that number is on, in the die's own terms.
      const face = new THREE.Vector3(0, 1, 0).applyQuaternion(TOPS[pips - 1].clone().invert());
      showFace(lies, pips, pips * 1.3, 0);
      expect(face.clone().applyQuaternion(lies).y).toBeCloseTo(1, 5);
      // Half a turn before that, it was the one below.
      showFace(lies, pips, pips * 1.3, Math.PI);
      expect(face.applyQuaternion(lies).y).toBeCloseTo(-1, 5);
    }
  });

  it("has seven pips on every two faces that lie opposite each other", () => {
    const up = new THREE.Vector3(0, 1, 0);
    const faces = TOPS.map((q) => up.clone().applyQuaternion(q.clone().invert()));
    for (const k of [0, 1, 2]) expect(faces[k].dot(faces[5 - k])).toBeCloseTo(-1, 5);
  });
});
