import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../../content/enemies";
import { GROVE, SEASON_DEFS, SEASONS } from "../../../content/lands/forest/seasons";
import { bossBench } from "../../../test-support/bossBench";
import { Hazards } from "../../Hazards";
import { ULTIMATE } from "../bosses";
import type { GroveLordBrain } from "./grove";

const bench = () => {
  const b = bossBench<GroveLordBrain>("groveLord");
  b.hero.immortal = true;
  return b;
};
type Bench = ReturnType<typeof bench>;

/** On to season `n`, past the turning of the year. */
function reach(b: Bench, n: number): void {
  b.step();
  while (b.brain.season < n) {
    b.swarm.hp[b.at()] = b.swarm.maxHp[b.at()] * (1 - (b.brain.season + 1) / 4);
    b.until(() => b.time.value > b.brain.turnsUntil + 0.05);
    b.step();
  }
  b.until(() => b.time.value > b.brain.turnsUntil + 0.05);
}

describe("古森之主", () => {
  it("has a season for every quarter of his HP, says so, and none is skipped", () => {
    const b = bench();
    b.step();
    expect(b.brain.now).toBe("spring");
    b.swarm.hp[b.at()] = b.swarm.maxHp[b.at()] * 0.76;
    b.step();
    expect(b.brain.now).toBe("spring");
    // One mighty blow takes him past two seasons: he goes through them all the same.
    b.swarm.hp[b.at()] = b.swarm.maxHp[b.at()] * 0.2;
    b.step();
    expect(b.brain.now).toBe("summer");
    expect(b.swarm.hp[b.at()] / b.swarm.maxHp[b.at()]).toBeCloseTo(0.75);
    expect(b.swarm.invulnerable[b.at()]).toBe(1);
    b.until(() => b.swarm.invulnerable[b.at()] === 0, 3);
    reach(b, 3);
    expect(b.brain.now).toBe("winter");
    expect(b.said.filter((t) => t[1] === "：")).toEqual(SEASONS.map((id) => SEASON_DEFS[id].line));
    for (const cue of ["seasonSpring", "seasonSummer", "seasonAutumn", "seasonWinter"] as const)
      expect(b.cues.count(cue)).toBe(1);
    expect(b.cues.count("bossPhase")).toBe(3);
  });

  it("spring: saplings heal him, and a foot on them ends that", () => {
    const b = bench();
    b.step();
    const { saplings } = b.brain;
    expect(saplings).toHaveLength(GROVE.saplings.ring);
    const hp = () => b.swarm.hp[b.at()];
    b.swarm.hp[b.at()] = 800;
    b.until(() => saplings[0].age > GROVE.saplings.grows + 1);
    expect(hp()).toBeGreaterThan(800);
    const [first] = saplings;
    b.hero.position.set(first.x, 0, first.z);
    b.step();
    expect(saplings).not.toContain(first);
    expect(b.cues.count("saplingTrodden")).toBe(1);
    while (saplings.length > 0) {
      b.hero.position.set(saplings[0].x, 0, saplings[0].z);
      b.step();
    }
    const healed = hp();
    b.step();
    expect(hp()).toBe(healed);
  });

  it("no sapling heals him for ever", () => {
    const b = bench();
    b.step();
    b.swarm.hp[b.at()] = 780;
    // Far off, nobody treads on any.
    for (let t = 0; t < 60; t += b.dt) b.step();
    expect(b.brain.saplings.length).toBeLessThanOrEqual(GROVE.saplings.most);
    expect(b.swarm.hp[b.at()] - 780).toBeLessThanOrEqual(
      1000 * GROVE.saplings.gives * GROVE.saplings.most + 1,
    );
  });

  it("summer: at noon everything burns but the moving shadow, which can be reached and followed", () => {
    const b = bench();
    reach(b, 1);
    expect(b.until(() => b.brain.shadeAt > 0, 30)).toBe(true);
    const { shadow } = b.brain;
    const off = () => Math.hypot(shadow.x - b.hero.position.x, shadow.z - b.hero.position.z);
    expect(off()).toBeLessThan(GROVE.noon.from + 0.5);
    const from = { ...shadow };
    let fire = 0;
    b.until(() => {
      // A slow hero on a phone goes after it.
      const d = off();
      if (d > 0.5) b.hero.position.x += ((shadow.x - b.hero.position.x) / d) * 4.3 * b.dt;
      if (d > 0.5) b.hero.position.z += ((shadow.z - b.hero.position.z) / d) * 4.3 * b.dt;
      fire = Math.max(fire, b.hazards.heroFire);
      return b.time.value >= b.brain.glareUntil;
    }, 8);
    expect(fire).toBe(0);
    expect(Math.hypot(shadow.x - from.x, shadow.z - from.z)).toBeGreaterThan(3);
  });

  it("summer: whoever stays out in the light burns", () => {
    const b = bench();
    reach(b, 1);
    b.until(() => b.brain.glareAt > 0 && b.time.value > b.brain.glareAt + 0.2, 30);
    b.hero.position.x = b.brain.shadow.x + GROVE.noon.shadow + 2;
    b.hero.position.z = b.brain.shadow.z;
    b.step();
    b.step();
    expect(b.hazards.heroFire).toBe(GROVE.burn.noon);
  });

  it("autumn: the leaves fly down the lanes that were shown, and never through the gaps", () => {
    const b = bench();
    reach(b, 2);
    b.until(() => b.hazards.list.some((h) => h.role === "warning"), 12);
    const lanes = b.hazards.list.filter((h) => h.role === "warning").map((h) => ({ ...h, safe: [] }));
    expect(lanes).toHaveLength(GROVE.gusts.gaps + 1);
    b.until(() => b.hazards.shotCount > 0, 4);
    const { shotCount, shotX, shotZ } = b.hazards;
    expect(shotCount).toBe(GROVE.gusts.leaves - GROVE.gusts.gaps * GROVE.gusts.gap);
    for (let s = 0; s < shotCount; s++)
      expect(lanes.some((h) => Hazards.contains(h, shotX[s], shotZ[s], 0))).toBe(true);
    // There is a gap wide enough near enough.
    const { dirX, dirZ } = lanes[0];
    const free: number[] = [];
    for (let p = -8; p <= 8; p += 0.1)
      if (!lanes.some((h) => Hazards.contains(h, -dirZ * p, dirX * p, 0.5))) free.push(Math.abs(p));
    expect(Math.min(...free)).toBeLessThan(6);
  });

  it("winter: a root runs to the hero, stops, and only then bursts; the ground is cold", () => {
    const b = bench();
    reach(b, 3);
    const strike = () => b.hazards.list.find((h) => h.role === "strike" && h.shape === "circle");
    expect(b.until(() => strike() !== undefined, 12)).toBe(true);
    const mark = { ...strike()!, safe: [] };
    expect(mark.at - mark.born).toBeCloseTo(GROVE.roots.stops);
    expect(Math.hypot(mark.x - b.hero.position.x, mark.z - b.hero.position.z)).toBeLessThan(1);
    expect(b.hazards.heroSlow).toBe(GROVE.frost.slow);
    // The slowest hero gets out of it even over the cold ground.
    expect(4.3 * GROVE.frost.slow * mark.at - 4.3 * GROVE.frost.slow * mark.born).toBeGreaterThan(
      GROVE.roots.radius + 0.5,
    );
  });

  it("萬木歸根 spares the ground round the living saplings, and nothing else", () => {
    const b = bench();
    expect(b.until(() => b.brain.rootsUntil > 0, 14)).toBe(true);
    expect(b.time.value).toBeCloseTo(ULTIMATE.first, 0);
    const storm = b.hazards.list.find((h) => h.ultimate)!;
    expect(storm.safe).toHaveLength(b.brain.saplings.length * 2);
    for (const p of b.brain.saplings) expect(Hazards.contains(storm, p.x, p.z, 0.5)).toBe(false);
    const { x, z } = b.brain.saplings[0];
    expect(Hazards.contains(storm, x, z, 0.5)).toBe(false);
    expect(Hazards.contains(storm, storm.x + 9, storm.z + 9, 0.5)).toBe(true);
  });

  it("with every sapling trodden down there is one place left, and it can be reached", () => {
    const b = bench();
    b.until(() => {
      b.brain.saplings.length = 0;
      return b.brain.rootsUntil > 0;
    }, 14);
    const storm = b.hazards.list.find((h) => h.ultimate)!;
    expect(storm.safe).toHaveLength(2);
    const [x, z] = storm.safe;
    const way = Math.hypot(x - b.hero.position.x, z - b.hero.position.z) - GROVE.ultimate.circle + 0.5;
    expect(way).toBeLessThan(4.3 * GROVE.frost.slow * ULTIMATE.warn * 0.7);
  });

  it("breaks nothing where nobody can be called, and leaves nothing behind", () => {
    const b = bench();
    b.swarm.summonCap = 0;
    for (const n of [1, 2, 3]) {
      reach(b, n);
      for (let t = 0; t < 8; t += b.dt) b.step();
    }
    expect(b.swarm.alive).toBe(1);
    b.swarm.damage(b.at(), 1e9, 0, 0);
    b.brain.fell(b.ctx);
    b.step();
    expect(b.hazards.list.filter((h) => h.role !== "warning")).toHaveLength(0);
    expect(b.brain.saplings).toHaveLength(0);
  });

  it("calls saplings that walk in spring, and scouts in autumn", () => {
    const b = bench();
    const met = () => new Set(b.swarm.kind.subarray(0, b.swarm.count));
    for (let t = 0; t < 11; t += b.dt) b.step();
    expect(met()).toContain(ENEMY_INDEX.treeling);
    reach(b, 2);
    for (let t = 0; t < 3; t += b.dt) b.step();
    expect(met()).toContain(ENEMY_INDEX.forester);
  });
});
