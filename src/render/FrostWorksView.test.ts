import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { AVALANCHE, BARREL, RIDE, TOTEM } from "../content/lands/frost/works";
import type { DemolitionMasterBrain } from "../game/enemies/bosses/demolition";
import type { OrcSeerBrain } from "../game/enemies/bosses/seer";
import type { ThunderWardenBrain } from "../game/enemies/bosses/warden";
import { bossBench } from "../test-support/bossBench";
import { EnemyModels } from "./EnemyModels";
import { barrelGeometry, BARREL_SIZE } from "./frostBarrel";
import { SADDLE } from "./frostBoss/PowderView";
import { FrostWorksView } from "./FrostWorksView";

type Bench = ReturnType<typeof bossBench>;

/** The view of what `bench`'s boss sets up. */
function watch(bench: Bench) {
  const models = new EnemyModels();
  const made: THREE.Object3D[] = [];
  const view = new FrostWorksView(bench.hazards.frost, { models, prepare: (object) => made.push(object) });
  const look = (dt = bench.dt) => {
    const { x, z } = bench.hero.position;
    view.update(dt, bench.time.value, x, z);
  };
  /** Steps and looks until `done`. */
  const follow = (done: () => boolean, most = 20) =>
    bench.until(() => {
      look();
      return done();
    }, most);
  const { powder, storm, snow, stands } = view;
  const shown = () => ({
    barrels: powder.barrels.count,
    fuse: powder.fuse.visible,
    mines: powder.mines.count,
    ways: powder.ways.count,
    rods: storm.rods.count,
    threads: storm.threads.count,
    clouds: storm.clouds.count,
    hammer: storm.hammer.visible,
    lanes: snow.lanes.filter((lane) => lane.visible).length,
    lumps: snow.lumps.count,
    totems: snow.totems.count,
    stands: stands.count,
  });
  return { view, models, made, look, follow, shown };
}

/** 雷霆守望者's storm, open, and its view. */
function tempest(share = 1) {
  const bench = bossBench<ThunderWardenBrain>("thunderWarden", { x: 7, hp: 1e5 });
  bench.hero.maxHp = bench.hero.hp = 1e6;
  bench.swarm.hp[bench.at()] = share * 1e5;
  const seen = watch(bench);
  const rules = bench.hazards.frost.storm;
  const standing = () => rules.rods.filter((rod) => rod.state === "stands").length;
  seen.follow(() => standing() === 3, 5);
  return { ...bench, ...seen, rules, standing };
}

/** 獸人先知, and the view of what he does. */
function mountain() {
  const bench = bossBench<OrcSeerBrain>("orcSeer", { x: 7, hp: 1e5 });
  bench.hero.maxHp = bench.hero.hp = 1e6;
  return { ...bench, ...watch(bench), rules: bench.hazards.frost.snow };
}

const NOTHING = {
  barrels: 0,
  fuse: false,
  mines: 0,
  ways: 0,
  rods: 0,
  threads: 0,
  clouds: 0,
  hammer: false,
  lanes: 0,
  lumps: 0,
  totems: 0,
  stands: 0,
};

describe("the powder barrel", () => {
  it("stands on its foot, as wide and as high as it says, coloured all over", () => {
    const barrel = barrelGeometry();
    barrel.computeBoundingBox();
    const { min, max } = barrel.boundingBox!;
    expect(min.y).toBeCloseTo(0, 2);
    expect(max.y).toBeCloseTo(BARREL_SIZE.height, 1);
    expect(max.x).toBeCloseTo(BARREL_SIZE.radius, 2);
    expect(barrel.attributes.color.count).toBe(barrel.attributes.position.count);
  });
});

