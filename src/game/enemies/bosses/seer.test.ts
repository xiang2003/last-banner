import { describe, expect, it } from "vitest";
import { ENEMY_IDS, ENEMY_INDEX } from "../../../content/enemies";
import { ORC_SEER } from "../../../content/lands/frost/bosses";
import { AVALANCHE, TOTEM } from "../../../content/lands/frost/works";
import { bossBench } from "../../../test-support/bossBench";
import type { Slide } from "./frostSnow";
import { OrcSeerBrain } from "./seer";

const GRUNT = ENEMY_INDEX.frostGrunt;

/** 獸人先知 beside a hero whom nothing kills. */
function mountain({ x = 7, hp = 1000 } = {}) {
  const bench = bossBench<OrcSeerBrain>("orcSeer", { x, hp });
  bench.hero.maxHp = bench.hero.hp = 1e6;
  const { snow } = bench.hazards.frost;
  return {
    ...bench,
    snow,
    /** Steps until he calls the mountain; the avalanche to come. */
    called: (): Slide => {
      bench.until(() => snow.slides.length > 0, 15);
      return snow.slides[0];
    },
    /** One of the crowd at (ex, ez). */
    grunt: (ex: number, ez: number, life = 1e4) => {
      const uid = bench.swarm.uid[bench.swarm.spawnAt(ex, ez, life, GRUNT)];
      return () => bench.swarm.indexOf(uid);
    },
  };
}

/** He has raised them. */
function bones() {
  const bench = mountain();
  const { snow, until } = bench;
  until(() => snow.totems.length > 0 && snow.totems.every((t) => t.state === "stands"), 20);
  return bench;
}

/** How far (x, z) is from the middle of the lane of `slide`, and how far along it. */
const inLane = ({ x, z, dirX, dirZ }: Slide, px: number, pz: number) => ({
  aside: Math.abs((px - x) * dirZ - (pz - z) * dirX),
  along: (px - x) * dirX + (pz - z) * dirZ,
});

describe("獸人先知's avalanche", () => {
  it("is called through where the hero stands, square to his way to them; he himself stands clear of it", () => {
    const { called, hazards, brain, swarm, at, cues, hero } = mountain();
    const slide = called();
    expect([slide.x, slide.z]).toEqual([hero.position.x, hero.position.z]);
    expect(inLane(slide, swarm.x[at()], swarm.z[at()]).aside).toBeGreaterThan(AVALANCHE.half + 1);
    const lane = hazards.list.find((h) => h.by === brain.uid)!;
    expect(lane).toMatchObject({
      role: "warning",
      shape: "line",
      width: AVALANCHE.half,
      length: AVALANCHE.reach * 2,
    });
    expect(brain.status).toBe("召喚雪崩");
    expect(cues.count("frostCall")).toBe(1);
  });

  it("snow trickles onto the lane all the while, then the front sweeps through from one end to the other", () => {
    const { called, until, cues, snow, time } = mountain();
    const slide = called();
    const from = time.value;
    until(() => slide.state === "runs", 4);
    expect(time.value - from).toBeCloseTo(AVALANCHE.warn, 1);
    expect(cues.count("frostTrickle")).toBeGreaterThan(15);
    expect(slide.front).toBeLessThan(-AVALANCHE.reach + 1);
    until(() => snow.slides.length === 0, 5);
    expect(slide.front).toBeGreaterThanOrEqual(AVALANCHE.reach);
    expect(cues.count("frostAvalanche")).toBeGreaterThan(20);
  });

  it("carries the hero off who stays in it, and leaves alone who has walked out of it", () => {
    const stays = mountain();
    const slide = stays.called();
    stays.until(() => stays.snow.slides.length === 0, 8);
    const { hero } = stays;
    expect(1e6 - hero.hp).toBeCloseTo(AVALANCHE.damage, 0);
    expect(inLane(slide, hero.position.x, hero.position.z).along).toBeGreaterThan(2);
    const walks = mountain();
    const other = walks.called();
    for (let t = 0; t < 1.2; t += walks.dt) walks.step(-4, 0);
    const { x, z } = walks.hero.position;
    expect(inLane(other, x, z).aside).toBeGreaterThan(AVALANCHE.half);
    walks.until(() => walks.snow.slides.length === 0, 8);
    expect(walks.hero.hp).toBe(1e6);
    expect([walks.hero.position.x, walks.hero.position.z]).toEqual([x, z]);
  });

  it("asks nobody whose side they are on: his own people in the lane are struck and carried on", () => {
    const { called, grunt, swarm, snow, until, at } = mountain();
    const slide = called();
    until(() => slide.state === "runs", 4);
    const [inside, outside] = [
      grunt(slide.x - slide.dirX * 6, slide.z - slide.dirZ * 6),
      grunt(slide.x + slide.dirZ * 10, slide.z - slide.dirX * 10),
    ];
    const before = inLane(slide, swarm.x[inside()], swarm.z[inside()]).along;
    until(() => snow.slides.length === 0, 5);
    expect(1e4 - swarm.hp[inside()]).toBeCloseTo(10 * AVALANCHE.crowd, 0);
    expect(inLane(slide, swarm.x[inside()], swarm.z[inside()]).along).toBeGreaterThan(before + 3);
    expect(swarm.hp[outside()]).toBe(1e4);
    expect(swarm.hp[at()]).toBe(1000);
  });

  it("does not come if he is struck hard while he calls: he stands there dazed, and open", () => {
    const { called, brain, snow, swarm, at, cues, until, step, hero, hazards } = mountain();
    called();
    // (A scratch does not make him lose the thread.)
    swarm.damage(at(), 1000 * AVALANCHE.breaks * 0.5, 0, 0);
    step();
    expect(snow.slides).toHaveLength(1);
    swarm.damage(at(), 1000 * AVALANCHE.breaks * 0.6, 0, 0);
    step();
    expect([snow.slides.length, brain.status]).toEqual([0, "失神"]);
    expect(hazards.list.filter((h) => h.role === "warning" && h.at > 0)).toEqual([]);
    expect(swarm.isExposed(at())).toBe(true);
    expect(cues.count("frostBreak")).toBe(1);
    until(() => false, AVALANCHE.stunned - 0.2);
    expect([snow.slides.length, brain.status]).toEqual([0, "失神"]);
    expect(hero.hp).toBe(1e6);
    expect(until(() => snow.slides.length > 0 || snow.totems.length > 0, 8)).toBe(true);
  });

  it("comes from the one side and the other by turns, and never two at once", () => {
    const { called, snow, until, swarm, hazards, ctx, time, hero } = mountain();
    // A second one, who would call as often.
    const other = new OrcSeerBrain(swarm.uid[swarm.spawnAt(-7, 0, 1000, ENEMY_INDEX.orcSeer)]);
    let most = 0;
    const both = () => {
      Object.assign(ctx, { now: time.value, hx: hero.position.x, hz: hero.position.z });
      hazards.actor = other.uid;
      other.update(ctx, swarm.indexOf(other.uid));
      hazards.actor = 0;
      most = Math.max(most, snow.slides.length);
    };
    const first = called();
    until(() => {
      both();
      return false;
    }, 30);
    expect(most).toBe(1);
    const alone = mountain();
    const one = alone.called();
    alone.until(() => alone.snow.slides.length === 0, 8);
    const two = alone.called();
    expect(Math.sign(one.dirZ)).toBe(-Math.sign(two.dirZ));
    expect(first.by.uid).not.toBe(other.uid);
  });
});

