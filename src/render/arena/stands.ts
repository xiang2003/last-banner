import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FAVOUR } from "../../content/arena";
import type { Crowd } from "../../game/arena/Crowd";
import { Shades, type Feelings } from "./shades";

/** The rows they stand in: how far from the floor's edge (m), how high, and how far apart in a row. */
const ROWS = [
  { out: 1.45, y: 0.15 },
  { out: 2.9, y: 0.6 },
  { out: 4.2, y: 1.05 },
  { out: 5.5, y: 1.5 },
];
const APART = 1.02;
/** One seat in so many is empty. */
const EMPTY = 9;
const TORCHES = 12;
/** Seconds what they did last shows. */
const SHOWS = { cheer: 2.6, gasp: 0.7, boo: 2.4 } as const;

/** Steps round the floor from its low wall outward: [out, up] in metres, and the colour of the way there. */
const STEPS: readonly (readonly [number, number, number])[] = [
  [0.05, 0, 0],
  [0.05, 0.42, 0x4a3820],
  [0.55, 0.42, 0x8a6a38],
  [0.55, 0.15, 0x241c22],
  [2.2, 0.15, 0x2b2734],
  [2.2, 0.6, 0x1a1722],
  [3.5, 0.6, 0x302b3b],
  [3.5, 1.05, 0x1a1722],
  [4.8, 1.05, 0x2b2734],
  [4.8, 1.5, 0x1a1722],
  [6.3, 1.5, 0x302b3b],
  [6.3, -5, 0x120f18],
];

function painted(geometry: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  const n = flat.getAttribute("position").count;
  const c = new THREE.Color(color);
  const colors = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) c.toArray(colors, k * 3);
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return flat;
}

/** The rows of seats, all round. */
function stepsGeometry(radius: number): THREE.BufferGeometry {
  return mergeGeometries(
    STEPS.slice(1).map(([out, up, color], k) => {
      const [from, down] = STEPS[k];
      // (Seen from inside and from above.)
      const ways = [new THREE.Vector2(radius + out, up), new THREE.Vector2(radius + from, down)];
      return painted(new THREE.LatheGeometry(ways, 72), color);
    }),
  )!;
}

/** A bowl of bronze on a short post. */
const torchGeometry = () =>
  mergeGeometries([
    painted(new THREE.CylinderGeometry(0.09, 0.14, 0.62, 6).translate(0, 0.31, 0), 0x5a4526),
    painted(new THREE.CylinderGeometry(0.3, 0.12, 0.2, 8).translate(0, 0.7, 0), 0xa8803e),
    painted(new THREE.CylinderGeometry(0.33, 0.3, 0.06, 8).translate(0, 0.82, 0), 0xd8a850),
  ])!;

/** Where the torches stand: on the wall. */
export const torchAt = (k: number, radius: number): readonly [number, number] => {
  const a = ((k + 0.5) / TORCHES) * Math.PI * 2;
  return [Math.cos(a) * (radius + 0.3), Math.sin(a) * (radius + 0.3)];
};

/** Flames that always face the eye. */
function flames(radius: number): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setAttribute("uv", quad.getAttribute("uv"));
  const at = new Float32Array(TORCHES * 3);
  for (let k = 0; k < TORCHES; k++) {
    const [x, z] = torchAt(k, radius);
    at.set([x, 1.24, z], k * 3);
  }
  geometry.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 3));
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uHigh: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec3 aAt;
        uniform float uHigh;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          vec4 p = modelViewMatrix * vec4(aAt, 1.0);
          p.xy += vec2(position.x * 0.62, position.y * 0.98 * uHigh);
          gl_Position = projectionMatrix * p;
          vUv = uv;
          vSeed = aAt.x * 1.7 + aAt.z * 2.3;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          // Dot by dot, like everything else.
          vec2 p = (floor(vUv * vec2(14.0, 22.0)) + 0.5) / vec2(14.0, 22.0);
          float t = floor(uTime * 11.0) / 11.0 + vSeed;
          float lick = sin(p.y * 7.0 - t * 9.0) * 0.12 * p.y + sin(p.y * 13.0 - t * 15.0) * 0.05 * p.y;
          float wide = 0.46 * sqrt(max(0.0, 1.0 - p.y)) * smoothstep(-0.12, 0.2, p.y);
          float in1 = wide * (0.9 + 0.1 * sin(t * 12.0)) - abs(p.x - 0.5 + lick);
          if (in1 < 0.0) discard;
          vec3 col = in1 > wide * 0.62 && p.y < 0.55 ? vec3(1.0, 0.94, 0.66)
            : in1 > wide * 0.3 ? vec3(1.0, 0.68, 0.2) : vec3(0.9, 0.33, 0.1);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

