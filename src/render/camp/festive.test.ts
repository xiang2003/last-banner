import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMP, NOOKS, SEATS, SPOTS } from "../../content/campGround";
import { FESTIVAL_IDS, type FestivalId } from "../../content/festivals";
import { campOf, type CampGrowth } from "../../game/camp/growth";
import { emptySave } from "../../meta/Progress";
import { airsOf } from "./airs";
import { festiveKit } from "./festive";
import { campGeometry } from "./props";

const camp = (festival: FestivalId | null, gift = false): CampGrowth => ({
  ...campOf(emptySave()),
  festival,
  gift,
});
const triangles = (g: THREE.BufferGeometry | null) => (g ? g.getAttribute("position").count / 3 : 0);
const finite = (g: THREE.BufferGeometry | null) =>
  !g || Object.values(g.attributes).every(({ array }) => array.every(Number.isFinite));

describe("the camp's festival dress", () => {
  it("is built whole, and not too dear to draw", () => {
    const plain = triangles(campGeometry(camp(null)).still);
    const costs = FESTIVAL_IDS.map((id) => {
      const { still, glow } = campGeometry(camp(id, true));
      return { id, whole: finite(still) && finite(glow), more: triangles(still) + triangles(glow) - plain };
    });
    expect(costs.filter(({ whole }) => !whole)).toEqual([]);
    expect(costs.filter(({ more }) => more < 200 || more > 14000)).toEqual([]);
    expect(campGeometry(camp(null)).glow).toBeNull();
  });

  it("shows the gift only while it waits", () => {
    expect(festiveKit("moon", true).still.length).toBeGreaterThan(festiveKit("moon", false).still.length);
  });

  it("keeps out of everybody's way: the seats, the keepers and the way in stay free", () => {
    const { gift, ...others } = SPOTS;
    const stands = [{ x: gift.x, z: gift.z, r: gift.body }, ...NOOKS];
    const people = [
      ...SEATS.map((a) => ({ x: Math.cos(a) * CAMP.circle, z: Math.sin(a) * CAMP.circle, r: CAMP.hero })),
      ...Object.values(others).map(({ x, z, body }) => ({ x, z, r: body })),
      { ...CAMP.start, r: 1 },
      { ...CAMP.back, r: 1 },
    ];
    // (Between any two of them there is room for the hero to pass.)
    const tight = stands.flatMap((s) =>
      people.filter((p) => Math.hypot(s.x - p.x, s.z - p.z) < s.r + p.r + CAMP.hero * 2),
    );
    expect(tight).toEqual([]);
  });

  it("has something in the air, wherever the hero is and at any time", () => {
    const m = new THREE.Matrix4();
    const [p, q, s] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    const astray = FESTIVAL_IDS.flatMap((id) =>
      airsOf(id).filter((air) => {
        let ok = air.mesh.count > 0;
        for (const now of [0, 1.7, 63.2, 4000.5]) {
          air.update(now, 5, -8);
          for (let k = 0; k < air.mesh.count; k++) {
            air.mesh.getMatrixAt(k, m);
            m.decompose(p, q, s);
            ok &&= Number.isFinite(p.x + p.y + p.z + s.x) && Math.abs(p.x) < 40 && p.y > -0.1 && p.y < 12;
          }
        }
        return !ok;
      }),
    );
    expect(astray).toEqual([]);
    expect(airsOf(null)).toEqual([]);
  });
});
