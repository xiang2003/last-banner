import * as THREE from "three";

/** The shades that watch, painted dot by dot: four heads, and what each of them can do. */

/** One of them in dots (as many game pixels), and how many heads and poses there are. */
export const SHADE = { width: 20, height: 28, heads: 4, poses: 4 } as const;

type Spot = readonly [number, number];

const inCircle = (x: number, y: number, [cx, cy]: Spot, r: number) => Math.hypot(x - cx, y - cy) <= r;

/** Within `r` of the line from `a` to `b`. */
function inLimb(x: number, y: number, a: Spot, b: Spot, r: number): boolean {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) <= r;
}

const MID = SHADE.width / 2 - 0.5;
const HEAD: Spot = [MID, 9];

/** What it wears on its head: a hood, horns, a hat of straw, a knot of hair. */
const HEADS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => y < 8 && y > 2 && Math.abs(x - MID) < (y - 2) * 0.75,
  (x, y) => inLimb(x, y, [MID - 3, 6], [MID - 6, 2], 1) || inLimb(x, y, [MID + 3, 6], [MID + 6, 2], 1),
  (x, y) => y >= 3 && y < 8 && Math.abs(x - MID) < (y - 2) * 1.7,
  (x, y) => inCircle(x, y, [MID, 3.4], 1.7),
];

/** The hands, to the left of the middle (the right one is the same the other way round). */
const ARMS: readonly (readonly [Spot, Spot][])[] = [
  // At its sides; thrown up; before its mouth; thumbs down.
  [
    [
      [5, 14],
      [3.4, 20],
    ],
  ],
  [
    [
      [5, 14],
      [1.6, 9],
    ],
    [
      [1.6, 9],
      [2.6, 3],
    ],
  ],
  [
    [
      [5, 15],
      [4.6, 18],
    ],
    [
      [4.6, 18],
      [7.4, 12],
    ],
  ],
  [
    [
      [5, 14],
      [1.6, 15],
    ],
    [
      [1.6, 15],
      [1.6, 20],
    ],
  ],
];

/** Is (x, y) one of its dots? */
function body(x: number, y: number, head: number, pose: number): boolean {
  if (inCircle(x, y, HEAD, 4.3) || HEADS[head](x, y)) return true;
  // A robe that widens toward a ragged hem.
  const hem = 25 + ((x * 7) % 3);
  if (y > 12 && y < hem && Math.abs(x - MID) < 3.4 + (y - 12) * 0.28) return true;
  const mirrored = x > MID ? 2 * MID - x : x;
  return ARMS[pose].some(([a, b]) => inLimb(mirrored, y, a, b, 1.3));
}

const isEye = (x: number, y: number, pose: number) =>
  Math.round(y) === (pose === 1 ? 8 : 9) && Math.abs(Math.abs(x - MID) - 1.5) < 0.6;
const isMouth = (x: number, y: number, pose: number) =>
  pose === 1 && Math.round(y) === 11 && Math.abs(x - MID) < 1.2;

/**
 * All of them on one sheet, a column for each head and a row for each pose: red is how bright a dot is,
 * green says that it glows by itself, no alpha that there is nothing.
 */
export function shadeSheet(): THREE.DataTexture {
  const { width: w, height: h, heads, poses } = SHADE;
  const [sheetW, sheetH] = [w * heads, h * poses];
  const data = new Uint8Array(sheetW * sheetH * 4);
  for (let pose = 0; pose < poses; pose++)
    for (let head = 0; head < heads; head++) {
      const is = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && body(x, y, head, pose);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!is(x, y)) continue;
          // It has no feet: toward the hem it thins out into the dark.
          if (y > 20 && (x + y) % 2 === 0) continue;
          const edge = !is(x - 1, y) || !is(x + 1, y) || !is(x, y - 1);
          const lit = !is(x - 2, y - 2) || !is(x, y - 2);
          const glows = isEye(x, y, pose) || isMouth(x, y, pose);
          const light = glows ? 255 : edge ? 46 : lit ? 235 : 150 - Math.max(0, y - 12) * 5;
          // (Upside down: a texture begins at its foot.)
          const at = ((sheetH - 1 - (pose * h + y)) * sheetW + head * w + x) * 4;
          data.set([light, glows ? 255 : 0, 0, 255], at);
        }
    }
  const sheet = new THREE.DataTexture(data, sheetW, sheetH);
  sheet.magFilter = sheet.minFilter = THREE.NearestFilter;
  sheet.needsUpdate = true;
  return sheet;
}

