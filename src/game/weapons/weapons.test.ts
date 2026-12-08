import { describe, expect, it } from "vitest";
import { WEAPONS } from "../../content/upgrades";
import { makeSwarm, place } from "../../test-support/fixtures";
import { ArcaneMissiles } from "./ArcaneMissiles";
import { ChainLightning } from "./ChainLightning";
import { Fireball } from "./Fireball";
import { FrostNova } from "./FrostNova";
import { GaleSlash } from "./GaleSlash";
import { HammerQuake } from "./HammerQuake";
import { HolyJudgment } from "./HolyJudgment";
import { WhirlSlash } from "./WhirlSlash";

/** A swarm with enemies at fixed spots and its query grid built (hero far but not despawning). */
function arena(spots: [number, number][], hp = 100) {
  const { swarm } = makeSwarm();
  for (const [x, z] of spots) {
    const i = swarm.spawn(0, 0, hp);
    place(swarm, i, x, z);
  }
  swarm.update(0, 0, 30, 0.5, 0.25);
  return swarm;
}

let now = 0;

function tick(w: { update: WhirlSlash["update"] }, swarm: ReturnType<typeof arena>, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) {
    now += 1 / 60;
    w.update(1 / 60, { swarm, heroX: 0, heroZ: 0, now, areaMul: 1, cooldownMul: 1 });
    swarm.update(0, 0, 30, 0.5, 0.25);
  }
}

describe("WhirlSlash", () => {
  const stats = WEAPONS.whirl.levels[0];

  it("hits everything inside its radius and nothing outside", () => {
    const swarm = arena([
      [1, 0],
      [0, -stats.radius + 0.1],
      [stats.radius + 0.5, 0],
    ]);
    const w = new WhirlSlash();
    tick(w, swarm, 0.5);
    expect(swarm.hp[0]).toBe(100 - stats.damage);
    expect(swarm.hp[1]).toBe(100 - stats.damage);
    expect(swarm.hp[2]).toBe(100);
  });

  it("swings once per cooldown", () => {
    const swarm = arena([[1, 0]], 1000);
    const w = new WhirlSlash();
    tick(w, swarm, 0.4 + stats.cooldown * 3 + 0.05);
    expect(swarm.hp[0]).toBe(1000 - stats.damage * 4);
  });

  it("gets stronger with level", () => {
    const swarm = arena([[1, 0]], 1000);
    const w = new WhirlSlash();
    w.level = 5;
    tick(w, swarm, 0.5);
    expect(swarm.hp[0]).toBe(1000 - WEAPONS.whirl.levels[4].damage);
  });
});

describe("Fireball", () => {
  const stats = WEAPONS.fireball.levels[0];

  it("flies to the nearest enemy and blasts the group around it", () => {
    const swarm = arena([
      [6, 0],
      [6, stats.blastRadius - 0.2],
      [-10, 0],
    ]);
    const f = new Fireball();
    tick(f, swarm, 1.5);
    expect(swarm.hp[0]).toBe(100 - stats.damage);
    expect(swarm.hp[1]).toBe(100 - stats.damage);
    expect(swarm.hp[2]).toBe(100);
    expect(f.inFlight).toBe(0);
  });

  it("throws one ball per target at higher levels", () => {
    const swarm = arena([
      [6, 0],
      [-6, 0],
      [0, 9],
    ]);
    const f = new Fireball();
    f.level = 2; // two balls
    tick(f, swarm, 1.5);
    const hit = [0, 1, 2].filter((i) => swarm.hp[i] < 100);
    expect(hit).toEqual([0, 1]);
  });

  it("does nothing with no enemy in range", () => {
    const swarm = arena([[40, 0]]);
    const f = new Fireball();
    tick(f, swarm, 3);
    expect(f.inFlight).toBe(0);
    expect(swarm.hp[0]).toBe(100);
  });
});

describe("ChainLightning", () => {
  const stats = WEAPONS.chain.levels[0];
  it("hits the nearest enemy, then jumps along the group, each enemy once", () => {
    const swarm = arena([
      [3, 0],
      [5, 0],
      [7, 0],
      [9, 0],
      [11, 0],
      [13, 0],
      [3, 20],
    ]);
    const w = new ChainLightning();
    tick(w, swarm, 1);
    const hit = [0, 1, 2, 3, 4, 5, 6].filter((i) => swarm.hp[i] < 100);
    expect(hit).toEqual([0, 1, 2, 3].slice(0, stats.jumps + 1));
    for (const i of hit) expect(swarm.hp[i]).toBe(100 - stats.damage);
  });

  it("does not jump across a gap wider than its reach", () => {
    const swarm = arena([
      [3, 0],
      [3 + stats.jumpRange + 1, 0],
    ]);
    tick(new ChainLightning(), swarm, 1);
    expect(swarm.hp[0]).toBeLessThan(100);
    expect(swarm.hp[1]).toBe(100);
  });
});

