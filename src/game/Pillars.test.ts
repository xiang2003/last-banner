import { describe, expect, it } from "vitest";
import { BALANCE } from "../content/balance";
import { ENEMY_INDEX } from "../content/enemies";
import { STAGES } from "../content/stages";
import { makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { Pillars } from "./Pillars";

const DEF = STAGES.heaven.pillars!;
const DT = 1 / 60;

function sites(p: Pillars, x: number, z: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  p.forEachPillar(x, z, r, (px, pz) => out.push([px, pz]));
  return out;
}

describe("Pillars", () => {
  it("has none on a stage without them", () => {
    const p = new Pillars();
    p.use(STAGES.swamp.pillars);
    expect(sites(p, 0, 0, 60)).toEqual([]);
    expect(p.light(0, 0, 0, 5, seededRng(1))).toBe(0);
  });

  it("puts the pillars in the same places every run, none at the start", () => {
    const a = new Pillars();
    const b = new Pillars();
    a.use(DEF);
    b.use(DEF);
    const found = sites(a, 10, -25, 50);
    expect(found.length).toBeGreaterThan(8);
    expect(sites(b, 10, -25, 50)).toEqual(found);
    for (const [x, z] of sites(a, 0, 0, 20)) expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(6);
  });

  it("lights pillars near the hero after a warning; the crowd in the light is warded, elites are not", () => {
    const { swarm, time } = makeSwarm();
    const p = new Pillars();
    p.use(DEF);
    expect(p.light(0, 0, 0, 1, seededRng(2))).toBe(1);
    const [x, z] = p.lit;
    expect(Math.hypot(x, z)).toBeLessThanOrEqual(DEF.reach);
    const crowd = swarm.spawnAt(x + 0.5, z, 100, ENEMY_INDEX.gateWarden);
    const elite = swarm.spawnAt(x - 0.5, z, 100, ENEMY_INDEX.marbleColossus);
    const outside = swarm.spawnAt(x + DEF.radius + 1, z, 100, ENEMY_INDEX.gateWarden);
    for (const i of [crowd, elite, outside]) swarm.root(i, 1e9);
    const step = (seconds: number) => {
      for (let t = 0; t < seconds; t += DT) {
        time.value += DT;
        swarm.update(DT, 0, 0, 0.5, 0.25);
        p.update(DT, time.value, 0, 0, 0, swarm, seededRng(3));
      }
    };
    step(DEF.warn * 0.5);
    expect(p.shining(x, z, time.value)).toBe(false);
    expect(swarm.isWarded(crowd)).toBe(false);
    step(DEF.warn * 0.5 + BALANCE.ward.tick + 0.05);
    expect(p.shining(x, z, time.value)).toBe(true);
    expect(swarm.isWarded(crowd)).toBe(true);
    expect(swarm.wardHp[crowd]).toBeCloseTo(100 * DEF.shield);
    expect(swarm.isWarded(elite)).toBe(false);
    expect(swarm.isWarded(outside)).toBe(false);
    step(DEF.seconds);
    expect(p.lit.some((v, k) => k % 4 === 0 && v === x && p.lit[k + 1] === z)).toBe(false);
  });
});

describe("Wards", () => {
  it("take the blows first, then let the rest through, and fade in time", () => {
    const { swarm, time } = makeSwarm();
    const i = swarm.spawnAt(5, 0, 100, ENEMY_INDEX.gateWarden);
    swarm.ward(i, 30, time.value + BALANCE.ward.seconds);
    swarm.damage(i, 20, 0, 0);
    expect(swarm.hp[i]).toBe(100);
    swarm.damage(i, 20, 0, 0);
    expect(swarm.hp[i]).toBe(90);
    expect(swarm.isWarded(i)).toBe(false);
    // A shorter top-up never cuts a ward short; it fades when the longest one ends.
    swarm.ward(i, 30, time.value + 1);
    time.value += BALANCE.ward.seconds + 0.1;
    swarm.damage(i, 10, 0, 0);
    expect(swarm.hp[i]).toBe(80);
  });
});
