import { describe, expect, it } from "vitest";
import { ENEMY_IDS } from "../../../content/enemies";
import { THUNDER_WARDEN } from "../../../content/lands/frost/bosses";
import { CLOUD, HAMMER, ROD } from "../../../content/lands/frost/works";
import { bossBench } from "../../../test-support/bossBench";
import { ULTIMATE } from "../bosses";
import type { ThunderWardenBrain } from "./warden";

/** 雷霆守望者 beside a hero whom nothing kills, his storm open. */
function tempest({ x = 8, seed = 5, opened = true } = {}) {
  const bench = bossBench<ThunderWardenBrain>("thunderWarden", { x, hp: 1e5, seed });
  const { swarm, hero, hazards } = bench;
  hero.maxHp = hero.hp = 1e6;
  const { storm } = hazards.frost;
  if (opened) bench.until(() => storm.rods.length > 0, 5);
  return {
    ...bench,
    storm,
    standing: () => storm.rods.filter((rod) => rod.state === "stands"),
    /** The hero is put down at (hx, hz), and one step goes by. */
    put: (hx: number, hz: number) => {
      hero.position.set(hx, 0, hz);
      bench.step();
    },
    /** He is down to so much of his HP. */
    worn: (share: number) => {
      swarm.hp[bench.at()] = share * swarm.maxHp[bench.at()];
    },
    /** How far he is from the hero. */
    away: () => Math.hypot(swarm.x[bench.at()] - hero.position.x, swarm.z[bench.at()] - hero.position.z),
  };
}

/** Steps until his ultimate is announced; its strike. */
const called = ({ until, hazards }: ReturnType<typeof tempest>) => {
  until(() => hazards.list.some((h) => h.ultimate), ULTIMATE.first + 3);
  return hazards.list.find((h) => h.ultimate)!;
};

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("雷霆守望者's rods", () => {
  it("the storm opens over him, and three rods come down round the hero, all neighbours", () => {
    const { cues, storm, until, standing } = tempest();
    expect(cues.count("frostStorm")).toBe(1);
    expect(storm.rods).toHaveLength(THUNDER_WARDEN.opening);
    until(() => standing().length === 3, 2);
    const [a, b, c] = standing();
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ])
      expect(apart(p, q)).toBeCloseTo(ROD.apart, 5);
    expect(cues.count("frostRod")).toBe(3);
  });

  it("opens as he comes near, and at the latest when the hero runs away from him", () => {
    const near = tempest({ x: THUNDER_WARDEN.opens + 1, opened: false });
    near.until(() => near.storm.rods.length > 0, 9);
    expect(near.away()).toBeCloseTo(THUNDER_WARDEN.opens, 0);
    const far = tempest({ x: 40, opened: false });
    expect(far.until(() => far.storm.rods.length > 0, THUNDER_WARDEN.latest + 0.1)).toBe(true);
  });

  it("there are never more of them than his phase allows, each on a site of its own", () => {
    for (const phase of [0, 1, 2] as const) {
      const { brain, storm, until, worn } = tempest();
      worn(phase === 0 ? 1 : THUNDER_WARDEN.phases[phase - 1]);
      let most = 0;
      let near = Infinity;
      until(() => {
        most = Math.max(most, storm.standing(brain.maker));
        for (const [k, a] of storm.rods.entries())
          for (const b of storm.rods.slice(k + 1)) near = Math.min(near, apart(a, b));
        return false;
      }, 11);
      expect({ phase: brain.phase, most }).toEqual({ phase, most: THUNDER_WARDEN.rods[phase] });
      expect(near).toBeCloseTo(ROD.apart, 5);
    }
  });

  it("lightning runs only between neighbours that stand, along lines that were shown", () => {
    const { brain, storm, hazards, hero, time, until, step } = tempest();
    until(() => storm.lines.length > 0, 9);
    expect(brain.status).toBe("引雷");
    for (const { a, b, mark, left } of storm.lines) {
      expect([a.state, b.state]).toEqual(["stands", "stands"]);
      expect(apart(a, b)).toBeCloseTo(ROD.apart, 5);
      expect(mark).toMatchObject({ role: "strike", shape: "line", width: ROD.lineWidth, by: brain.uid });
      expect(Math.abs(mark.at - time.value - left)).toBeLessThan(0.02);
    }
    // In the middle of the triangle nothing touches the hero; on one of its sides it does.
    const [{ a, b }] = storm.lines;
    const before = hero.hp;
    until(() => storm.lines.length === 0, 2);
    step();
    expect(hero.hp).toBe(before);
    until(() => storm.lines.length > 0 && storm.lines[0].left < 0.1, 9);
    const line = storm.lines.find((l) => l.a === a && l.b === b) ?? storm.lines[0];
    hero.position.set((line.a.x + line.b.x) / 2, 0, (line.a.z + line.b.z) / 2);
    expect(hazards.list).toContain(line.mark);
    const now = hero.hp;
    until(() => hero.hp < now, 0.3);
    expect(now - hero.hp).toBeCloseTo(ROD.lineDamage, 0);
  });

  it("whoever stands beside one for a second topples it: its lines are gone, and he is open to blows", () => {
    const { storm, cues, swarm, until, put, at } = tempest();
    until(() => storm.lines.length > 1, 9);
    const { a: rod } = storm.lines[0];
    const others = storm.lines.filter((l) => l.a !== rod && l.b !== rod).length;
    let seconds = 0;
    until(() => {
      put(rod.x + 0.9, rod.z);
      seconds += 1 / 60;
      return rod.state !== "stands";
    }, 3);
    expect(rod.state).toBe("topples");
    expect(seconds / 2).toBeLessThan(ROD.holds + 0.1);
    // It falls away from the hero.
    expect(Math.cos(rod.way)).toBeCloseTo(-1, 3);
    expect(storm.lines).toHaveLength(others);
    expect(cues.count("frostTopple")).toBe(1);
    expect(swarm.isExposed(at())).toBe(true);
    expect(until(() => !storm.rods.includes(rod), ROD.falls + 0.1)).toBe(true);
  });

  it("a rod the hero has only brushed stands up again", () => {
    const { storm, until, put, standing } = tempest();
    until(() => standing().length > 0, 2);
    const [rod] = standing();
    for (let k = 0; k < 20; k++) put(rod.x + 1, rod.z);
    expect(rod.held).toBeGreaterThan(0.2);
    for (let k = 0; k < 40; k++) put(rod.x + 4, rod.z);
    expect([rod.state, rod.held]).toEqual(["stands", 0]);
    expect(storm.rods).toContain(rod);
  });
});

