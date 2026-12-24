import * as THREE from "three";
import { InstanceRing, vfxMaterial, type VfxUniforms } from "./InstanceRing";

const SIDES = 5;

const VERTEX = /* glsl */ `
attribute vec4 a0;  // x, z, birth, life
attribute vec4 a1;  // height, half width, the way it leans (radians), how far
attribute vec4 a2;  // colour, deep colour, stone (1) or crystal (0), seed
varying vec3 vNormalView;
flat varying vec4 vInfo;  // t, height, stone, seed
flat varying vec3 vBright;
flat varying vec3 vDeep;
varying float vHeight;

void main() {
  float t = (uTime - a0.z) / a0.w;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float age = uTime - a0.z;
  // Bursts out past its full height, settles, and sinks back at the end.
  float out_ = min(1.0, age / 0.1);
  float grow = out_ * (1.0 + 0.25 * sin(out_ * 3.14159)) * (1.0 - smoothstep(0.72, 1.0, t));
  vec3 p = position;
  // Stone is blunt and lumpy, crystal long and pointed.
  float lump = 1.0 + a2.z * 0.35 * (hash1(position.x * 9.0 + position.z * 5.0 + a2.w * 77.0) - 0.5);
  if (a2.z > 0.5) p.y = min(p.y, 0.78);
  p.xz *= a1.y * lump;
  p.y *= a1.x * grow;
  float turn = a2.w * TAU;
  float c = cos(turn), s = sin(turn);
  p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c);
  vec3 n = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
  p.xz += vec2(cos(a1.z), sin(a1.z)) * p.y * a1.w;
  vNormalView = n;
  vInfo = vec4(t, a1.x, a2.z, a2.w);
  vBright = unpackRgb(a2.x);
  vDeep = unpackRgb(a2.y);
  vHeight = position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p + vec3(a0.x, 0.0, a0.y), 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vNormalView;
flat varying vec4 vInfo;
flat varying vec3 vBright;
flat varying vec3 vDeep;
varying float vHeight;

void main() {
  float lit = dot(normalize(vNormalView), normalize(vec3(-0.55, 0.6, 0.6)));
  vec3 color = lit > 0.62 ? mix(vBright, vec3(1.0), vInfo.z > 0.5 ? 0.15 : 0.7)
    : lit > 0.2 ? vBright
    : lit > -0.25 ? mix(vDeep, vBright, 0.45)
    : vDeep;
  // Crystal glows toward its tip; stone is dark at its foot.
  color *= vInfo.z > 0.5 ? 0.7 + 0.4 * vHeight : 0.85 + 0.35 * vHeight;
  thinned(clearing() * uStrength);
  gl_FragColor = vec4(color, 1.0);
}
`;

/** A five-sided crystal: straight sides narrowing a little, then a point. Flat faces. */
function crystal(): THREE.BufferGeometry {
  const foot: THREE.Vector3[] = [];
  const shoulder: THREE.Vector3[] = [];
  for (let k = 0; k < SIDES; k++) {
    const a = (k / SIDES) * Math.PI * 2;
    foot.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    shoulder.push(new THREE.Vector3(Math.cos(a) * 0.8, 0.55, Math.sin(a) * 0.8));
  }
  const tip = new THREE.Vector3(0, 1, 0);
  const points: THREE.Vector3[] = [];
  for (let k = 0; k < SIDES; k++) {
    const n = (k + 1) % SIDES;
    points.push(foot[k], shoulder[k], foot[n], foot[n], shoulder[k], shoulder[n]);
    points.push(shoulder[k], tip, shoulder[n]);
  }
  const g = new THREE.BufferGeometry().setFromPoints(points);
  g.computeVertexNormals();
  return g;
}

/** Spikes that burst out of the ground, stand a moment and sink back: ice crystals, broken stone. */
export class Shards extends InstanceRing {
  constructor(uniforms: VfxUniforms, capacity: number, renderOrder: number) {
    const material = vfxMaterial(uniforms, VERTEX, FRAGMENT);
    // Solid things: they hide and are hidden like everything else that stands on the field.
    material.depthWrite = true;
    material.transparent = false;
    super(crystal(), material, capacity, renderOrder);
  }

  /** One at (x, z), leaning toward `heading` by `lean` (metres sideways per metre up). */
  add(
    now: number,
    x: number,
    z: number,
    height: number,
    width: number,
    heading: number,
    lean: number,
    color: number,
    deep: number,
    life: number,
    stone = false,
    delay = 0,
  ): void {
    const born = now + delay;
    const o = this.take(born + life);
    const d = this.data;
    d[o] = x;
    d[o + 1] = z;
    d[o + 2] = born;
    d[o + 3] = life;
    d[o + 4] = height;
    d[o + 5] = width;
    d[o + 6] = heading;
    d[o + 7] = lean;
    d[o + 8] = color;
    d[o + 9] = deep;
    d[o + 10] = stone ? 1 : 0;
    d[o + 11] = Math.random();
  }
}
