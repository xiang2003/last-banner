import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SCENERY_MODELS } from "../../content/scenery";
import { LEAVES, seasonTree, TREE_HALF, TREE_MODEL, treePlace } from "./seasonTree";

/** A model as the land's file has it: a trunk, and a crown to either side of it along z. */
function model(): THREE.BufferGeometry {
  const at: number[] = [];
  const rgb: number[] = [];
  const add = (x: number, y: number, z: number, color: readonly number[]) => {
    at.push(x, y, z, x + 0.05, y, z, x, y + 0.05, z);
    for (let k = 0; k < 3; k++) rgb.push(...color);
  };
  for (let k = 0; k < 10; k++) add(0, k * 0.1, 0, [0.12, 0.06, 0.05]);
  for (const side of [-1, 1])
    for (let k = 0; k < 200; k++) {
      const a = k * 2.4;
      const r = 0.7 * Math.sqrt(k / 200);
      add(Math.cos(a) * r, 1.4 + (k % 11) * 0.095, side * (0.9 + Math.sin(a) * r), [0.07, 0.12, 0.05]);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
  g.setIndex([...Array(at.length / 3).keys()]);
  return g;
}

describe("the tree 古森之主 becomes (seasonTree)", () => {
  it("is made of a tree the land's file has, and is not there without it", () => {
    expect(SCENERY_MODELS).toContain(TREE_MODEL);
    expect(seasonTree(null)).toBeNull();
    expect(seasonTree(new Map())).toBeNull();
  });

  it("wears all four seasons, each in a quarter of its crown, on a trunk of bark", () => {
    const tree = seasonTree(new Map([[TREE_MODEL, model()]]))!;
    const [at, color] = [tree.getAttribute("position"), tree.getAttribute("color")];
    const hexes = LEAVES.map((season) => new Set(season.map((c) => c.getHex())));
    const count = [0, 0, 0, 0];
    const own = [0, 0, 0, 0];
    let bark = 0;
    const c = new THREE.Color();
    for (let v = 0; v < at.count; v += 3) {
      const season = hexes.findIndex((h) => h.has(c.fromBufferAttribute(color, v).getHex()));
      if (season < 0) {
        bark++;
        continue;
      }
      const quarter = Math.floor(Math.atan2(at.getZ(v), at.getX(v)) / (Math.PI / 2));
      count[season]++;
      if ((quarter + 6) % 4 === season) own[season]++;
    }
    expect(bark).toBeGreaterThan(20);
    for (const [k, n] of count.entries()) {
      expect(n).toBeGreaterThan(100);
      // (A little ragged where two of them meet.)
      expect(own[k] / n).toBeGreaterThan(0.8);
    }
    tree.computeBoundingBox();
    const { max } = tree.boundingBox!;
    expect(max.y).toBeGreaterThan(6);
    expect(max.y).toBeLessThanOrEqual(7);
  });

  it("stands beside the hero, clear of the middle of the picture, on the side on which he fell", () => {
    // Half the picture's width (m): a phone held upright, 1280 × 800, 16:9, a phone on its side.
    for (const wide of [4.6, 10.3, 10.7, 13])
      for (const [x, z] of [
        [5, -3],
        [-0.1, 5.5],
        [0.2, -6],
        [-6, 1],
        [9, 9],
      ]) // prettier-ignore
      {
        const [hx, hz] = [30, -12];
        const to = treePlace(hx + x, hz + z, hx, hz, wide);
        const aside = to.x - hx;
        expect(Math.sign(aside)).toBe(Math.sign(x));
        // Its crown leaves the hero free, and what is written in the middle…
        expect(Math.abs(aside) - TREE_HALF).toBeGreaterThan(1.5);
        // …and lies wholly in the picture where there is room for it.
        expect(Math.abs(aside) + TREE_HALF).toBeLessThanOrEqual(Math.max(wide, 5 + TREE_HALF) + 1e-9);
        // Never above the hero: there its crown would leave the picture.
        expect(to.z - hz).toBeGreaterThan(0);
        expect(to.z - hz).toBeLessThan(5);
      }
  });
});
