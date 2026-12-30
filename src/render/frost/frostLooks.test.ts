import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { placeholderEnemyFor } from "../../assets/enemyKit";
import { FROST_AURORA, FROST_SKY } from "../../content/lands/frost/land";
import { FROST_FIELD } from "../../content/lands/frost/terrain";
import { STAGES } from "../../content/stages";
import { Blizzard } from "../../game/frost/Blizzard";
import { Fires } from "../../game/frost/Fires";
import { Ice } from "../../game/frost/Ice";
import { frostTaken } from "../../game/frost/taken";
import { seededRng } from "../../util/rng";
import { planScenery } from "../../world/Scenery";
import { LONGEST, PLAIN_LIGHT, thrown } from "../castShadow";
import { DAY, lightAt, MORNING_AT, type Light } from "../skies";
import { AURORA_SIDE, paintAurora } from "./auroraPaint";
import { blaze } from "./FireView";
import { auroraAt } from "./FrostView";
import { GIANT, GiantView, pressed } from "./GiantView";
import { paintIce } from "./icePaint";
import { IceView } from "./IceView";
import { paintDrift } from "./stormPaint";
import { StormView } from "./StormView";
import { TrackView } from "./TrackView";

const { look, scenery } = STAGES.frost;
const color = new THREE.Color();
const lum = (hex: THREE.ColorRepresentation) => {
  const { r, g, b } = color.set(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

function land() {
  const fires = new Fires();
  const ice = new Ice(fires);
  fires.use(FROST_FIELD.fires);
  ice.use(FROST_FIELD.ice);
  return { fires, ice };
}

/** The share of its triangles that look up. */
function facesUp(g: THREE.BufferGeometry): number {
  const at = g.getAttribute("position");
  const index = g.getIndex();
  const total = Math.min(index ? index.count : at.count, g.drawRange.count);
  const corner = (k: number) => new THREE.Vector3().fromBufferAttribute(at, index ? index.getX(k) : k);
  let up = 0;
  for (let k = 0; k < total; k += 3) {
    const [a, b, c] = [corner(k), corner(k + 1), corner(k + 2)];
    if (b.sub(a).cross(c.sub(a)).y > 0) up++;
  }
  return up / (total / 3);
}

/** What the ground gets of a light. */
const onGround = ({ above, sun, stands: [x, y, z], bright }: Light) =>
  bright * (1.4 * lum(above) + 2.2 * lum(sun) * (y / Math.hypot(x, y, z)));

/** Footprints that are there. */
const prints = (view: TrackView) => {
  const m = new THREE.Matrix4();
  return Array.from({ length: view.mesh.count }, (_, k) => {
    view.mesh.getMatrixAt(k, m);
    return m.determinant() > 0;
  }).filter(Boolean).length;
};
/** Four metres to the east from (x, z). */
const walk = (view: TrackView, x: number, z: number) => {
  for (let k = 0; k <= 20; k++) view.update(0.04, x + k * 0.2, z, 1, 0);
};

describe("the snow of 霜嶺雪原", () => {
  it("is bright, but well below white, and blue: whoever stands on it and whatever is drawn on it shows", () => {
    const patches = look.ground!.patches.flatMap((p) => p.colors);
    expect(Math.max(...[...look.floor, ...patches].map(lum))).toBeLessThan(0.75);
    for (const hex of look.floor) {
      const { r, b } = color.set(hex);
      expect(b).toBeGreaterThan(r);
    }
    const mean = look.floor.reduce((sum, hex) => sum + lum(hex), 0) / look.floor.length;
    expect(mean).toBeGreaterThan(0.25);
    expect(mean).toBeLessThan(0.42);
  });

  it("has no tree on a brazier or on the ice, nor any rock", () => {
    const { fires, ice } = land();
    const plan = planScenery(scenery, seededRng(2024), 60, [], frostTaken(STAGES.frost));
    expect(plan.length).toBeGreaterThan(200);
    for (const { x, z } of plan) {
      ice.follow(x, z);
      expect(ice.holds(x, z)).toBe(false);
      fires.forEachFire(x, z, 1.7, () => expect.unreachable());
    }
  });
});

describe("the sky over it", () => {
  const hours = Array.from({ length: DAY * 100 }, (_, k) => k / 100);
  const plain = onGround({
    ...lightAt("frost", 0),
    above: look.ambient[0],
    sun: look.sun,
    stands: PLAIN_LIGHT.stands,
    bright: 1,
  });
  const lights = [...hours.map((h) => lightAt("frost", h)), FROST_SKY.dawn];

  it("is never too dark to fight under, nor glaring", () => {
    const shares = lights.map((l) => onGround(l) / plain);
    expect(Math.min(...shares)).toBeGreaterThan(0.6);
    expect(Math.max(...shares)).toBeLessThan(1.25);
    expect(Math.max(...lights.map((l) => l.dark))).toBeLessThanOrEqual(0.25);
    expect(Math.max(...lights.map((l) => l.clouds))).toBeLessThanOrEqual(0.3);
  });

  it("changes softly", () => {
    const jumps = hours.map((h) => {
      const [now, next] = [lightAt("frost", h), lightAt("frost", (h + 0.01) % DAY)];
      const far = thrown(...now.stands).distanceTo(thrown(...next.stands)) / LONGEST;
      return Math.max(Math.abs(onGround(now) - onGround(next)) / plain, far);
    });
    expect(Math.max(...jumps)).toBeLessThan(0.12);
  });

  it("has the aurora in it by night, and only then", () => {
    expect([0, 0.3, 0.6, FROST_AURORA.from].map(auroraAt)).toEqual([0, 0, 0, 0]);
    expect([0.85, 1].map(auroraAt)).toEqual([1, 1]);
    // (The hour goes on to the morning once the master has fallen.)
    expect(auroraAt(MORNING_AT)).toBe(0);
    const paint = paintAurora();
    const bright = Array.from({ length: AURORA_SIDE ** 2 }, (_, k) =>
      Math.max(...paint.slice(k * 4, k * 4 + 3)),
    );
    expect(bright.filter((v) => v < 60).length).toBeGreaterThan(bright.length / 2);
  });
});

describe("what is painted", () => {
  it("is the same every time", () => {
    expect(paintIce(seededRng(909))).toEqual(paintIce(seededRng(909)));
    expect(paintDrift(seededRng(4711))).toEqual(paintDrift(seededRng(4711)));
    expect(paintAurora()).toEqual(paintAurora());
  });

  it("lies face up, the bank round the ice as well", () => {
    const view = new IceView(land().ice);
    view.update(-20, 0, 1, 0);
    const sheets = view.group.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
    expect(sheets.length).toBeGreaterThan(1);
    for (const { geometry } of sheets) expect(facesUp(geometry)).toBe(1);
  });
});

describe("a brazier's fire", () => {
  it("leaps up, burns, and shrinks before it goes out", () => {
    const { burns } = FROST_FIELD.fires;
    expect(blaze({ left: burns }, burns)).toBeLessThan(0.5);
    expect(blaze({ left: burns / 2 }, burns)).toBeCloseTo(1, 1);
    expect(blaze({ left: 0.5 }, burns)).toBeLessThan(0.6);
  });
});

describe("a blizzard's snow", () => {
  it("comes with the wind, goes with it, and is thin where the hero fights", () => {
    const storm = new Blizzard();
    storm.use(FROST_FIELD.blizzard, seededRng(1));
    const view = new StormView(storm);
    const pass = (seconds: number) => {
      for (let t = 0; t < seconds; t += 0.05) {
        storm.update(0.05, true);
        view.update(0.05, 3, 4);
      }
    };
    pass(1);
    expect([view.blows, view.group.visible]).toEqual([0, false]);
    storm.call();
    pass(3);
    expect(view.blows).toBeGreaterThan(0.2);
    expect(view.blows).toBeLessThan(0.6);
    pass(5);
    expect(view.blows).toBe(1);
    const sheet = view.group.children.find((o): o is THREE.Mesh => o instanceof THREE.Mesh)!;
    const at = sheet.geometry.getAttribute("position");
    const rgba = sheet.geometry.getAttribute("color");
    const thick = (from: number, to: number) =>
      Array.from({ length: at.count }, (_, k) => k)
        .filter((k) => Math.hypot(at.getX(k), at.getZ(k)) >= from && Math.hypot(at.getX(k), at.getZ(k)) < to)
        .map((k) => rgba.getW(k));
    expect(Math.max(...thick(0, 3.1))).toBeLessThanOrEqual(0.25);
    expect(Math.min(...thick(10, 40))).toBeGreaterThan(0.9);
    storm.update(0.05, false);
    pass(2);
    expect([view.blows, view.group.visible]).toEqual([0, false]);
  });
});

describe("the hero's tracks", () => {
  it("lie in the snow, one step after the other, and never on the ice", () => {
    const { ice } = land();
    const on = new TrackView(ice);
    walk(on, 2, 0);
    expect(prints(on)).toBeGreaterThanOrEqual(5);
    expect(prints(on)).toBeLessThanOrEqual(8);
    const [x, z] = FROST_FIELD.ice.giant;
    ice.follow(x, z);
    const off = new TrackView(ice);
    walk(off, x - 2, z);
    expect(prints(off)).toBe(0);
  });
});

describe("the giant under the ice", () => {
  const source = placeholderEnemyFor(GIANT);
  const [x, z, r] = FROST_FIELD.ice.giant;

  it("lies on his back, pressed flat, his head to the north", () => {
    const g = pressed(source, 9, 7)!;
    g.computeBoundingBox();
    const size = g.boundingBox!.getSize(new THREE.Vector3());
    expect(size.y).toBe(0);
    expect(Math.max(size.x / 7, size.z / 9)).toBeCloseTo(1, 5);
    expect(size.x).toBeLessThanOrEqual(7.001);
    expect(size.z).toBeLessThanOrEqual(9.001);
    expect(facesUp(g)).toBe(1);
    // Of his triangles about those are left that one sees from above.
    expect(g.getIndex()!.count).toBeGreaterThan(300);
  });

  it("is in his lake with every limb, and seen from near by alone", () => {
    const { ice } = land();
    const view = new GiantView(FROST_FIELD.ice.giant, new THREE.Texture());
    view.update(x, z, 30);
    expect(view.group.visible).toBe(false);
    view.add(source);
    view.add(source);
    // The ice over him, the hollow round him, and himself.
    expect(view.group.children).toHaveLength(3);
    view.update(x, z, 30);
    expect(view.group.visible).toBe(true);
    view.update(x + 31, z, 30);
    expect(view.group.visible).toBe(false);
    view.group.updateMatrixWorld(true);
    ice.follow(x, z);
    const p = new THREE.Vector3();
    for (const child of view.group.children as THREE.Mesh[]) {
      const at = child.geometry.getAttribute("position");
      for (let k = 0; k < at.count; k++) {
        p.fromBufferAttribute(at, k).applyMatrix4(child.matrixWorld);
        expect(Math.hypot(p.x - x, p.z - z)).toBeLessThanOrEqual(r + 1e-3);
      }
    }
  });
});