describe("爆破大師's powder, as it is seen (FrostWorksView)", () => {
  it("shows nothing until there is something, and nothing after a new start", () => {
    const bench = bossBench<DemolitionMasterBrain>("demolitionMaster", { x: 8, hp: 1e5 });
    const { view, made, look, follow, shown } = watch(bench);
    look();
    expect([shown(), made.length]).toEqual([NOTHING, 0]);
    const { powder } = bench.hazards.frost;
    follow(() => powder.barrels.length > 0 && powder.barrels.every((b) => b.state === "stands"), 5);
    look();
    expect(shown()).toEqual({ ...NOTHING, barrels: powder.barrels.length, fuse: true });
    expect(made).toEqual([view.group]);
    view.reset();
    expect(shown()).toEqual(NOTHING);
  });

  it("the strip of the fuse runs through every barrel, and knows how far the spark has come", () => {
    const bench = bossBench<DemolitionMasterBrain>("demolitionMaster", { x: 8, hp: 1e5 });
    const { view, follow } = watch(bench);
    const { powder } = bench.hazards.frost;
    follow(() => (powder.fuse?.spark ?? 0) > 1, 6);
    const { geometry, material } = view.powder.fuse;
    const fuse = powder.fuse!;
    const pieces = powder.barrels.length;
    expect(geometry.drawRange.count).toBe(pieces * 6);
    const { position, at } = geometry.attributes;
    for (const [k, b] of powder.barrels.entries()) {
      // Between the last two corners of its piece lies the barrel.
      const [p, q] = [k * 4 + 2, k * 4 + 3];
      expect((position.getX(p) + position.getX(q)) / 2).toBeCloseTo(b.x, 3);
      expect((position.getZ(p) + position.getZ(q)) / 2).toBeCloseTo(b.z, 3);
      expect(at.getX(p)).toBeCloseTo(b.at, 3);
    }
    expect(material.uniforms.uBurns.value).toBe(1);
    expect(material.uniforms.uSpark.value).toBeGreaterThan(1);
    expect(material.uniforms.uSpark.value).toBeLessThanOrEqual(fuse.spark);
  });

  it("each barrel left over lies in a golden circle with an arrow at him; the ash fades", () => {
    const bench = bossBench<DemolitionMasterBrain>("demolitionMaster", { x: 9, hp: 1e5 });
    const { look, follow, shown } = watch(bench);
    const { powder } = bench.hazards.frost;
    follow(() => (powder.fuse?.spark ?? 0) > 0.5, 6);
    const spot = { x: 0, z: 0 };
    powder.pointAt(powder.fuse!, powder.fuse!.spark + 1, spot);
    bench.hero.position.set(spot.x, 0, spot.z);
    bench.step();
    bench.hero.position.set(40, 0, 0);
    bench.brain.dazed = 1e3;
    look();
    const n = powder.barrels.length;
    expect(shown()).toEqual({ ...NOTHING, barrels: n, stands: n, ways: n, fuse: true });
    follow(() => powder.barrels.length === 0, BARREL.lies + 1);
    look();
    expect(shown()).toEqual(NOTHING);
  });

  it("he stands on the barrel he rides, and on the ground again after it", () => {
    const bench = bossBench<DemolitionMasterBrain>("demolitionMaster", { x: 6, hp: 1e5 });
    const { view, models, follow, look, shown } = watch(bench);
    bench.swarm.hp[bench.at()] = 0.5 * 1e5;
    follow(() => bench.brain.rides > 0, 4);
    look();
    expect(models.lifted.get(bench.brain.uid)).toBe(SADDLE);
    expect(shown().ways).toBeGreaterThan(2);
    follow(() => bench.brain.rides <= 0, RIDE.mounts + RIDE.seconds + 1);
    bench.step();
    look();
    expect(models.lifted.size).toBe(0);
    expect(shown().mines).toBeGreaterThan(0);
    view.reset();
    expect(shown()).toEqual(NOTHING);
  });
});

describe("雷霆守望者's storm, as it is seen (FrostWorksView)", () => {
  it("a rod is not seen until it falls out of the sky, and stands in a golden circle", () => {
    const { rules, look, follow, shown } = tempest();
    look();
    expect(shown()).toEqual({ ...NOTHING, rods: 3, stands: 3 });
    follow(() => rules.rods.some((rod) => rod.state === "falls"), 9);
    look();
    // (The shadow on the ground is the hazard's own mark.)
    expect(shown().rods).toBe(rules.rods.length - 1);
    expect(shown().stands).toBe(rules.rods.length - 1);
  });

  it("two threads run between each pair of rods lightning will pass between, brighter and brighter", () => {
    const { view, rules, look, follow, shown } = tempest();
    follow(() => rules.lines.length > 0, 9);
    look();
    expect(shown().threads).toBe(rules.lines.length * 2);
    const bright = () => view.storm.threads.mesh.instanceColor!.getX(0);
    const early = bright();
    follow(() => rules.lines[0].left < 0.3, 3);
    look();
    expect(bright()).toBeGreaterThan(early + 0.4);
    follow(() => rules.lines.length === 0, 1);
    look();
    expect(shown().threads).toBe(0);
  });

  it("shows the shadows of his clouds and the hammer on its way, and nothing once he has fallen", () => {
    const { swarm, rules, at, look, follow, shown } = tempest(0.3);
    follow(() => rules.hammer !== null, 9);
    look();
    expect(shown()).toMatchObject({ clouds: 3, hammer: true });
    swarm.damage(at(), 1e9, 0, 0);
    follow(() => !rules.busy, 5);
    look();
    expect(shown()).toEqual(NOTHING);
  });
});