describe("雷霆守望者's phases", () => {
  it("clouds past two thirds of his HP, and his hammer past one third, each with a word of his", () => {
    const { brain, storm, cues, said, until, step, worn } = tempest();
    until(() => brain.status === "引雷", 9);
    expect([brain.phase, storm.clouds.length]).toEqual([0, 0]);
    worn(0.66);
    step();
    expect([brain.phase, storm.clouds.length]).toEqual([1, THUNDER_WARDEN.clouds[1]]);
    expect(storm.hammer).toBeNull();
    worn(0.33);
    step();
    expect([brain.phase, storm.clouds.length]).toEqual([2, THUNDER_WARDEN.clouds[2]]);
    expect(cues.count("bossPhase")).toBe(2);
    expect(said).toEqual(["烏雲聽令！", "接我一錘！"]);
    // The new thing is the first he does.
    expect(until(() => storm.hammer !== null, 4)).toBe(true);
  });

  it("a cloud's shadow darkens where it stands before lightning falls into it", () => {
    const { storm, cues, time, until, worn, step, hero } = tempest();
    worn(0.6);
    step();
    const strikes = () => cues.count("frostCloud");
    until(() => storm.clouds.some((c) => c.gathers), 9);
    const cloud = storm.clouds.find((c) => c.gathers)!;
    const [x, z, from] = [cloud.x, cloud.z, time.value];
    until(() => strikes() > 0, 3);
    expect(time.value - from).toBeCloseTo(CLOUD.warn, 1);
    expect([cloud.x, cloud.z]).toEqual([x, z]);
    // It wanders after the hero again.
    hero.position.set(x + 30, 0, z);
    const before = cloud.x;
    until(() => false, 1);
    expect(cloud.x - before).toBeGreaterThan(1);
  });

  it("the hammer flies out along its line and comes back through where the hero then stands", () => {
    const { brain, storm, hero, hazards, until, worn, step, put, at, swarm } = tempest();
    worn(0.3);
    step();
    until(() => brain.status === "擲錘", 4);
    const line = hazards.list.find((h) => h.role === "warning" && h.by === brain.uid)!;
    expect(line).toMatchObject({ shape: "line", length: HAMMER.reach, width: HAMMER.width });
    until(() => storm.hammer !== null, 2);
    const hammer = storm.hammer!;
    expect(hammer.dirX).toBeCloseTo(line.dirX, 5);
    // The hero steps aside, and is somewhere else when it turns.
    const [sideX, sideZ] = [-hammer.dirZ, hammer.dirX];
    const spot = { x: hero.position.x + sideX * 4, z: hero.position.z + sideZ * 4 };
    let nearest = Infinity;
    let hit = 0;
    put(spot.x, spot.z);
    until(() => hammer.state !== "out", 2);
    expect(Math.hypot(hammer.x - swarm.x[at()], hammer.z - swarm.z[at()])).toBeCloseTo(HAMMER.reach, 0);
    expect([hammer.bendX, hammer.bendZ]).toEqual([spot.x, spot.z]);
    const hp = hero.hp;
    // Whoever leaves the way it is shown to come back is not touched.
    put(spot.x + sideX * 3, spot.z + sideZ * 3);
    until(() => {
      nearest = Math.min(nearest, Math.hypot(hammer.x - spot.x, hammer.z - spot.z));
      hit = hp - hero.hp;
      // (Nothing but the hammer strikes in this test.)
      for (const h of hazards.list) if (h.role === "strike") h.at = Infinity;
      return storm.hammer === null;
    }, 5);
    expect(nearest).toBeLessThan(0.3);
    expect(hit).toBe(0);
  });

  it("whoever stands still is struck by it as it comes back", () => {
    const { storm, hero, cues, until, worn, step } = tempest();
    worn(0.3);
    step();
    until(() => storm.hammer?.state === "hangs", 5);
    const hp = hero.hp;
    until(() => storm.hammer === null, 4);
    expect(hp - hero.hp).toBeGreaterThanOrEqual(HAMMER.damage * 0.9);
    expect(cues.count("frostCatch")).toBe(1);
  });
});

