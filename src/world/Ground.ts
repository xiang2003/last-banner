import * as THREE from "three";

const SIZE = 400;
/** Half the side of the square that scenery and gravestones are scattered over. */
export const SCATTER_EXTENT = SIZE * 0.45;
/** Metres covered by one repeat of the ground texture (64 px → ~16 px per metre, close to 1:1 on screen). */
const TILE_METERS = 4;

/** Round to a whole texture tile, so a moved floor shows the same pattern. */
const snap = (v: number) => Math.round(v / TILE_METERS) * TILE_METERS;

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

function wastelandTexture(rand: () => number): THREE.CanvasTexture {
  const px = 64;
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d")!;
  const palette = ["#3a3440", "#423a47", "#4a4150", "#37323d", "#514656"];
  for (let y = 0; y < px; y++) {
    for (let x = 0; x < px; x++) {
      ctx.fillStyle = palette[Math.floor(rand() * rand() * palette.length)];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Sparse dead-grass tufts and pebbles.
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rand() * px);
    const y = Math.floor(rand() * px);
    ctx.fillStyle = rand() < 0.6 ? "#5e5a3e" : "#6b6273";
    ctx.fillRect(x, y, 1, 1);
    if (rand() < 0.5) ctx.fillRect(x + 1, y - 1, 1, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(SIZE / TILE_METERS, SIZE / TILE_METERS);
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
  return mesh;
}

export interface Ground {
  object: THREE.Group;
  /**
   * Keep the floor under the hero: it moves in whole texture tiles, so the pattern never shifts.
   * The battlefield has no edge; gravestones and scenery stay where they were scattered.
   */
  follow(x: number, z: number): void;
}

/**
 * The first battlefield's floor: a dim wasteland with gravestones for motion reference. Trees, rocks
 * and grass come from the scenery file (world/Scenery.ts), loaded separately.
 */
export function createGround(): Ground {
  const rand = mulberry32(1337);
  const group = new THREE.Group();

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: wastelandTexture(rand) }),
  );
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

  group.add(
    scatter(new THREE.BoxGeometry(0.55, 0.8, 0.16).translate(0, 0.4, 0), 0x6f6878, 420, rand, (m, r) => {
      randomSpot(r);
      euler.set((r() - 0.5) * 0.25, r() * Math.PI * 2, (r() - 0.5) * 0.3);
      const s = 0.8 + r() * 0.5;
      m.compose(pos, quat.setFromEuler(euler), scl.set(s, s, s));
    }),
  );
  return {
    object: group,
    follow: (x, z) => floor.position.set(snap(x), 0, snap(z)),
  };
}
