import * as THREE from "three";

/** How tall a keg is whose belly is 1 m across, and where its fuse ends, seen from its middle. */
export const KEG_TALL = 1.22;
export const KEG_FUSE = { x: 0.13, y: 0.94 } as const;

const SIDES = 10;
const OAK = [0xa86a34, 0x92582a, 0xb67a40, 0x9c6230, 0x8a5228] as const;
const HEAD = 0xd09a58;
const POWDER = 0x2a2430;
const IRON = 0x59606e;
const IRON_EDGE = 0x3a3f4c;
const ROPE = 0xf0dcaa;

/** From the foot to the rim: how far out the staves stand, and how high. */
const STAVES: readonly Ring[] = [
  [0.385, -0.61],
  [0.475, -0.3],
  [0.5, 0],
  [0.475, 0.3],
  [0.385, 0.61],
];
/** Each hoop lies so high, on staves that far out. */
const HOOPS: readonly Ring[] = [
  [0.482, -0.27],
  [0.482, 0.27],
];
const HOOP = { half: 0.075, thick: 0.03 };

/** A ring round the axis: how far out, and how high (m). */
type Ring = readonly [number, number];
type Point = readonly [number, number, number];

/** Flat faces of one colour each, put down one after the other. */
class Faces {
  private readonly places: number[] = [];
  private readonly colors: number[] = [];
  private readonly color = new THREE.Color();

  /** (Seen from outside, the corners go round against the clock.) */
  quad(a: Point, b: Point, c: Point, d: Point, hex: number): void {
    this.places.push(...a, ...b, ...c, ...a, ...c, ...d);
    const { r, g, b: blue } = this.color.setHex(hex);
    for (let k = 0; k < 6; k++) this.colors.push(r, g, blue);
  }

  /** The surface between two rings, the lower one first. */
  turn(low: Ring, high: Ring, hex: (side: number) => number): void {
    for (let s = 0; s < SIDES; s++) {
      const [a, b] = [corner(low, s), corner(low, s + 1)];
      this.quad(b, a, corner(high, s), corner(high, s + 1), hex(s));
    }
  }

  /** A rod with four sides from one point to another, `half` its thickness. */
  rod(from: Point, to: Point, half: number, hex: number): void {
    const at = (p: Point, k: number): Point => {
      const a = (k * Math.PI) / 2;
      return [p[0] + Math.cos(a) * half, p[1], p[2] + Math.sin(a) * half];
    };
    for (let k = 0; k < 4; k++) this.quad(at(from, k + 1), at(from, k), at(to, k), at(to, k + 1), hex);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.places, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
    return g;
  }
}

function corner([out, up]: Ring, side: number): Point {
  const a = ((side % SIDES) / SIDES) * Math.PI * 2;
  return [Math.cos(a) * out, up, Math.sin(a) * out];
}

/** A powder keg round its own middle, its belly 1 m across: staves, two hoops, and a fuse in its head. */
export function kegGeometry(): THREE.BufferGeometry {
  const faces = new Faces();
  for (let k = 1; k < STAVES.length; k++)
    faces.turn(STAVES[k - 1], STAVES[k], (side) => OAK[side % OAK.length]);
  for (const [out, up] of HOOPS) {
    const { half, thick } = HOOP;
    const low: Ring = [out + thick, up - half];
    const high: Ring = [out + thick, up + half];
    faces.turn(low, high, () => IRON);
    faces.turn([out - thick, up - half], low, () => IRON_EDGE);
    faces.turn(high, [out - thick, up + half], () => IRON);
  }
  // The head: the staves' ends round it, and spilt powder about the hole where the fuse goes in.
  const [rim, top] = STAVES[STAVES.length - 1];
  faces.turn([rim, top], [rim - 0.07, top], () => OAK[1]);
  faces.turn([rim - 0.07, top], [0.17, top], () => HEAD);
  faces.turn([0.17, top], [0, top], () => POWDER);
  faces.turn([0, -top], [rim, -top], () => OAK[4]);
  const { x, y } = KEG_FUSE;
  faces.rod([0, top, 0], [0.02, top + 0.17, 0], 0.05, ROPE);
  faces.rod([0.02, top + 0.17, 0], [x, y, 0], 0.045, ROPE);
  return faces.geometry();
}

/** `most` of them, drawn in one go. */
export function kegMesh(most: number): THREE.InstancedMesh {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mesh = new THREE.InstancedMesh(kegGeometry(), material, most);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}
