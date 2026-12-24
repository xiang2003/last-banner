import * as THREE from "three";
import { lightMaterial } from "../groundLight";

export interface Fire {
  x: number;
  y: number;
  z: number;
  size: number;
}

/** The tongues of a fire: the tall dark ones behind, the short bright ones in front (where they are seen). */
const TONGUES: readonly { x: number; z: number; wide: number; tall: number; heat: 0 | 1 | 2 | 3 }[] = [
  { x: -0.2, z: -0.2, wide: 0.3, tall: 1.25, heat: 0 },
  { x: 0.18, z: -0.22, wide: 0.32, tall: 1.45, heat: 0 },
  { x: 0.36, z: -0.04, wide: 0.22, tall: 0.85, heat: 0 },
  { x: -0.38, z: 0, wide: 0.22, tall: 0.8, heat: 0 },
  { x: -0.08, z: 0.06, wide: 0.27, tall: 1.05, heat: 1 },
  { x: 0.2, z: 0.12, wide: 0.22, tall: 0.78, heat: 1 },
  { x: -0.22, z: 0.2, wide: 0.18, tall: 0.56, heat: 2 },
  { x: 0.04, z: 0.26, wide: 0.19, tall: 0.62, heat: 3 },
];

/** A fire like any other: its flames from the dark rim to the bright middle, its light on the ground and on faces. */
export const COMMON_FIRE = {
  flames: [0xec581c, 0xffa032, 0xffd860, 0xfff0a0],
  ground: 0xff8a3a,
  faces: [0.2, 0.082, 0.02],
} as const;

/** How bright a fire burns at `now`: about 1, never still. */
export const flicker = (now: number): number =>
  1 + 0.09 * Math.sin(now * 9.1) * Math.sin(now * 5.3 + 1) + 0.05 * Math.sin(now * 23);

/** Flames in plain colours, each tongue dancing by itself. One draw call for all the fires. */
export class Flames {
  readonly mesh: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();

  constructor(private readonly fires: readonly Fire[]) {
    const cone = new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0);
    this.mesh = new THREE.InstancedMesh(cone, new THREE.MeshBasicMaterial(), fires.length * TONGUES.length);
    this.mesh.frustumCulled = false;
    this.burn(COMMON_FIRE.flames);
  }

  /** In these colours from now on. */
  burn(flames: readonly [number, number, number, number]): void {
    const color = new THREE.Color();
    this.fires.forEach((_, f) =>
      TONGUES.forEach(({ heat }, k) =>
        this.mesh.setColorAt(f * TONGUES.length + k, color.setHex(flames[heat])),
      ),
    );
    this.mesh.instanceColor!.needsUpdate = true;
  }

  update(now: number): void {
    const { o, mesh } = this;
    this.fires.forEach(({ x, y, z, size }, f) => {
      TONGUES.forEach((t, k) => {
        const own = now * (7 + (k % 3) * 1.7) + k * 2.1 + f * 1.3;
        const tall = t.tall * (0.78 + 0.3 * Math.sin(own) * Math.sin(own * 0.61 + 1));
        o.position.set(x + t.x * size, y, z + t.z * size);
        o.rotation.set(0, own * 0.2, 0.16 * Math.sin(own * 0.83 + k));
        o.scale.set(t.wide * size, tall * size, t.wide * size);
        o.updateMatrix();
        mesh.setMatrixAt(f * TONGUES.length + k, o.matrix);
      });
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Small bits rising from a place: sparks from a fire, smoke from a chimney. */
export class Rising {
  readonly mesh: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();

  constructor(
    count: number,
    colors: readonly number[],
    private readonly from: { x: number; y: number; z: number },
    /** Their size, how wide they drift and how high they get (m), and how long that takes (s). */
    private readonly way: { size: number; drift: number; high: number; lasts: number },
  ) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), count);
    this.mesh.frustumCulled = false;
    this.tint(colors);
  }

  /** In these colours from now on. */
  tint(colors: readonly number[]): void {
    const { mesh } = this;
    const color = new THREE.Color();
    for (let k = 0; k < mesh.count; k++) mesh.setColorAt(k, color.setHex(colors[k % colors.length]));
    mesh.instanceColor!.needsUpdate = true;
  }

  update(now: number): void {
    const { o, mesh, from, way } = this;
    for (let k = 0; k < mesh.count; k++) {
      const age = (now / way.lasts + k / mesh.count + (k % 3) * 0.07) % 1;
      const turn = k * 2.4 + age * 3;
      o.position.set(
        from.x + Math.sin(turn) * way.drift * (0.3 + age),
        from.y + age * way.high,
        from.z + Math.cos(turn * 1.3) * way.drift * (0.3 + age),
      );
      o.rotation.set(age * 4, k + age * 3, 0);
      o.scale.setScalar(way.size * Math.sin(Math.PI * Math.min(1, age + 0.12)));
      o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}

const GRAIN = 48;

/** A round patch, full in its middle and gone at its rim; `rough` frays it. */
function patch(rough: number): THREE.DataTexture {
  const data = new Uint8Array(GRAIN * GRAIN * 4);
  for (let y = 0; y < GRAIN; y++)
    for (let x = 0; x < GRAIN; x++) {
      const d = Math.hypot(x + 0.5 - GRAIN / 2, y + 0.5 - GRAIN / 2) / (GRAIN / 2);
      const noise = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const frayed = d + rough * (noise - Math.floor(noise) - 0.5);
      const o = (y * GRAIN + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = 255;
      data[o + 3] = 255 * Math.max(0, 1 - frayed) ** (rough ? 0.8 : 1.7);
    }
  const texture = new THREE.DataTexture(data, GRAIN, GRAIN);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

const square = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

/** Light on the ground round a fire (`reach` in m). */
export function firelight(x: number, z: number, reach: number, color: number, strength: number): THREE.Mesh {
  const material = lightMaterial(strength);
  material.map = patch(0);
  material.color.setHex(color);
  const mesh = new THREE.Mesh(square(), material);
  mesh.position.set(x, 0.03, z);
  mesh.scale.setScalar(reach);
  return mesh;
}

/** A thin ring on the ground, `r` metres wide each way: whom one is, and where they are going. */
export function ring(r: number, color: number, opacity: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(r - 0.09, r, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  );
  mesh.position.y = 0.045;
  mesh.renderOrder = -1;
  return mesh;
}

/** Bare earth where everybody walks. */
export function trodden(x: number, z: number, wide: number, deep: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    square(),
    new THREE.MeshLambertMaterial({ map: patch(0.35), color, transparent: true, depthWrite: false }),
  );
  mesh.position.set(x, 0.012, z);
  mesh.scale.set(wide, 1, deep);
  mesh.renderOrder = -3;
  return mesh;
}
