import * as THREE from "three";
import { InstanceRing, vfxMaterial, type VfxUniforms } from "./InstanceRing";

/** Seconds one takes to come down, and from how high (in its own lengths). */
const FALLS = 0.09;
const FROM = 3.4;

const VERTEX = /* glsl */ `
attribute vec4 a0;  // x, z, birth, life
attribute vec4 a1;  // length, half width, turn, lean
attribute vec4 a2;  // colour, bright colour
attribute vec4 a3;
varying vec3 vNormalView;
flat varying vec3 vBase;
flat varying vec3 vBright;
varying vec2 vAt;  // height on it (0-1), what is left of its life (0-1)

void main() {
  float age = uTime - a0.z;
  float t = age / a0.w;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float falls = 1.0 - min(1.0, age / ${FALLS.toFixed(2)});
  vec3 p = position;
  p.xz *= a1.y * (1.0 - smoothstep(0.7, 1.0, t));
  // It trembles as it strikes, and stands with a sixth of it in the ground.
  float shiver = 0.12 * sin(age * 60.0) * exp(-age * 9.0);
  p.y = (p.y - 0.16) * a1.x;
  float c = cos(a1.z), s = sin(a1.z);
  p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c);
  vNormalView = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  p.x += p.y * (a1.w + shiver);
  p.y += falls * a1.x * ${FROM.toFixed(1)};
  vBase = unpackRgb(a2.x);
  vBright = unpackRgb(a2.y);
  vAt = vec2(position.y, 1.0 - t);
  gl_Position = projectionMatrix * viewMatrix * vec4(p + vec3(a0.x, 0.0, a0.y), 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vNormalView;
flat varying vec3 vBase;
flat varying vec3 vBright;
varying vec2 vAt;

void main() {
  float lit = dot(normalize(vNormalView), normalize(vec3(-0.55, 0.5, 0.65)));
  vec3 color = lit > 0.1 ? mix(vBright, vec3(1.0), 0.65) : vBright;
  // The hilt is of its colour, the blade of light.
  if (vAt.x > 0.72) color = lit > 0.1 ? vBase : vBase * 0.65;
  thinned(clearing() * uStrength);
  gl_FragColor = vec4(color, 1.0);
}
`;

/** The corners of a diamond, half `w` wide and half `t` thick, at height `y`. */
const diamond = (y: number, w: number, t: number) => [
  [w, y, 0],
  [0, y, t],
  [-w, y, 0],
  [0, y, -t],
];

/** A sword, its point down at 0 and its pommel at 1, a unit wide at the edges of its blade. */
function sword(): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    const [p, q, r, s] = [a, b, c, d].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    points.push(p, q, r, p, r, s);
  };
  /** Four faces between two diamonds (half width, half thickness) at two heights. */
  const between = (y0: number, w0: number, t0: number, y1: number, w1: number, t1: number) => {
    const [low, high] = [diamond(y0, w0, t0), diamond(y1, w1, t1)];
    for (let k = 0; k < 4; k++) quad(low[k], high[k], high[(k + 1) % 4], low[(k + 1) % 4]);
  };
  between(0, 0, 0, 0.14, 0.8, 0.3);
  between(0.14, 0.8, 0.3, 0.72, 1, 0.4);
  // The guard, the grip and the pommel.
  between(0.72, 3, 0.9, 0.78, 2.6, 0.9);
  between(0.78, 0.45, 0.45, 0.94, 0.45, 0.45);
  between(0.94, 0.9, 0.9, 1, 0.5, 0.5);
  const g = new THREE.BufferGeometry().setFromPoints(points);
  g.computeVertexNormals();
  return g;
}

/** Swords of light that come down out of the sky, stand in the ground for a moment, and go. */
export class Blades extends InstanceRing {
  constructor(uniforms: VfxUniforms, capacity: number, renderOrder: number) {
    const material = vfxMaterial(uniforms, VERTEX, FRAGMENT);
    material.depthWrite = true;
    material.transparent = false;
    super(sword(), material, capacity, renderOrder);
  }

  /** One into the ground at (x, z), `length` long and `width` from its middle to its edge. */
  add(
    now: number,
    x: number,
    z: number,
    length: number,
    width: number,
    color: number,
    bright: number,
    life: number,
  ): void {
    // It is there when it is called: it has been coming down until now.
    const born = now - FALLS * 0.6;
    const o = this.take(born + life);
    const d = this.data;
    d[o] = x;
    d[o + 1] = z;
    d[o + 2] = born;
    d[o + 3] = life;
    d[o + 4] = length;
    d[o + 5] = width;
    d[o + 6] = (Math.random() - 0.5) * 0.9;
    d[o + 7] = (Math.random() - 0.5) * 0.3;
    d[o + 8] = color;
    d[o + 9] = bright;
  }
}
