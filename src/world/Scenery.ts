import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { SceneryGrade, SceneryKind, ScenerySet } from "../content/scenery";
import { castMaterial, LONGEST } from "../render/castShadow";
import { seeThrough } from "../render/seeThrough";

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
 * secret's sites, which must stay in sight), nor where `taken` says so (`spacing`: that kind's).
 */
export function planScenery(
  set: ScenerySet,
  rng: Rng,
  extent: number,
  clearings: readonly { x: number; z: number; r: number }[] = [],
  taken?: (x: number, z: number, spacing: number) => boolean,
): Placement[] {
  const area = (2 * extent) ** 2;
  const cell = Math.max(1, ...set.kinds.map((k) => k.spacing));
  const grid = new Map<string, { x: number; z: number; spacing: number }[]>();

  const isClear = (x: number, z: number, spacing: number) => {
    if (x * x + z * z < set.clearRadius * set.clearRadius) return false;
    for (const c of clearings) if ((c.x - x) ** 2 + (c.z - z) ** 2 < c.r * c.r) return false;
    if (taken?.(x, z, spacing)) return false;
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

/** Side of the squares the pieces are sorted into (m). */
const TILE = 12;
/** The tallest there are, and how far the picture may move before the squares are looked through again (m). */
const TALL = 6;
const SLACK = 2;

/** Where `camera` looks at the ground, and how far round it anything can be in the picture (m). */
export function sight(camera: THREE.OrthographicCamera): { x: number; z: number; r: number } {
  const e = camera.matrixWorld.elements;
  // (Its third axis points back at whoever looks.)
  const steep = Math.max(1e-3, e[9]);
  const away = e[13] / steep;
  const wide = (camera.right - camera.left) / 2 / camera.zoom;
  const high = (camera.top - camera.bottom) / 2 / camera.zoom;
  const r = Math.hypot(wide, high / steep) + (TALL * Math.hypot(e[8], e[10])) / steep;
  return { x: e[12] - e[8] * away, z: e[14] - e[10] * away, r };
}

/**
 * Keeps a batch to the pieces about the picture. A battlefield has thousands, and asking each of them
 * every frame whether it is in view takes longer than drawing those that are.
 */
class Nearby {
  private readonly tiles = new Map<string, { x: number; z: number; ids: number[]; on: boolean }>();
  private x = Infinity;
  private z = Infinity;
  private r = 0;

  constructor(
    private readonly batch: THREE.BatchedMesh,
    /** How far beyond the picture a piece still matters (m). */
    private readonly reach: number,
  ) {
    const cull = batch.onBeforeRender;
    batch.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
      this.look(camera as THREE.OrthographicCamera);
      cull.call(batch, renderer, scene, camera, geometry, material, group);
    };
  }

  add(id: number, x: number, z: number): void {
    const cx = Math.floor(x / TILE);
    const cz = Math.floor(z / TILE);
    let tile = this.tiles.get(key(cx, cz));
    if (!tile) {
      tile = { x: (cx + 0.5) * TILE, z: (cz + 0.5) * TILE, ids: [], on: false };
      this.tiles.set(key(cx, cz), tile);
    }
    tile.ids.push(id);
    this.batch.setVisibleAt(id, false);
  }

  private look(camera: THREE.OrthographicCamera): void {
    const at = sight(camera);
    const place = this.batch.matrixWorld.elements;
    const x = at.x - place[12];
    const z = at.z - place[14];
    const r = at.r + this.reach + SLACK + TILE * Math.SQRT1_2;
    if (Math.hypot(x - this.x, z - this.z) < SLACK && Math.abs(r - this.r) < 0.01) return;
    this.x = x;
    this.z = z;
    this.r = r;
    for (const tile of this.tiles.values()) {
      const on = Math.hypot(tile.x - x, tile.z - z) <= r;
      if (on === tile.on) continue;
      tile.on = on;
      for (const id of tile.ids) this.batch.setVisibleAt(id, on);
    }
  }
}

/** Lower than this, and grass, throws no shadow worth drawing (m). */
const CASTS = 0.5;

/** A model's bare shape for its shadow, with a bounding sphere as wide as the longest shadow it can throw. */
function outline(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = source.getAttribute("position");
  const reach = Math.max(0.01, source.boundingBox!.max.y) * LONGEST;
  const at = new Float32Array((position.count + 2) * 3);
  for (let i = 0; i < position.count; i++)
    at.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
  at.set([-reach, 0, -reach, reach, 0, reach], position.count * 3);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(at, 3));
  // Two triangles without an area: nothing is drawn, but the batch measures them.
  const [a, b] = [position.count, position.count + 1];
  shape.setIndex([...(source.getIndex()!.array as Uint16Array), a, a, a, b, b, b]);
  return shape;
}

function batchOf(shapes: readonly THREE.BufferGeometry[], count: number, material: THREE.Material) {
  let vertices = 1;
  let indices = 1;
  for (const g of shapes) {
    vertices += g.getAttribute("position").count;
    indices += g.getIndex()!.count;
  }
  return new THREE.BatchedMesh(Math.max(1, count), vertices, indices, material);
}

/**
 * All of a battlefield's scenery as one batch, and the shadows it throws as another: two draw calls, and
 * only the pieces in view are drawn. Pieces whose model the file lacks are skipped.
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

  const placed = placements.filter((p) => used.has(p.model));
  const batch = batchOf(
    [...used.values()],
    placed.length,
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  if (set.seeThrough) seeThrough(batch.material as THREE.Material);
  batch.name = "scenery";
  const casts = (p: Placement) => p.height >= CASTS && !p.model.startsWith("Grass");
  const outlines = new Map<string, THREE.BufferGeometry>();
  for (const p of placed)
    if (casts(p) && !outlines.has(p.model)) outlines.set(p.model, outline(used.get(p.model)!));
  const shadows = batchOf([...outlines.values()], placed.filter(casts).length, castMaterial);
  shadows.name = "scenery shadows";
  shadows.renderOrder = -1;
  shadows.sortObjects = false;
  batch.add(shadows);

  const ids = new Map<string, { id: number; height: number }>();
  for (const [name, g] of used) {
    ids.set(name, { id: batch.addGeometry(g), height: Math.max(0.01, g.boundingBox!.max.y) });
  }
  const shapes = new Map<string, number>();
  for (const [name, g] of outlines) shapes.set(name, shadows.addGeometry(g));
  const pieces = new Nearby(batch, 0);
  const cast = new Nearby(shadows, TALL * LONGEST);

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
    const piece = batch.addInstance(id);
    batch.setMatrixAt(piece, m);
    pieces.add(piece, p.x, p.z);
    if (!casts(p)) continue;
    const shadow = shadows.addInstance(shapes.get(p.model)!);
    shadows.setMatrixAt(shadow, m);
    cast.add(shadow, p.x, p.z);
  }
  return batch;
}
