import * as THREE from "three";

/** The bare tree with wide arms the great old ones are made of (nature.glb), and one like it. */
const MODELS = ["DeadTree_4", "DeadTree_2"] as const;
/** How tall a great old tree stands (m), and how much stouter than its model. */
export const TREE_HEIGHT = 6.8;
const STOUT = 1.5;
/** Round what the hero walks: the ring of mushrooms, and its light. */
export const RING_RADIUS = 3;
const MUSHROOMS = 16;
const ROOTS = 9;

const BARK = new THREE.Color(0x5a4430);
const MOSS = new THREE.Color(0x6e8540);
const CAP = new THREE.Color(0xf0dcae);
const STALK = new THREE.Color(0xb8a886);

/** Triangles with a colour each, gathered from many shapes. */
class Shapes {
  private readonly at: number[] = [];
  private readonly rgb: number[] = [];

  /** `paint(normal, y)` gives each triangle its colour. */
  add(
    source: THREE.BufferGeometry,
    m: THREE.Matrix4,
    paint: (n: THREE.Vector3, y: number) => THREE.Color,
  ): void {
    const p = source.getAttribute("position");
    const index = source.getIndex();
    const total = index ? index.count : p.count;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const corners = [a, b, c];
    const n = new THREE.Vector3();
    const side = new THREE.Vector3();
    for (let t = 0; t + 2 < total; t += 3) {
      for (const [k, v] of corners.entries())
        v.fromBufferAttribute(p, index ? index.getX(t + k) : t + k).applyMatrix4(m);
      n.subVectors(b, a).cross(side.subVectors(c, a)).normalize();
      const color = paint(n, (a.y + b.y + c.y) / 3);
      for (const v of corners) {
        this.at.push(v.x, v.y, v.z);
        this.rgb.push(color.r, color.g, color.b);
      }
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.rgb, 3));
    g.computeVertexNormals();
    return g;
  }
}

/** Bark, with moss on whatever faces the sky. */
const mossy = (n: THREE.Vector3, y: number) => (n.y > 0.3 && y > 0.15 ? MOSS : BARK);

/** A great old tree on its feet, roots over the ground all round, and a ring of mushrooms; null without the models. */
export function oldTree(models: Map<string, THREE.BufferGeometry> | null): THREE.BufferGeometry | null {
  const model = models && (models.get(MODELS[0]) ?? models.get(MODELS[1]));
  if (!model) return null;
  const shapes = new Shapes();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  model.computeBoundingBox();
  const s = TREE_HEIGHT / Math.max(0.01, model.boundingBox!.max.y);
  shapes.add(model, m.makeScale(s * STOUT, s, s * STOUT), mossy);
  const root = new THREE.ConeGeometry(0.3, 1, 5, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
  for (let k = 0; k < ROOTS; k++) {
    // Uneven, but the same for every tree: each is turned its own way.
    const a = (k / ROOTS) * Math.PI * 2 + Math.sin(k * 5.1) * 0.25;
    const long = 1.5 + 0.7 * Math.abs(Math.sin(k * 2.3));
    e.set(0, -a, -0.1, "YXZ");
    m.compose(at.set(0, 0.16, 0), q.setFromEuler(e), size.set(long, 0.9, 1));
    shapes.add(root, m, mossy);
  }
  const cap = new THREE.ConeGeometry(0.14, 0.12, 6);
  const stalk = new THREE.CylinderGeometry(0.045, 0.06, 0.14, 4, 1, true);
  for (let k = 0; k < MUSHROOMS; k++) {
    const a = (k / MUSHROOMS) * Math.PI * 2;
    const r = RING_RADIUS + Math.sin(k * 7.7) * 0.07;
    const big = 0.85 + 0.5 * Math.abs(Math.sin(k * 3.1));
    at.set(Math.cos(a) * r, 0.07 * big, Math.sin(a) * r);
    shapes.add(stalk, m.makeScale(big, big, big).setPosition(at), () => STALK);
    at.y = 0.19 * big;
    shapes.add(cap, m.makeScale(big, big, big).setPosition(at), () => CAP);
  }
  return shapes.build();
}