/** What they are made of (as it appears on the screen). */
const TINTS = [0x6d5f9c, 0x4f7f96, 0x8a5f7a, 0x5f6b9c, 0x7a7460].map((hex) =>
  [16, 8, 0].map((shift) => ((hex >> shift) & 255) / 255),
);

/** How they feel (0–1 each): how many of them cheer, hold their breath and boo; `favour` stirs them all. */
export interface Feelings {
  favour: number;
  cheer: number;
  gasp: number;
  boo: number;
}

/** Everybody who watches: a picture each that always faces the eye, all in one draw. */
export class Shades {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  /** `seats`: where each of them stands (its feet). */
  constructor(private readonly seats: readonly (readonly [number, number, number])[]) {
    const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute("position", quad.getAttribute("position"));
    geometry.setAttribute("uv", quad.getAttribute("uv"));
    const at = new Float32Array(seats.length * 3);
    const who = new Float32Array(seats.length * 4);
    const tint = new Float32Array(seats.length * 3);
    seats.forEach((seat, k) => {
      at.set(seat, k * 3);
      // (Any scatter will do, as long as it is the same every time.)
      const luck = Math.abs(Math.sin(k * 12.9898 + 4.1) * 43758.5453) % 1;
      const other = Math.abs(Math.sin(k * 78.233 + 1.7) * 24634.6345) % 1;
      who.set([Math.floor(luck * SHADE.heads), other, luck < 0.5 ? -1 : 1, 0.9 + 0.22 * other], k * 4);
      tint.set(TINTS[Math.floor(other * TINTS.length)], k * 3);
    });
    geometry.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 3));
    geometry.setAttribute("aWho", new THREE.InstancedBufferAttribute(who, 4));
    geometry.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
    this.mesh = new THREE.Mesh(geometry, material());
    this.mesh.frustumCulled = false;
  }

  /** `most`: at most so many of them (the front rows first). */
  update(now: number, { favour, cheer, gasp, boo }: Feelings, most = Infinity): void {
    const u = this.mesh.material.uniforms;
    u.uTime.value = now;
    u.uFeel.value.set(favour, cheer, gasp, boo);
    this.mesh.geometry.instanceCount = Math.min(this.seats.length, most);
  }
}

function material(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFeel: { value: new THREE.Vector4() },
      uSheet: { value: shadeSheet() },
      // As large on the screen as it is drawn.
      uSize: { value: new THREE.Vector2(SHADE.width, SHADE.height).multiplyScalar(12 / 270) },
      uCells: { value: new THREE.Vector2(SHADE.heads, SHADE.poses) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aAt, aTint;
      attribute vec4 aWho;
      uniform float uTime;
      uniform vec4 uFeel;
      uniform vec2 uSize, uCells;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vLit;
      void main() {
        float phase = aWho.y;
        float t = uTime + phase * 9.0;
        // Each has a mind of its own: the more they feel something, the more of them show it.
        float mind = fract(phase * 13.7);
        float cheers = step(mind, uFeel.y - 0.001);
        float gasps = (1.0 - cheers) * step(fract(phase * 7.3), uFeel.z - 0.001);
        float boos = (1.0 - cheers) * (1.0 - gasps) * step(mind, uFeel.w - 0.001);
        // Even at rest they sway, and hop a little when they like what they see.
        float liking = smoothstep(0.55, 1.0, uFeel.x) * step(mind, uFeel.x);
        float hop = max(cheers * abs(sin(t * 7.5)) * 0.3, liking * (1.0 - boos) * abs(sin(t * 5.0)) * 0.1);
        float lean = sin(t * 1.6) * 0.04 + boos * sin(t * 17.0) * 0.05;
        float pose = cheers > 0.5 ? (sin(t * 7.5) > -0.35 ? 1.0 : 0.0) : gasps > 0.5 ? 2.0 : boos > 0.5 ? 3.0 : 0.0;
        vec4 p = modelViewMatrix * vec4(aAt + vec3(0.0, hop, 0.0), 1.0);
        p.xy += vec2(position.x + lean * position.y, position.y) * uSize * aWho.w;
        gl_Position = projectionMatrix * p;
        float u = aWho.z > 0.0 ? uv.x : 1.0 - uv.x;
        vUv = vec2(aWho.x + u, uCells.y - 1.0 - pose + uv.y) / uCells;
        vTint = aTint;
        vLit = 0.75 + 0.5 * max(cheers, liking);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSheet;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vLit;
      void main() {
        vec4 dot4 = texture2D(uSheet, vUv);
        if (dot4.a < 0.5) discard;
        vec3 col = dot4.g > 0.5 ? vec3(1.0, 0.86, 0.5) * min(1.0, vLit + 0.1) : vTint * dot4.r * vLit;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
