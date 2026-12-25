import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { EnemyId } from "../content/enemies";
import { CueLog } from "../game/cues";
import type { Effects } from "../render/Effects";
import { LeafView } from "../render/LeafView";
import { makeGameSwarm, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { FoeShow, type FoeLook } from "./FoeShow";
import { FOREST_CROWD_SHOWS } from "./forestShows";

const DT = 1 / 30;
/** (Its body is not looked at here: a crowd animation is all it takes to need no model.) */
const LOOK = { vat: {} } as unknown as FoeLook;

/** The gallery's card of `id` for `seconds`, with up to `crowd` others walking in (as fxPreview/Arena does). */
function watch(id: EnemyId, seconds: number, crowd = 0) {
  const { swarm, time } = makeGameSwarm(seededRng(5));
  const cues = new CueLog();
  const hero = makeHero();
  const show = new FoeShow(id, LOOK, { hero, swarm, effects: undefined as unknown as Effects, cues });
  let warded = 0;
  for (let t = 0; t < seconds; t += DT) {
    time.value += DT;
    if (swarm.alive < crowd) swarm.spawnAt(6 * Math.cos(t), 6 * Math.sin(t), 40, 0, 0, 0);
    swarm.update(DT, 0, 0, 0.5, 0.25);
    show.update(DT, time.value);
    for (let i = 0; i < swarm.count; i++) warded = Math.max(warded, swarm.leaves[i]);
  }
  return { cues, swarm, warded, time };
}

describe("the gallery's cards of 千年古森's crowd", () => {
  it("riders leap over and over", () => {
    expect(watch("stagRider", 20).cues.count("stagLeap")).toBeGreaterThanOrEqual(6);
  });

  it("a sapling grows, falls and leaves thorns, and the next one comes", () => {
    const { cues } = watch("treeling", 30);
    expect(cues.count("treelingGrown")).toBeGreaterThanOrEqual(2);
    expect(cues.count("thorns")).toBeGreaterThanOrEqual(2);
  });

  it("a seer among others gives its leaves away", () => {
    const card = FOREST_CROWD_SHOWS.find((show) => show.id === "foe-leafSeer-ward")!;
    const { cues, warded } = watch(card.foe!, 12, card.crowd);
    expect(cues.count("leavesGiven")).toBeGreaterThan(0);
    expect(warded).toBe(3);
  });
});

describe("LeafView", () => {
  it("draws as many leaves as there are blows left, round whoever they protect", () => {
    const { swarm, time } = makeGameSwarm(seededRng(5));
    const view = new LeafView(swarm);
    const i = swarm.spawnAt(4, 2, 100, 0, 0, 0);
    swarm.spawnAt(-4, 2, 100, 0, 0, 0);
    view.update(time.value);
    expect(view.mesh.visible).toBe(false);
    swarm.leaves[i] = 2;
    view.update(time.value);
    expect(view.mesh.count).toBe(2);
    const matrix = new THREE.Matrix4();
    const at = new THREE.Vector3();
    for (let k = 0; k < 2; k++) {
      view.mesh.getMatrixAt(k, matrix);
      at.setFromMatrixPosition(matrix);
      const off = Math.hypot(at.x - swarm.x[i], at.z - swarm.z[i]);
      expect(off).toBeGreaterThan(0.4);
      expect(off).toBeLessThan(1.4);
      expect(at.y).toBeGreaterThan(0.4);
    }
    swarm.damage(i, 5, 0, 0);
    view.update(time.value);
    expect(view.mesh.count).toBe(1);
  });
});