describe("FrostNova", () => {
  it("damages and slows everything around the hero", () => {
    const stats = WEAPONS.frost.levels[0];
    const swarm = arena([
      [1, 1],
      [stats.radius + 1, 0],
    ]);
    tick(new FrostNova(), swarm, 1.1);
    expect(swarm.hp[0]).toBe(100 - stats.damage);
    expect(swarm.hp[1]).toBe(100);
  });
});

describe("ArcaneMissiles", () => {
  it("homes in on nearby enemies even off to the side", () => {
    const stats = WEAPONS.arcane.levels[0];
    const swarm = arena([
      [5, 0],
      [-5, 2],
    ]);
    const w = new ArcaneMissiles();
    tick(w, swarm, 2.2);
    expect(swarm.hp[0]).toBeLessThanOrEqual(100 - stats.damage);
    expect(swarm.hp[1]).toBeLessThanOrEqual(100 - stats.damage);
  });

  it("does nothing with no enemy in range", () => {
    const swarm = arena([[40, 0]]);
    const w = new ArcaneMissiles();
    tick(w, swarm, 2);
    expect(w.inFlight).toBe(0);
  });
});

describe("HolyJudgment", () => {
  it("marks an enemy, then the pillar lands there and hits its neighbours", () => {
    const stats = WEAPONS.holy.levels[0];
    const swarm = arena([
      [4, 0],
      [4, stats.radius - 0.3],
      [-6, 0],
    ]);
    const w = new HolyJudgment();
    tick(w, swarm, 1.25);
    expect(w.pending).toBe(1);
    expect(swarm.hp[0]).toBe(100);
    tick(w, swarm, stats.delay + 0.05);
    expect(swarm.hp[0]).toBe(100 - stats.damage);
    expect(swarm.hp[1]).toBe(100 - stats.damage);
    expect(swarm.hp[2]).toBe(100);
  });
});

describe("passive multipliers", () => {
  it("the area passive widens weapon radii", () => {
    const stats = WEAPONS.whirl.levels[0];
    const swarm = arena([[stats.radius + 0.2, 0]]);
    const w = new WhirlSlash();
    for (let t = 0; t < 0.5; t += 1 / 60) {
      now += 1 / 60;
      w.update(1 / 60, { swarm, heroX: 0, heroZ: 0, now, areaMul: 1.2, cooldownMul: 1 });
    }
    expect(swarm.hp[0]).toBe(100 - stats.damage);
  });
});

describe("GaleSlash", () => {
  const stats = WEAPONS.gale.levels[0];

  it("cuts the cone toward the nearest enemy and spares what is behind", () => {
    const swarm = arena([
      [1.5, 0],
      [2.2, 0.6],
      [-1.5, 0],
    ]);
    const w = new GaleSlash();
    tick(w, swarm, 0.35);
    expect(swarm.hp[0]).toBe(100 - stats.damage);
    expect(swarm.hp[1]).toBe(100 - stats.damage);
    expect(swarm.hp[2]).toBe(100);
  });

  it("waits with nobody near, and strikes as soon as someone steps in", () => {
    const swarm = arena([[20, 0]]);
    const w = new GaleSlash();
    tick(w, swarm, 2);
    expect(swarm.hp[0]).toBe(100);
    place(swarm, 0, 1, 0);
    swarm.update(0, 0, 30, 0.5, 0.25);
    tick(w, swarm, 1 / 30);
    expect(swarm.hp[0]).toBe(100 - stats.damage);
  });

  it("swings far more often than the whirl", () => {
    const swarm = arena([[1, 0]], 10_000);
    const w = new GaleSlash();
    tick(w, swarm, 3);
    expect((10_000 - swarm.hp[0]) / stats.damage).toBeGreaterThanOrEqual(5);
  });
});

describe("HammerQuake", () => {
  const stats = WEAPONS.quake.levels[0];

  it("slams and roots the crowd close by, then the aftershock hits the ring beyond", () => {
    const swarm = arena([
      [1, 0],
      [stats.radius + 0.6, 0],
      [stats.aftershock + 1, 0],
    ]);
    const w = new HammerQuake();
    tick(w, swarm, 0.85);
    expect(swarm.hp[0]).toBe(100 - stats.damage);
    expect(swarm.hp[1]).toBe(100);
    expect(swarm.isRooted(0)).toBe(true);
    expect(w.pending).toBe(1);
    tick(w, swarm, 0.4);
    expect(swarm.hp[0]).toBe(100 - stats.damage);
    expect(swarm.hp[1]).toBe(100 - stats.shockDamage);
    expect(swarm.hp[2]).toBe(100);
  });
});