/** Their light on the floor. */
function pools(radius: number): THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uLight: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLight;
      varying vec2 vAt;
      void main() {
        float k = max(0.0, 1.0 - length(vAt));
        // In four steps: at this size a smooth fall would only look like dirt.
        gl_FragColor = vec4(vec3(1.0, 0.56, 0.2) * floor(k * k * 5.0 + 0.6) / 5.0 * 0.26 * uLight, 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
    material,
    TORCHES,
  );
  const m = new THREE.Matrix4();
  for (let k = 0; k < TORCHES; k++) {
    const [x, z] = torchAt(k, radius - 0.9);
    mesh.setMatrixAt(k, m.makeScale(3.1, 1, 3.1).setPosition(x, 0.02, z));
  }
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  return mesh;
}

/** All that is round the floor: the wall, torches on it, and rows of shades who watch. */
export class Stands {
  readonly group = new THREE.Group();
  private readonly shades: Shades;
  private readonly fires: ReturnType<typeof flames>;
  private readonly light: ReturnType<typeof pools>;
  /** So many of the shades stand in the two front rows. */
  private readonly front: number;
  /** 0–1: how far the torches burn. */
  private burns = 1;
  private last = 0;
  private readonly feel: Feelings = { favour: 0, cheer: 0, gasp: 0, boo: 0 };

  constructor(radius: number) {
    const steps = new THREE.Mesh(
      stepsGeometry(radius),
      new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    );
    const seats: [number, number, number][] = [];
    let front = 0;
    ROWS.forEach(({ out, y }, row) => {
      const r = radius + out;
      const n = Math.floor((Math.PI * 2 * r) / APART);
      for (let k = 0; k < n; k++) {
        if ((k * 5 + row * 3) % EMPTY === 0) continue;
        const a = ((k + row * 0.5) / n) * Math.PI * 2;
        const jut = (((k * 7 + row) % 5) - 2) * 0.05;
        seats.push([Math.cos(a) * (r + jut), y, Math.sin(a) * (r + jut)]);
      }
      if (row === 1) front = seats.length;
    });
    this.front = front;
    this.shades = new Shades(seats);
    const posts = new THREE.InstancedMesh(
      torchGeometry(),
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      TORCHES,
    );
    const m = new THREE.Matrix4();
    for (let k = 0; k < TORCHES; k++) {
      const [x, z] = torchAt(k, radius);
      posts.setMatrixAt(k, m.makeTranslation(x, 0.42, z));
    }
    posts.frustumCulled = false;
    this.fires = flames(radius);
    this.light = pools(radius);
    this.group.add(steps, posts, this.shades.mesh, this.fires, this.light);
  }

  /** `dark`: the torches are out; `sparing`: only the front rows are there. */
  update(now: number, crowd: Crowd, dark: boolean, sparing: boolean): void {
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    const { feel } = this;
    feel.favour = crowd.favour / FAVOUR.most;
    const { uproar } = crowd;
    const since = now - crowd.uproarAt;
    for (const what of ["cheer", "gasp", "boo"] as const)
      feel[what] = uproar === what ? Math.min(1, Math.max(0, (SHOWS[what] - since) / SHOWS[what]) * 1.6) : 0;
    this.shades.update(now, feel, sparing ? this.front : Infinity);
    this.burns = Math.min(1, Math.max(0, this.burns + (dark ? -dt : dt) * 1.6));
    this.fires.visible = this.light.visible = this.burns > 0;
    this.fires.material.uniforms.uTime.value = now;
    // They burn higher while everybody cheers.
    this.fires.material.uniforms.uHigh.value = this.burns * (1 + 0.45 * feel.cheer);
    this.light.material.uniforms.uLight.value =
      this.burns * (0.9 + 0.1 * Math.sin(now * 9) + 0.5 * feel.cheer);
  }
}
