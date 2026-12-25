import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { Hazard, Hazards } from "../game/Hazards";
import { HazardView, build } from "./HazardView";
import { HOSTILE_ORDER } from "./teamColor";

let nextId = 1;
function hazard(over: Partial<Hazard>): Hazard {
  return {
    id: nextId++,
    by: 0,
    role: "strike",
    shape: "circle",
    x: 0,
    z: 0,
    dirX: 1,
    dirZ: 0,
    radius: 1.5,
    inner: 0.5,
    halfAngle: 0.6,
    width: 0.4,
    length: 6,
    safe: [],
    safeRadius: 1,
    born: 0,
    at: 2,
    damage: 10,
    slow: 1,
    burn: 0,
    burnLethal: false,
    poison: 0,
    pool: 0,
    share: 0,
    ultimate: false,
    color: 0xff2a55,
    look: "plain",
    thrown: null,
    fromX: 0,
    fromZ: 0,
    unseen: false,
    ...over,
  };
}

function view(list: Hazard[]): { view: HazardView; batches: THREE.Mesh[] } {
  const hazards = {
    list,
    shotCount: 0,
    shotX: [],
    shotZ: [],
    shotColor: [],
    waves: [],
  } as unknown as Hazards;
  const v = new HazardView(hazards);
  const batches = v.group.children.filter(
    (c): c is THREE.Mesh => c instanceof THREE.Mesh && !(c instanceof THREE.InstancedMesh),
  );
  return { view: v, batches };
}

const drawn = (m: THREE.Mesh) => (m.visible ? m.geometry.drawRange.count : 0);

describe("HazardView", () => {
  it("draws every hazard in four batches, however many there are", () => {
    const list = Array.from({ length: 120 }, (_, k) =>
      hazard({ shape: (["circle", "line", "arc", "ring"] as const)[k % 4], x: k, z: -k }),
    );
    const { view: v, batches } = view(list);
    v.update(1);
    // The fills on the ground, the edge over whatever is thrown about.
    expect(batches.map((b) => b.renderOrder)).toEqual([1, 2, 3, HOSTILE_ORDER]);
    // Every piece's triangles are in its layer's batch.
    const want = [0, 0, 0, 0];
    for (const h of list) for (const p of build(h)) want[p.layer] += p.index.length;
    expect(batches.map(drawn)).toEqual(want);
    expect(want[0]).toBeGreaterThan(0);
    expect(want[3]).toBeGreaterThan(0);
  });

  it("puts the pieces where the hazard is and fades fills in with the warning", () => {
    const h = hazard({ x: 10, z: -4, role: "strike", born: 0, at: 2 });
    const { view: v, batches } = view([h]);
    v.update(1);
    const fill = batches[0].geometry;
    const pos = fill.attributes.position;
    // The circle's centre vertex sits on the hazard, just above the ground.
    expect(pos.getX(0)).toBeCloseTo(10);
    expect(pos.getZ(0)).toBeCloseTo(-4);
    expect(pos.getY(0)).toBeCloseTo(0.03);
    // Half way to landing: 0.18 + 0.32 × 0.5.
    expect(fill.attributes.color.getW(0)).toBeCloseTo(0.34);
    const color = new THREE.Color(0xff2a55);
    expect(fill.attributes.color.getX(0)).toBeCloseTo(color.r);
    v.update(1.5);
    expect(fill.attributes.color.getW(0)).toBeCloseTo(0.42);
  });

  it("drops a hazard's pieces when it ends and hides empty batches", () => {
    const a = hazard({});
    const b = hazard({ shape: "line" });
    const list = [a, b];
    const { view: v, batches } = view(list);
    v.update(1);
    const both = drawn(batches[0]);
    list.splice(0, 1);
    v.update(1.1);
    expect(drawn(batches[0])).toBeLessThan(both);
    expect(drawn(batches[0])).toBe(build(b).find((p) => p.layer === 0)!.index.length);
    list.length = 0;
    v.update(1.2);
    expect(batches.every((m) => !m.visible)).toBe(true);
  });

  it("draws a storm's safe circles above its fill", () => {
    const h = hazard({ shape: "storm", role: "strike", radius: 8, safe: [2, 2, -3, 1], safeRadius: 1.2 });
    const { view: v, batches } = view([h]);
    v.update(1);
    expect(drawn(batches[1])).toBeGreaterThan(0);
    expect(drawn(batches[2])).toBeGreaterThan(0);
  });
});

/** Ground area covered by a hazard's hostile edge. */
function edgeArea(h: Hazard): number {
  let area = 0;
  for (const p of build(h)) {
    if (p.layer !== 3) continue;
    const v = p.positions;
    for (let k = 0; k < p.index.length; k += 3) {
      const [a, b, c] = [p.index[k] * 3, p.index[k + 1] * 3, p.index[k + 2] * 3];
      area += Math.abs((v[b] - v[a]) * (v[c + 2] - v[a + 2]) - (v[c] - v[a]) * (v[b + 2] - v[a + 2])) / 2;
    }
  }
  return area;
}

describe("build", () => {
  it("gives a boss's ultimate a much heavier edge than any other strike", () => {
    const plain = edgeArea(hazard({ radius: 4 }));
    const ultimate = edgeArea(hazard({ radius: 4, ultimate: true }));
    expect(ultimate).toBeGreaterThan(plain * 3);
  });
});