describe("九天雷落", () => {
  it("spares the ground round one rod that stands, in reach of the hero; the others go", () => {
    const bench = tempest();
    const { brain, storm, hero, cues, said, until, standing } = bench;
    const mark = called(bench);
    const { shelter } = brain;
    expect(said).toEqual(["九天雷落！"]);
    expect(cues.count("ultimate")).toBe(1);
    expect(mark).toMatchObject({ shape: "storm", safe: [shelter!.x, shelter!.z], share: ULTIMATE.share });
    expect([shelter!.state, shelter!.kept]).toEqual(["stands", true]);
    // A slowed hero gets there as well (2.5 m/s).
    const way = apart(shelter!, hero.position) - THUNDER_WARDEN.shelter;
    expect(way / ULTIMATE.warn).toBeLessThan(2.5);
    until(() => standing().length === 1, 3);
    expect(standing()).toEqual([shelter]);
    hero.position.set(shelter!.x + 1, 0, shelter!.z);
    const hp = hero.hp;
    until(() => brain.shelter === null, 4);
    expect(hero.hp).toBe(hp);
    // (Beside it nobody has toppled it either.)
    expect([shelter!.state, shelter!.kept]).toEqual(["stands", false]);
    expect(storm.rods).toContain(shelter);
  });

  it("whoever does not go there loses half their HP", () => {
    const bench = tempest();
    const { hero, until } = bench;
    called(bench);
    until(() => hero.hp < hero.maxHp * 0.6, ULTIMATE.warn + 0.1);
    expect(hero.hp / hero.maxHp).toBeCloseTo(1 - ULTIMATE.share, 2);
  });

  it("whoever has toppled them all has to run to the one he plants anew", () => {
    const bench = tempest();
    const { brain, storm, hazards, until } = bench;
    until(() => {
      for (const rod of storm.rods) if (rod.state === "stands") rod.held = ROD.holds;
      storm.rods.length = 0;
      return hazards.list.some((h) => h.ultimate);
    }, ULTIMATE.first + 3);
    // (Everything was gone in the step in which he called it, too.)
    expect(storm.rods).toHaveLength(0);
    expect(brain.shelter).not.toBeNull();
    const fresh = tempest();
    fresh.until(() => fresh.brain.status === "引雷", 9);
    fresh.storm.rods.length = 0;
    const { x, z } = fresh.hero.position;
    const rod = fresh.storm.shelter(fresh.brain.maker, fresh.time.value, x, z, 5.5, 8.5)!;
    expect(rod.state).toBe("falls");
    expect(apart(rod, { x, z })).toBeLessThan(THUNDER_WARDEN.far);
    fresh.until(() => rod.state === "stands", 1);
    expect(rod).toMatchObject({ state: "stands", kept: true });
  });

  it("neither clouds nor rods nor a hammer come down on whoever runs for shelter", () => {
    const bench = tempest();
    const { brain, storm, cues, until, worn } = bench;
    worn(0.3);
    called(bench);
    expect(storm.hammer).toBeNull();
    const seen = () => [cues.count("frostCloud"), cues.count("frostHammer"), storm.rods.length];
    // (A cloud that had darkened already still strikes.)
    until(() => !storm.clouds.some((c) => c.gathers), 2);
    const [clouds, hammers] = seen();
    until(() => brain.shelter === null, 4);
    expect(seen().slice(0, 2)).toEqual([clouds, hammers]);
  });
});

