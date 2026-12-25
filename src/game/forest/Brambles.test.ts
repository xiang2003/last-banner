import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { STAGES } from "../../content/stages";
import { makeSwarm, place } from "../../test-support/fixtures";
import { Brambles } from "./Brambles";

const DT = 1 / 60;
const DEF = STAGES.forest.brambles!;

function field() {
  const { swarm, time } = makeSwarm();
  const brambles = new Brambles();
  brambles.use(DEF);
  const bushes: { x: number; z: number; key: number }[] = [];
  brambles.forEachBush(0, 0, 40, (x, z, key) => bushes.push({ x, z, key }));
  const wait = (seconds: number, x = 0, z = 0) => {
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      brambles.update(DT, time.value, x, z, swarm);
    }
  };
  return { swarm, time, brambles, bushes, wait };
}

describe("brambles", () => {
  it("grow at the same spots every run, clear of the start, each bush once", () => {
    const { bushes } = field();
    expect(bushes).toEqual(field().bushes);
    expect(bushes.length).toBeGreaterThan(60);
    expect(new Set(bushes.map((b) => b.key)).size).toBe(bushes.length);
    for (const { x, z } of bushes) expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(6);
  });

  it("slow the hero, until a blow cuts them; they grow back", () => {
    const { brambles, bushes, wait } = field();
    const [{ x, z }] = bushes;
    expect(brambles.slowAt(x, z)).toBe(DEF.slow);
    expect(brambles.slowAt(0, 0)).toBe(1);
    brambles.heard("whirl", x + 1, z, 2);
    expect(brambles.slowAt(x, z)).toBe(1);
    wait(DEF.regrow - 1);
    expect(brambles.slowAt(x, z)).toBe(1);
    wait(1.5);
    expect(brambles.slowAt(x, z)).toBe(DEF.slow);
  });

  it("are cut along a thrust, not by what is only announced", () => {
    const { brambles, bushes } = field();
    const [{ x, z }] = bushes;
    brambles.heard("meteorFall", x, z, 3, 1);
    expect(brambles.slowAt(x, z)).toBe(DEF.slow);
    brambles.heard("lanceThrust", x - 4, z, 5, 0);
    expect(brambles.slowAt(x, z)).toBe(1);
  });

  it("slow the common crowd in them, not the elites", () => {
    const { swarm, brambles, bushes, wait } = field();
    const { x, z } = bushes.find((b) => Math.hypot(b.x, b.z) < 14)!;
    const common = swarm.spawnAt(x, z, 100, ENEMY_INDEX.skeleton);
    const giant = swarm.spawnAt(x, z, 100, ENEMY_INDEX.armoredGiant);
    for (const i of [common, giant]) place(swarm, i, x, z);
    swarm.update(DT, x + 12, z, 0.5, 0.25);
    for (const i of [common, giant]) place(swarm, i, x, z);
    wait(0.3);
    expect(swarm.isChilled(common)).toBe(true);
    expect(swarm.isChilled(giant)).toBe(false);
    expect(brambles.version).toBeGreaterThan(0);
  });
});
