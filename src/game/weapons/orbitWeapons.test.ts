import { describe, expect, it } from "vitest";
import { EVOLUTIONS } from "../../content/evolutions";
import { WEAPONS } from "../../content/upgrades";
import { makeSwarm } from "../../test-support/fixtures";
import type { EnemySwarm } from "../EnemySwarm";
import { AxeStorm, GreatAxe, TwinAxes } from "./evolved/axe";
import { HolyRing, ShieldBurst, SpikedShield } from "./evolved/shield";
import { GuardShield } from "./GuardShield";
import { ReturningAxe } from "./ReturningAxe";
import type { CombatContext, Weapon } from "./Weapon";

const STEP = 1 / 60;

interface Arena {
  swarm: EnemySwarm;
  time: { value: number };
}

/** Enemies at fixed spots; with `knockback` 0 they stay put when hit. */
function arena(spots: [number, number][], knockback = 0, hp = 1e5): Arena {
  const { swarm, time } = makeSwarm({ knockback });
  for (const [x, z] of spots) swarm.spawnAt(x, z, hp, 0);
  settle(swarm);
  return { swarm, time };
}

/** Rebuild the query grid; with `dt`, the enemies also move (walk at the hero, or get shoved). */
function settle(swarm: EnemySwarm, dt = 0): void {
  swarm.update(dt, 0, 0, 0.5, 0.25);
}

/**
 * Run weapon `w` (or nothing) for `seconds` with the hero at (0, 0); `each` runs after every frame.
 * With `moving`, the enemies walk and can be shoved.
 */
function run(
  w: Weapon | null,
  { swarm, time }: Arena,
  seconds: number,
  each?: () => void,
  moving = false,
): CombatContext {
  const ctx: CombatContext = { swarm, heroX: 0, heroZ: 0, now: 0, areaMul: 1, cooldownMul: 1 };
  for (let t = 0; t < seconds; t += STEP) {
    ctx.now += STEP;
    time.value = ctx.now;
    w?.update(STEP, ctx);
    settle(swarm, moving ? STEP : 0);
    each?.();
  }
  return ctx;
}

/** How far weapon `w` moved the enemy at `spot` in `seconds`, against where it walked on its own. */
function shoved(w: Weapon, spot: [number, number], seconds: number): number {
  const a = arena([spot], 4);
  const b = arena([spot], 4);
  run(w, a, seconds, undefined, true);
  run(null, b, seconds, undefined, true);
  return Math.hypot(a.swarm.x[0] - b.swarm.x[0], a.swarm.z[0] - b.swarm.z[0]);
}

const lost = (swarm: EnemySwarm, i: number, hp = 1e5): number => hp - swarm.hp[i];

describe("迴旋飛斧", () => {
  it("cuts an enemy on the way out and again on the way back", () => {
    const a = arena([[4, 0]]);
    const axe = new ReturningAxe();
    let wasBack = false;
    // One throw: out 7 m and back takes about 1.2 s, before the next throw at 0.5 + 1.9 s.
    run(axe, a, 2.2, () => {
      wasBack ||= axe.axes.returning > 0;
    });
    expect(wasBack).toBe(true);
    expect(axe.axes.inFlight).toBe(0);
    expect(lost(a.swarm, 0)).toBe(WEAPONS.axe.levels[0].damage * 2);
  });

  it("pierces: every enemy on the line is cut, not just the first", () => {
    const a = arena([
      [2, 0],
      [4, 0],
      [6, 0],
    ]);
    run(new ReturningAxe(), a, 2.2);
    for (let i = 0; i < 3; i++) expect(lost(a.swarm, i)).toBeGreaterThan(0);
  });

  it("throws more axes at higher levels, fanned out", () => {
    const a = arena([[5, 0]]);
    const axe = new ReturningAxe();
    axe.level = 5;
    run(axe, a, 0.6);
    expect(axe.axes.inFlight).toBe(WEAPONS.axe.levels[4].count);
  });

  it("waits with nobody in range", () => {
    const a = arena([[30, 0]]);
    const axe = new ReturningAxe();
    run(axe, a, 2);
    expect(axe.axes.inFlight).toBe(0);
  });
});

describe("迴旋飛斧's forms", () => {
  it("雙刃迴旋 throws all round: an enemy behind the crowd is cut too", () => {
    const a = arena([
      [4, 0],
      [-4, 0],
      [0, 4],
      [0, -4],
    ]);
    run(new TwinAxes(), a, 1.5);
    for (let i = 0; i < 4; i++) expect(lost(a.swarm, i)).toBeGreaterThan(0);
  });

  it("巨斧 hits far harder and shoves the enemies it cuts harder", () => {
    const a = arena([[4, 0.6]]);
    run(new GreatAxe(), a, 0.9);
    expect(lost(a.swarm, 0)).toBeGreaterThanOrEqual(EVOLUTIONS.axe.greatAxe.stats.damage);
    const plain = new ReturningAxe();
    plain.level = 5;
    expect(shoved(new GreatAxe(), [4, 0.6], 0.9)).toBeGreaterThan(shoved(plain, [4, 0.6], 0.9) * 1.5);
  });

  it("斧刃風暴 keeps its axes circling the hero after they come back", () => {
    const s = EVOLUTIONS.axe.axeStorm.stats;
    const a = arena([[5, 0]]);
    const storm = new AxeStorm();
    // Thrown at 0.5 s, out 8 m and back: caught at about 1.7 s, the next throw at 2.1 s. The base
    // axe would be gone by now.
    run(storm, a, 2);
    expect(storm.axes.inFlight).toBe(s.count);
    expect(storm.axes.returning).toBe(s.count);
  });
});