describe("雷霆守望者 when something else comes between", () => {
  it("lifts no hand while others fight a duel, and goes on afterwards", () => {
    const { brain, storm, hazards, ctx, until, worn, step } = tempest();
    worn(0.5);
    step();
    until(() => storm.lines.length > 0, 9);
    ctx.watching = true;
    step();
    expect([storm.lines.length, storm.clouds.length, storm.hammer]).toEqual([0, 0, null]);
    until(() => storm.rods.length === 0, 4);
    until(() => false, 5);
    expect(hazards.list.filter((h) => h.role === "strike")).toEqual([]);
    ctx.watching = false;
    expect(until(() => storm.lines.length > 0, 15)).toBe(true);
    expect(storm.clouds).toHaveLength(THUNDER_WARDEN.clouds[brain.phase]);
  });

  it("goes on when the field has been cleared of all he had set up, whatever he was doing", () => {
    for (const status of ["引雷", "落雷", "擲錘", "九天雷落"]) {
      const { brain, storm, hazards, until, worn, step } = tempest();
      worn(0.3);
      step();
      expect(until(() => brain.status === status, 40)).toBe(true);
      hazards.clear();
      expect(until(() => storm.lines.length > 0, 25)).toBe(true);
      expect({ status, clouds: storm.clouds.length }).toEqual({ status, clouds: 3 });
    }
  });

  it("splits the ground where there is nobody to call", () => {
    const { brain, swarm, cues, until } = tempest();
    swarm.summonCap = 0;
    until(() => brain.status === "裂地雷" || brain.status === "號令兩軍", 40);
    expect(brain.status).toBe("裂地雷");
    expect(cues.count("summon")).toBe(0);
  });

  it("calls orcs and dwarves by turns", () => {
    const { swarm, cues, until } = tempest();
    const kinds = () => {
      const here = new Set<string>();
      for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i)) here.add(ENEMY_IDS[swarm.kind[i]]);
      return here;
    };
    until(() => cues.count("summon") === 1, 40);
    expect(kinds()).toEqual(new Set(["thunderWarden", "frostGrunt"]));
    until(() => cues.count("summon") === 2, 40);
    expect(kinds()).toEqual(new Set(["thunderWarden", "frostGrunt", "dwarfMiner"]));
  });

  it("falls, and his rods fall away from him; the storm is over, once", () => {
    const { brain, storm, swarm, cues, ctx, until, worn, step, standing, at } = tempest();
    worn(0.5);
    step();
    until(() => standing().length >= 3 && storm.clouds.length > 0, 9);
    const rods = standing();
    const [x, z] = [swarm.x[at()], swarm.z[at()]];
    swarm.damage(at(), 1e9, 0, 0);
    brain.fell(ctx);
    step();
    for (const rod of rods) {
      expect(rod.state).toBe("topples");
      expect(Math.cos(rod.way) * (rod.x - x) + Math.sin(rod.way) * (rod.z - z)).toBeGreaterThan(0);
    }
    expect([storm.lines.length, storm.clouds.length]).toEqual([0, 0]);
    expect(until(() => !storm.busy, 4)).toBe(true);
    expect(cues.count("frostDawn")).toBe(1);
  });

  it("falls as well when nobody tells his brain any more: the run is won", () => {
    const { storm, swarm, cues, until, standing, at } = tempest();
    until(() => standing().length === 3, 3);
    swarm.damage(at(), 1e9, 0, 0);
    expect(until(() => cues.count("frostDawn") === 1, 0.1)).toBe(true);
    expect(until(() => !storm.busy, 4)).toBe(true);
  });
});
