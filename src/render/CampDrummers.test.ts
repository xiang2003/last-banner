import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { UnitSource } from "../assets/unitLoader";
import { chartOf, CORNERS } from "../game/rift/drumChart";
import type { Drums } from "../game/rift/Drums";
import { CampDrummers } from "./CampDrummers";

/** Somebody with a head that nods a little and a stick that is down at each of `hits` (0–1) of a clip. */
function drummer(seconds: number, hits: readonly number[]): UnitSource {
  const scene = new THREE.Group();
  const head = new THREE.Bone();
  head.name = "Top";
  const stick = new THREE.Bone();
  stick.name = "Prop";
  scene.add(head, stick);
  const times: number[] = [];
  const up: number[] = [];
  const nods: number[] = [];
  for (let k = 0; k <= 48; k++) {
    const u = k / 48;
    const off = Math.min(...hits.flatMap((hit) => [-1, 0, 1].map((turn) => Math.abs(u - hit + turn))));
    times.push(u * seconds);
    up.push(0, Math.min(1, off * 6), 0);
    nods.push(0, 2 - 0.1 * u, 0);
  }
  const animations = [
    new THREE.AnimationClip("Drum", seconds, [
      new THREE.VectorKeyframeTrack("Prop.position", times, up),
      new THREE.VectorKeyframeTrack("Top.position", times, nods),
    ]),
  ];
  return { scene, animations } as unknown as UnitSource;
}

/** How high the four sticks are, `into` of the way from beat `k` to the next. */
function sticks(view: CampDrummers, k: number, into: number): number[] {
  const chart = chartOf(5);
  const t = chart.beats[k] + into * (chart.beats[k + 1] - chart.beats[k]);
  view.update({ chart, beat: k + 1, t } as Drums);
  const found: number[] = [];
  view.group.traverse((o) => {
    if (o.name === "Prop") found.push(o.position.y);
  });
  return found;
}

describe("the drummers at the edge of the camp", () => {
  it.each([
    { what: "a clip with one stroke", seconds: 0.7, hits: [0.375] },
    { what: "a clip with one for each hand", seconds: 1.3, hits: [0.25, 0.75] },
  ])("beat the time, be it in $what", ({ seconds, hits }) => {
    const view = new CampDrummers(CORNERS);
    view.hire(drummer(seconds, hits));
    for (const beat of [0, 1, 2, 7, 20, 41]) {
      const down = sticks(view, beat, 0);
      const up = sticks(view, beat, 0.5);
      expect(down).toHaveLength(CORNERS.length);
      expect(Math.max(...down)).toBeLessThan(0.15);
      expect(Math.min(...up)).toBeGreaterThan(0.6);
    }
  });

  it("are not there until their model is, and nobody comes twice", () => {
    const view = new CampDrummers(CORNERS);
    expect(sticks(view, 3, 0)).toEqual([]);
    view.hire({ scene: new THREE.Group(), animations: [] } as unknown as UnitSource);
    expect(view.group.children).toHaveLength(0);
    view.hire(drummer(1.3, [0.25, 0.75]));
    view.hire(drummer(1.3, [0.25, 0.75]));
    expect(sticks(view, 3, 0)).toHaveLength(CORNERS.length);
  });
});
