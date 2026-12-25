import * as THREE from "three";

/**
 * What is left of 古森之主: a great tree with all four seasons in its crown. It is made of a tree of the land
 * (nature.glb) that forks into two crowns; set once more across itself it has four, one for each season.
 */
export const TREE_MODEL = "CommonTree_1";
/** Its two halves: which way each is turned, and how large it is. */
const HALVES = [
  [(Math.PI * 5) / 4, 1],
  [(Math.PI * 3) / 4, 0.92],
] as const;
/** How high the model is made (m); its foot is drawn out by so much more, and made so much stouter. */
const HEIGHT = 5.6;
const RAISED = 0.95;
const STOUT = 1.1;
/** From the trunk to the outermost leaf, to either side of the picture (m). */
export const TREE_HALF = 3.4;
/** How far a leaf may stray into the season next to its own (rad). */
const RAGGED = 0.35;
const ROOTS = 7;

const UP = new THREE.Vector3(0, 1, 0);
const BARK = new THREE.Color(0x6e4e34);
/** The leaves of spring (some of them blossoms), summer, autumn and winter. */
export const LEAVES = [
  [0x9ad062, 0x8cc456, 0xa4d86c, 0xf0c8d4],
  [0x5a9a34, 0x4c8a2c, 0x68a83c, 0xc8b840],
  [0xd8702c, 0xc85a24, 0xe08a38, 0xb84a22],
  [0xd4e8f4, 0xc0dcee, 0xe4f2fa, 0xb0d0e8],
].map((season) => season.map((hex) => new THREE.Color(hex)));

/** A number in [0, 1) that belongs to a place: it is the same tree every time. */
function lot(x: number, y: number, z: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
}

/** The colour of a leaf there: by the quarter it is in, the year going round the trunk. */
function leafAt({ x, y, z }: THREE.Vector3): THREE.Color {
  const stray = (lot(x, y, z) - 0.5) * 2 * RAGGED;
  const quarter = Math.floor((Math.atan2(z, x) + stray) / (Math.PI / 2));
  // (Spring at the back on the left; −3 is the least a quarter can be.)
  const season = LEAVES[(quarter + 6) % 4];
  return season[Math.floor(lot(z, x, y) * season.length)];
}

/** The tree, on its feet at the origin; null without the model. */
export function seasonTree(models: Map<string, THREE.BufferGeometry> | null): THREE.BufferGeometry | null {
  const model = models?.get(TREE_MODEL);
  const index = model?.getIndex();
  if (!model || !index) return null;
  const position = model.getAttribute("position");
  const color = model.getAttribute("color");
  model.computeBoundingBox();
  const size = HEIGHT / model.boundingBox!.max.y;
  const at: number[] = [];
  const rgb: number[] = [];
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const middle = new THREE.Vector3();
  const add = (paint: THREE.Color) => {
    for (const v of corners) {
      at.push(v.x, v.y, v.z);
      rgb.push(paint.r, paint.g, paint.b);
    }
  };
  for (const [turn, share] of HALVES) {
    for (let t = 0; t < index.count; t += 3) {
      const first = index.getX(t);
      const leaf = color.getY(first) > color.getX(first);
      middle.setScalar(0);
      for (const [k, v] of corners.entries()) {
        v.fromBufferAttribute(position, index.getX(t + k)).multiplyScalar(size * share);
        const { x, y, z } = v;
        const wide = leaf ? 1 : 1 + STOUT * Math.max(0, 1 - y / (HEIGHT * 0.42));
        const up = RAISED * Math.min(1, Math.max(0, y) / (HEIGHT * 0.2));
        v.set(x * wide, y + up, z * wide).applyAxisAngle(UP, turn);
        middle.addScaledVector(v, 1 / 3);
      }
      add(leaf ? leafAt(middle) : BARK);
    }
  }
  const root = new THREE.ConeGeometry(0.28, 1, 5, 1, true).rotateZ(-Math.PI / 2).toNonIndexed();
  const cone = root.getAttribute("position");
  for (let r = 0; r < ROOTS; r++) {
    // Uneven, but the same every time: each is turned its own way.
    const a = (r / ROOTS) * Math.PI * 2 + Math.sin(r * 5.1) * 0.25;
    const long = 1.5 + 0.7 * Math.abs(Math.sin(r * 2.3));
    for (let v = 0; v < cone.count; v += 3) {
      for (const [k, corner] of corners.entries()) {
        corner.fromBufferAttribute(cone, v + k);
        const out = corner.x + 0.5;
        corner.set(0.25 + out * (long - 0.25), corner.y + 0.18 - 0.16 * out, corner.z);
        corner.applyAxisAngle(UP, -a);
      }
      add(BARK);
    }
  }
  const tree = new THREE.BufferGeometry();
  tree.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  tree.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
  return tree;
}

/** Nearer to the hero than this it never stands (m), and so far below or level with them at most (m). */
const ASIDE = 5;
const NEAREST = 0.5;
const FARTHEST = 4.5;

/**
 * Where it stands when he falls at (x, z): off to that side of the hero, with all of its crown still in the
 * picture if that is broad enough (`wide`: half its width, m). So it hides neither the hero nor what is
 * written in the middle once the run is won; its crown reaches up from there, away from the camera.
 */
export function treePlace(
  x: number,
  z: number,
  hx: number,
  hz: number,
  wide: number,
): { x: number; z: number } {
  const side = x < hx ? -1 : 1;
  return {
    x: hx + side * Math.max(ASIDE, wide - TREE_HALF),
    z: hz + Math.min(FARTHEST, Math.max(NEAREST, z - hz)),
  };
}