describe("獸人先知's totems", () => {
  it("three of them grow round the hero and slow whoever is near", () => {
    const { snow, hazards, cues, hero, step } = bones();
    expect(snow.totems).toHaveLength(TOTEM.count);
    expect(cues.count("frostTotem")).toBe(TOTEM.count);
    step();
    expect(hazards.heroSlow).toBe(1);
    const [totem] = snow.totems;
    hero.position.set(totem.x + TOTEM.reach + 0.8, 0, totem.z);
    step();
    expect(hazards.heroSlow).toBe(TOTEM.slow);
  });

  it("each breaks once the hero has stood beside it for a moment, and slows nobody any more", () => {
    const { snow, hazards, cues, hero, step, until } = bones();
    const [totem] = snow.totems;
    hero.position.set(totem.x + 0.6, 0, totem.z);
    until(() => totem.state === "breaks", 1);
    expect(cues.count("frostTotemBreak")).toBe(1);
    step();
    step();
    expect(hazards.heroSlow).toBe(1);
    until(() => !snow.totems.includes(totem), 1);
    expect(snow.totems).toHaveLength(TOTEM.count - 1);
  });

  it("they crumble after a while by themselves", () => {
    const { snow, hero, step } = bones();
    const [totem] = snow.totems;
    hero.position.set(60, 0, 60);
    totem.left = 0.01;
    step();
    step();
    expect(snow.totems).not.toContain(totem);
  });
});

describe("獸人先知 when something else comes between", () => {
  it("calls orcs, and none where there is nobody to call", () => {
    const kinds = ({ swarm }: ReturnType<typeof mountain>) => {
      const here = new Set<string>();
      for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i)) here.add(ENEMY_IDS[swarm.kind[i]]);
      return here;
    };
    const bench = mountain();
    bench.until(() => bench.brain.status === "號令獸人", 60);
    expect(kinds(bench)).toEqual(new Set(["orcSeer", "frostGrunt"]));
    const alone = mountain();
    alone.swarm.summonCap = 0;
    alone.until(() => alone.brain.status === "號令獸人", 60);
    expect(kinds(alone)).toEqual(new Set(["orcSeer"]));
  });

  it("no snow comes down while others fight a duel, not even what was on its way", () => {
    const { called, brain, snow, ctx, step, until } = mountain();
    const slide = called();
    until(() => slide.state === "runs", 4);
    ctx.watching = true;
    step();
    expect([snow.slides.length, brain.status]).toEqual([0, ""]);
    until(() => false, 10);
    expect([snow.slides.length, snow.totems.length]).toEqual([0, 0]);
    ctx.watching = false;
    expect(called().by.uid).toBe(brain.uid);
  });

  it("with him goes what he has only called; what is on its way comes down", () => {
    for (const state of ["calls", "runs"] as const) {
      const { called, brain, swarm, at, ctx, snow, step, until } = mountain();
      const slide = called();
      until(() => slide.state === state, 4);
      swarm.damage(at(), 1e9, 0, 0);
      brain.fell(ctx);
      step();
      expect({ state, comes: snow.slides.length }).toEqual({ state, comes: state === "runs" ? 1 : 0 });
      until(() => !snow.busy, 5);
      expect(snow.busy).toBe(false);
    }
  });

  it("goes on when the field has been cleared", () => {
    const { called, hazards, snow, until, brain } = mountain();
    called();
    hazards.clear();
    expect(snow.busy).toBe(false);
    until(() => brain.status === "立骨圖騰", 20);
    hazards.clear();
    expect(called().state).toBe("calls");
    expect(ORC_SEER.keepDistance).toBeGreaterThan(AVALANCHE.half + 2);
  });
});