describe("獸人先知's snow and bones, as they are seen (FrostWorksView)", () => {
  it("the lane lies where the avalanche will run, and the lumps roll at its front only", () => {
    const { view, rules, look, follow, shown } = mountain();
    follow(() => rules.slides.length > 0, 9);
    look();
    expect(shown()).toEqual({ ...NOTHING, lanes: 1 });
    const [lane] = view.snow.lanes;
    const [slide] = rules.slides;
    const along = new THREE.Vector3(1, 0, 0).applyEuler(lane.rotation);
    expect(along.x * slide.dirX + along.z * slide.dirZ).toBeCloseTo(1, 5);
    expect([lane.position.x, lane.position.z]).toEqual([slide.x, slide.z]);
    const { uCalls, uRuns, uFront } = lane.material.uniforms;
    follow(() => slide.left < 0.2, 4);
    look();
    expect([uCalls.value > 0.9, uRuns.value]).toEqual([true, 0]);
    follow(() => slide.front > 0, 4);
    look();
    expect([uRuns.value, uFront.value]).toEqual([1, slide.front]);
    const { lumps } = view.snow;
    expect(lumps.count).toBeGreaterThan(20);
    const place = new THREE.Matrix4();
    const far: number[] = [];
    for (let k = 0; k < lumps.count; k++) {
      lumps.mesh.getMatrixAt(k, place);
      const [x, z] = [place.elements[12] - slide.x, place.elements[14] - slide.z];
      far.push(Math.abs(x * slide.dirX + z * slide.dirZ - slide.front));
      expect(Math.abs(x * slide.dirZ - z * slide.dirX)).toBeLessThanOrEqual(AVALANCHE.half);
    }
    expect(Math.max(...far)).toBeLessThan(5);
    follow(() => rules.slides.length === 0, 4);
    look();
    expect(shown()).toMatchObject({ lanes: 0, lumps: 0 });
  });

  it("his totems stand in golden circles until they are broken", () => {
    const { rules, hero, look, follow, shown } = mountain();
    follow(() => rules.totems.length > 0, 20);
    look();
    expect(shown()).toMatchObject({ totems: TOTEM.count, stands: 0 });
    follow(() => rules.totems.every((t) => t.state === "stands"), 2);
    look();
    expect(shown().stands).toBe(TOTEM.count);
    const [totem] = rules.totems;
    hero.position.set(totem.x + 0.5, 0, totem.z);
    follow(() => totem.state === "breaks", 1);
    look();
    expect(shown().stands).toBe(TOTEM.count - 1);
    follow(() => rules.totems.length < TOTEM.count, 1);
    look();
    expect(shown().totems).toBe(TOTEM.count - 1);
  });
});

describe("爆破大師's barrels at the hero's side, as they are seen (FrostWorksView)", () => {
  it("they fall, stand and are gone as they go off; the flare burns on over whom it marks", () => {
    const bench = bossBench("orcSeer", { x: 7, hp: 1e5 });
    const { look, shown } = watch(bench);
    const { kegs } = bench.hazards.frost;
    const pass = (seconds: number) => {
      kegs.update(seconds);
      look(seconds);
    };
    const keg = kegs.set(3, 0, 0.5, 1);
    kegs.mark(bench.swarm, bench.at(), 3);
    look();
    expect(shown().barrels).toBe(0);
    pass(0.4);
    expect(shown().barrels).toBe(1);
    pass(0.4);
    expect(shown()).toEqual({ ...NOTHING, barrels: 1 });
    kegs.goOff(keg);
    look();
    expect([shown(), kegs.busy]).toEqual([NOTHING, true]);
    pass(3);
    expect(kegs.busy).toBe(false);
  });
});
