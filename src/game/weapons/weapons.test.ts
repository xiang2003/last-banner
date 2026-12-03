import { describe, expect, it } from "vitest";
import { WEAPONS } from "../../content/upgrades";
import { makeSwarm, place } from "../../test-support/fixtures";
import { Fireball } from "./Fireball";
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

function tick(w: { update: WhirlSlash["update"] }, swarm: ReturnType<typeof arena>, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) {
    w.update(1 / 60, { swarm, heroX: 0, heroZ: 0 });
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
