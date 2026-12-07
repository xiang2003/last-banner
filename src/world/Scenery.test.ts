import { describe, expect, it } from "vitest";
import { SCENERY_MODELS, STAGE1_SCENERY, type ScenerySet } from "../content/scenery";
import { seededRng } from "../util/rng";
import { gradeColor, planScenery } from "./Scenery";
// The binary glTF read as text: its JSON chunk (which names every model) is plain UTF-8.
import sceneryFile from "../../public/scenery/nature.glb?raw";

const EXTENT = 60;

const kindOf = (model: string) => STAGE1_SCENERY.kinds.find((k) => k.models.includes(model))!;

describe("planScenery", () => {
  const plan = planScenery(STAGE1_SCENERY, seededRng(7), EXTENT);

  it("gives the same battlefield for the same seed", () => {
    expect(planScenery(STAGE1_SCENERY, seededRng(7), EXTENT)).toEqual(plan);
    expect(planScenery(STAGE1_SCENERY, seededRng(8), EXTENT)).not.toEqual(plan);
  });

  it("keeps the hero's start clear and stays inside the battlefield", () => {
    const r = STAGE1_SCENERY.clearRadius;
    for (const p of plan) {
      expect(p.x * p.x + p.z * p.z).toBeGreaterThanOrEqual(r * r);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(EXTENT);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(EXTENT);
    }
  });

  it("places close to each kind's density", () => {
    const area = (2 * EXTENT) ** 2;
    for (const kind of STAGE1_SCENERY.kinds) {
      const n = plan.filter((p) => kind.models.includes(p.model)).length;
      const want = (kind.density * area) / 1000;
      expect(n).toBeGreaterThan(want * 0.9);
      expect(n).toBeLessThanOrEqual(Math.round(want));
    }
  });

  it("keeps spaced pieces apart and sizes each within its kind's range", () => {
    const spaced = plan.filter((p) => kindOf(p.model).spacing > 0);
    for (let i = 0; i < spaced.length; i++) {
      for (let j = i + 1; j < spaced.length; j++) {
        const a = spaced[i];
        const b = spaced[j];
        const min = Math.max(kindOf(a.model).spacing, kindOf(b.model).spacing);
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(min - 1e-9);
      }
    }
    for (const p of plan) {
      const [lo, hi] = kindOf(p.model).height;
      expect(p.height).toBeGreaterThanOrEqual(lo);
      expect(p.height).toBeLessThanOrEqual(hi);
    }
  });

  it("gathers clumped pieces near each other", () => {
    const set: ScenerySet = {
      kinds: [
        { models: ["Rock_1"], density: 5, height: [1, 1], spacing: 0, clump: { size: [4, 4], radius: 1 } },
      ],
      grade: STAGE1_SCENERY.grade,
      clearRadius: 0,
    };
    const rocks = planScenery(set, seededRng(1), 50);
    for (let i = 0; i + 3 < rocks.length; i += 4) {
      const group = rocks.slice(i, i + 4);
      for (const p of group) expect(Math.hypot(p.x - group[0].x, p.z - group[0].z)).toBeLessThanOrEqual(2);
    }
  });
});

describe("gradeColor", () => {
  it("desaturates toward grey, then tints", () => {
    const grey = gradeColor([1, 0, 0], { desaturate: 1, tint: [1, 1, 1] });
    expect(grey[0]).toBeCloseTo(grey[1]);
    expect(grey[1]).toBeCloseTo(grey[2]);
    expect(gradeColor([0.5, 0.5, 0.5], { desaturate: 0, tint: [2, 1, 0.5] }, [1, 2, 1])).toEqual([
      1, 1, 0.25,
    ]);
  });
});

describe("scenery models", () => {
  it("lists every model a battlefield uses", () => {
    for (const kind of STAGE1_SCENERY.kinds) {
      for (const m of kind.models) expect(SCENERY_MODELS).toContain(m);
    }
  });

  it("are all in the committed scenery file (rerun `npm run build-scenery` after editing the list)", () => {
    // The node list (objects), not `scenes[0].nodes` (indices).
    const nodes = /"nodes":(\[\{[^\]]*\])/.exec(sceneryFile)?.[1] ?? "[]";
    const json = { nodes: JSON.parse(nodes) as { name: string }[] };
    expect(json.nodes.map((n) => n.name).toSorted()).toEqual([...SCENERY_MODELS].toSorted());
  });
});
