import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { SceneryGrade, SceneryKind, ScenerySet } from "../content/scenery";

type Rgb = readonly [number, number, number];
import type { Rng } from "../util/rng";

/** One piece of scenery on the battlefield. */
export interface Placement {
  model: string;
  x: number;
  z: number;
  /** Metres from the ground to the top of the model. */
  height: number;
  yaw: number;
  tiltX: number;
  tiltZ: number;
}

/** Tries per piece to find a spot clear of the others before giving up on it. */
const ATTEMPTS = 12;

const key = (cx: number, cz: number) => `${cx},${cz}`;

/**
 * Scatter a battlefield's scenery over the square ±`extent` metres around the origin. Kinds are
 * placed in order, so list the large ones first: later pieces keep their distance from them.
 * The same `rng` seed gives the same battlefield. Nothing grows within a `clearings` circle (a
 * secret's sites, which must stay in sight).
 */
export function planScenery(
  set: ScenerySet,
  rng: Rng,
  extent: number,
  clearings: readonly { x: number; z: number; r: number }[] = [],
): Placement[] {
  const area = (2 * extent) ** 2;
  const cell = Math.max(1, ...set.kinds.map((k) => k.spacing));
  const grid = new Map<string, { x: number; z: number; spacing: number }[]>();

  const isClear = (x: number, z: number, spacing: number) => {
    if (x * x + z * z < set.clearRadius * set.clearRadius) return false;
    for (const c of clearings) if ((c.x - x) ** 2 + (c.z - z) ** 2 < c.r * c.r) return false;
    if (spacing === 0) return true;
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const p of grid.get(key(cx + dx, cz + dz)) ?? []) {
          const min = Math.max(spacing, p.spacing);
          if ((p.x - x) ** 2 + (p.z - z) ** 2 < min * min) return false;
        }
      }
    }
    return true;
  };

  const out: Placement[] = [];
  const place = (kind: SceneryKind, x: number, z: number) => {
    if (kind.spacing > 0) {
      const k = key(Math.floor(x / cell), Math.floor(z / cell));
      const list = grid.get(k) ?? [];
      list.push({ x, z, spacing: kind.spacing });
      grid.set(k, list);
    }
    const tilt = kind.tilt ?? 0;
    out.push({
      model: kind.models[Math.floor(rng() * kind.models.length)],
      x,
      z,
      height: kind.height[0] + rng() * (kind.height[1] - kind.height[0]),
      yaw: rng() * Math.PI * 2,
      tiltX: (rng() * 2 - 1) * tilt,
      tiltZ: (rng() * 2 - 1) * tilt,
    });
  };

  for (const kind of set.kinds) {
    const count = Math.round((kind.density * area) / 1000);
    let placed = 0;
    // Each round drops one clump (one piece when the kind has none) on a random spot.
    for (let round = 0; placed < count && round < count * ATTEMPTS; round++) {
      const cx = (rng() * 2 - 1) * extent;
      const cz = (rng() * 2 - 1) * extent;
      const size = kind.clump
        ? kind.clump.size[0] + Math.floor(rng() * (kind.clump.size[1] - kind.clump.size[0] + 1))
        : 1;
      for (let j = 0; j < size && placed < count; j++) {
        for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
          let x = cx;
          let z = cz;
          if (kind.clump) {
            const a = rng() * Math.PI * 2;
            const r = kind.clump.radius * Math.sqrt(rng());
            x += Math.cos(a) * r;
            z += Math.sin(a) * r;
          }
          if (Math.abs(x) > extent || Math.abs(z) > extent || !isClear(x, z, kind.spacing)) continue;
          place(kind, x, z);
          placed++;
          break;
        }
      }
    }
  }
  return out;
}

/** A linear colour after a battlefield's grading and a kind's own tint. */
export function gradeColor(rgb: Rgb, grade: SceneryGrade, tint: Rgb = [1, 1, 1]): [number, number, number] {
  const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const out: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k++) out[k] = (rgb[k] + (lum - rgb[k]) * grade.desaturate) * grade.tint[k] * tint[k];
  return out;
}

/** Every mesh in the scenery file, by model name. */
export async function loadSceneryModels(
  url: string,
  report: (fraction: number) => void = () => {},
): Promise<Map<string, THREE.BufferGeometry>> {
  const gltf = await new GLTFLoader().loadAsync(url, (e) => {
    if (e.lengthComputable) report(e.loaded / e.total);
  });
  const models = new Map<string, THREE.BufferGeometry>();
  gltf.scene.traverse((o) => {
    if (o instanceof THREE.Mesh) models.set(o.name, o.geometry as THREE.BufferGeometry);
  });
  return models;
}

/** A model's geometry with only what the batch needs: positions and graded RGB colours. */
function prepare(source: THREE.BufferGeometry, grade: SceneryGrade, tint?: Rgb): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", source.getAttribute("position").clone());
  geometry.setIndex(source.getIndex()!.clone());
  const color = source.getAttribute("color");
  const rgb = new Float32Array(color.count * 3);
  for (let i = 0; i < color.count; i++) {
    const graded = gradeColor([color.getX(i), color.getY(i), color.getZ(i)], grade, tint);
    rgb.set(graded, i * 3);
  }
  if (grade.cover) {
    const cover = new THREE.Color(grade.cover.color);
    geometry.computeVertexNormals();
    const normal = geometry.getAttribute("normal");
    for (let i = 0; i < color.count; i++) if (normal.getY(i) >= grade.cover.from) cover.toArray(rgb, i * 3);
    geometry.deleteAttribute("normal");
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * All of a battlefield's scenery as one batch: a single draw call, and only the pieces in view
 * are drawn. Pieces whose model the file lacks are skipped.
 */
export function buildScenery(
  models: Map<string, THREE.BufferGeometry>,
  placements: readonly Placement[],
  set: ScenerySet,
): THREE.BatchedMesh {
  const tintOf = (model: string) => set.kinds.find((k) => k.models.includes(model))?.tint;
  const used = new Map<string, THREE.BufferGeometry>();
  for (const p of placements) {
    const source = models.get(p.model);
    if (source && !used.has(p.model)) used.set(p.model, prepare(source, set.grade, tintOf(p.model)));
  }
  let vertices = 0;
  let indices = 0;
  for (const g of used.values()) {
    vertices += g.getAttribute("position").count;
    indices += g.getIndex()!.count;
  }

  const placed = placements.filter((p) => used.has(p.model));
  const batch = new THREE.BatchedMesh(
    Math.max(1, placed.length),
    Math.max(1, vertices),
    Math.max(1, indices),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  batch.name = "scenery";
  const ids = new Map<string, { id: number; height: number }>();
  for (const [name, g] of used) {
    ids.set(name, { id: batch.addGeometry(g), height: Math.max(0.01, g.boundingBox!.max.y) });
  }

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  for (const p of placed) {
    const { id, height } = ids.get(p.model)!;
    const s = p.height / height;
    e.set(p.tiltX, p.yaw, p.tiltZ, "YXZ");
    m.compose(pos.set(p.x, 0, p.z), q.setFromEuler(e), scl.set(s, s, s));
    batch.setMatrixAt(batch.addInstance(id), m);
  }
  return batch;
}
