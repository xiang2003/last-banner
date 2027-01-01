import * as THREE from "three";
import type { StageLook } from "../content/stages";
import { castMaterial } from "../render/castShadow";
import { paintGround } from "./groundPaint";

const SIZE = 400;
/** Half the side of the square that scenery and gravestones are scattered over. */
export const SCATTER_EXTENT = SIZE * 0.45;
/** Metres covered by one repeat of the ground texture (64 px → ~16 px per metre, close to 1:1 on screen). */
const TILE_METERS = 4;

/** The floor's dots per metre. */
const DOTS = 16;
const tileOf = (look: StageLook) => look.ground?.meters ?? TILE_METERS;

/** Tiny deterministic PRNG so the arena looks the same every run. */
function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function floorTexture(look: StageLook, rand: () => number): THREE.CanvasTexture {
  const tile = tileOf(look);
  const px = tile * DOTS;
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d")!;
  const palette = look.floor;
  if (look.ground) ctx.putImageData(new ImageData(paintGround(palette, look.ground, px, rand), px, px), 0, 0);
  for (let y = 0; y < px && !look.ground; y++) {
    for (let x = 0; x < px; x++) {
      ctx.fillStyle = palette[Math.floor(rand() * rand() * palette.length)];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Sparse specks: dead-grass tufts and pebbles, or embers and ash.
  for (let i = 0; i < 26 && !look.ground; i++) {
    const x = Math.floor(rand() * px);
    const y = Math.floor(rand() * px);
    ctx.fillStyle = rand() < 0.6 ? look.specks[0] : look.specks[1];
    ctx.fillRect(x, y, 1, 1);
    if (rand() < 0.5) ctx.fillRect(x + 1, y - 1, 1, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(SIZE / tile, SIZE / tile);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function scatter(
  geometry: THREE.BufferGeometry,
  color: number,
  count: number,
  rand: () => number,
  place: (m: THREE.Matrix4, r: () => number) => void,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshLambertMaterial({ color, flatShading: true }),
    count,
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    place(m, rand);
    mesh.setMatrixAt(i, m);
  }
  mesh.computeBoundingSphere();
  const shadows = new THREE.InstancedMesh(geometry, castMaterial, count);
  shadows.instanceMatrix = mesh.instanceMatrix;
  shadows.boundingSphere = mesh.boundingSphere;
  shadows.renderOrder = -1;
  mesh.add(shadows);
  return mesh;
}

export interface Ground {
  object: THREE.Group;
  /**
   * Keep the floor under the hero: it moves in whole texture tiles, so the pattern never shifts.
   * The battlefield has no edge; gravestones and scenery stay where they were scattered.
   */
  follow(x: number, z: number): void;
  /** Dress the floor and stones for a stage. */
  use(look: StageLook): void;
  /** Nothing stands on it while this is on (a story brings a set of its own). */
  clear(on: boolean): void;
}

type StoneShape = NonNullable<StageLook["stones"]>["shape"];

const STONE_SHAPES: Record<StoneShape, () => THREE.BufferGeometry> = {
  slab: () => new THREE.BoxGeometry(0.55, 0.8, 0.16).translate(0, 0.4, 0),
  shard: () => new THREE.ConeGeometry(0.22, 0.9, 4).translate(0, 0.4, 0),
};

/**
 * The battlefield floor: a pixel-textured plane under the hero, with stones (gravestones, obsidian
 * shards) scattered for motion reference. Trees, rocks and grass come from the scenery file
 * (world/Scenery.ts), loaded separately.
 */
export function createGround(look: StageLook): Ground {
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), material);
  group.add(floor);

  const spread = SCATTER_EXTENT;
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scl = new THREE.Vector3();
  const randomSpot = (r: () => number) => {
    // Keep the spawn point clear.
    do {
      pos.set((r() * 2 - 1) * spread, 0, (r() * 2 - 1) * spread);
    } while (pos.lengthSq() < 9);
  };
  const stones = new Map<string, THREE.InstancedMesh>();
  const stonesFor = (shape: StoneShape) => {
    let mesh = stones.get(shape);
    if (!mesh) {
      mesh = scatter(STONE_SHAPES[shape](), 0xffffff, 420, mulberry32(4242), (m, r) => {
        randomSpot(r);
        euler.set((r() - 0.5) * 0.25, r() * Math.PI * 2, (r() - 0.5) * 0.3);
        const s = 0.8 + r() * 0.5;
        m.compose(pos, quat.setFromEuler(euler), scl.set(s, s, s));
      });
      stones.set(shape, mesh);
      group.add(mesh);
    }
    return mesh;
  };

  /** The stones of the land it is dressed for, and whether they are put away. */
  let standing: THREE.InstancedMesh | null = null;
  let cleared = false;
  const show = () => {
    for (const mesh of stones.values()) mesh.visible = mesh === standing && !cleared;
  };
  let tile = TILE_METERS;
  /** To a whole texture tile, so a moved floor shows the same pattern. */
  const snap = (v: number) => Math.round(v / tile) * tile;
  const use = (next: StageLook) => {
    tile = tileOf(next);
    material.map?.dispose();
    material.map = floorTexture(next, mulberry32(1337));
    material.needsUpdate = true;
    standing = next.stones ? stonesFor(next.stones.shape) : null;
    if (next.stones) (standing!.material as THREE.MeshLambertMaterial).color.setHex(next.stones.color);
    show();
  };
  use(look);
  return {
    object: group,
    follow: (x, z) => floor.position.set(snap(x), 0, snap(z)),
    use,
    clear: (on) => {
      cleared = on;
      show();
    },
  };
}