/** What the first shields deal in 4 s to an enemy on their ring, at `cooldownMul`. */
function shieldDamageAt(cooldownMul: number): number {
  const r = WEAPONS.shield.levels[0].orbit;
  const a = arena([[r, 0]]);
  const shield = new GuardShield();
  const ctx: CombatContext = {
    swarm: a.swarm,
    heroX: 0,
    heroZ: 0,
    now: 0,
    areaMul: 1,
    cooldownMul,
  };
  for (let t = 0; t < 4; t += STEP) {
    ctx.now += STEP;
    a.time.value = ctx.now;
    shield.update(STEP, ctx);
    settle(a.swarm);
  }
  return lost(a.swarm, 0);
}

/** How many of 16 enemies standing round a ring of `orbit` are struck in 0.25 s. */
function struckOnRing(w: Weapon, orbit: number): number {
  const spots: [number, number][] = [];
  for (let k = 0; k < 16; k++) {
    const t = (k / 16) * Math.PI * 2;
    spots.push([Math.cos(t) * orbit, Math.sin(t) * orbit]);
  }
  const a = arena(spots);
  run(w, a, 0.25);
  return spots.filter((_, i) => lost(a.swarm, i) > 0).length;
}

/** What weapon `w` deals in 3 s to one enemy on a ring of `orbit`. */
function shieldHurt(w: Weapon, orbit: number): number {
  const a = arena([[orbit, 0]]);
  run(w, a, 3);
  return lost(a.swarm, 0);
}

describe("守護飛盾", () => {
  it("strikes enemies the shields pass and leaves the rest alone", () => {
    const r = WEAPONS.shield.levels[0].orbit;
    const a = arena([
      [r, 0],
      [6, 0],
    ]);
    run(new GuardShield(), a, 2);
    expect(lost(a.swarm, 0)).toBeGreaterThan(0);
    expect(lost(a.swarm, 1)).toBe(0);
  });

  it("shoves the enemies it strikes away from the hero", () => {
    const r = WEAPONS.shield.levels[0].orbit;
    const a = arena([[r + 0.3, 0]], 4);
    const b = arena([[r + 0.3, 0]], 4);
    run(new GuardShield(), a, 1, undefined, true);
    run(null, b, 1, undefined, true);
    expect(Math.hypot(a.swarm.x[0], a.swarm.z[0])).toBeGreaterThan(
      Math.hypot(b.swarm.x[0], b.swarm.z[0]) + 0.5,
    );
  });

  it("spins faster with a faster cooldown", () => {
    expect(shieldDamageAt(0.6)).toBeGreaterThan(shieldDamageAt(1));
  });
});

describe("守護飛盾's forms", () => {
  it("聖盾環 covers more of the ring: more of a circle of enemies is struck at once", () => {
    expect(struckOnRing(new HolyRing(), EVOLUTIONS.shield.holyRing.stats.orbit)).toBeGreaterThan(
      struckOnRing(new GuardShield(), WEAPONS.shield.levels[0].orbit),
    );
  });

  it("尖刺盾 deals more damage than the base shields", () => {
    const base = new GuardShield();
    base.level = 5;
    expect(shieldHurt(new SpikedShield(), EVOLUTIONS.shield.spikedShield.stats.orbit)).toBeGreaterThan(
      shieldHurt(base, WEAPONS.shield.levels[4].orbit) * 1.5,
    );
  });

  it("衝擊盾 flies out to strike enemies far beyond the ring, each once a burst", () => {
    const s = EVOLUTIONS.shield.shieldBurst.stats;
    const r = s.burstOrbit - 0.5;
    const spots: [number, number][] = [];
    for (let k = 0; k < 12; k++) {
      const t = (k / 12) * Math.PI * 2;
      spots.push([Math.cos(t) * r, Math.sin(t) * r]);
    }
    const a = arena(spots);
    const burst = new ShieldBurst();
    let out = false;
    run(burst, a, s.burstTime + 0.1, () => {
      out ||= burst.ring.bursting;
    });
    expect(out).toBe(true);
    const struck = spots.map((_, i) => lost(a.swarm, i)).filter((d) => d > 0);
    expect(struck.length).toBeGreaterThanOrEqual(6);
    for (const d of struck) expect(d).toBe(s.burstDamage);
  });
});
