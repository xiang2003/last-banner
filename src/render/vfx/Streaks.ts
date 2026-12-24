import * as THREE from "three";
import { InstanceRing, vfxMaterial, type VfxUniforms } from "./InstanceRing";

const BOLT = 0;
const ARC = 1;
const THRUST = 2;
const BEAM = 3;
const SHAFT = 4;
const RIFT = 5;
const JET = 6;
const FOLLOW = 16;

/** Pieces a streak is cut into along its length: enough to bend a full circle. */
const SEGMENTS = 28;

const VERTEX = /* glsl */ `
attribute vec4 a0;  // from (or the arc's centre), birth
attribute vec4 a1;  // to (or heading, half angle, radius), life
attribute vec4 a2;  // colour, deep colour, shape, seed
attribute vec4 a3;  // width, alpha, speed along the heading, tilt
varying vec2 vUv;   // along (0 tail … 1 head), across (−1 … 1)
varying float vEdge;  // how near a blade's leading end this is (0–1)
flat varying vec4 vInfo;  // shape, t, age, seed
flat varying vec2 vMore;  // alpha, length
flat varying vec3 vBright;
flat varying vec3 vDeep;

void main() {
  float age = uTime - a0.w;
  float t = age / a1.w;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  int bits = int(a2.z + 0.5);
  int shape = bits & 15;
  vec3 shift = (bits & ${FOLLOW}) != 0 ? vec3(uHero.x, 0.0, uHero.y) : vec3(0.0);
  float u = position.x, v = position.y;
  float width = a3.x;
  float seed = a2.w;
  float span = 1.0;
  vec4 at;
  vEdge = u;
  if (shape == ${ARC}) {
    // The head runs ahead and the tail catches up: a blade's sweep, not a sticker of one.
    float head = 1.0 - pow(1.0 - min(1.0, t / 0.55), 2.0);
    float tail = pow(max(0.0, (t - 0.18) / 0.82), 1.6);
    if (a3.z > 0.0) { head = 1.0; tail = 0.0; }
    float place = mix(tail, head, u);
    float angle = a1.x + (place * 2.0 - 1.0) * a1.y;
    float middle = sin(u * 3.14159);
    float thick = a3.z > 0.0 ? pow(middle, 0.8) : pow(u, 0.7) * (1.0 - smoothstep(0.93, 1.0, u));
    if (a3.z > 0.0) vEdge = 0.35 + 0.65 * middle;
    float r = a1.z - width * thick * (0.5 - v * 0.5);
    vec3 centre = a0.xyz + shift + vec3(cos(a1.x), 0.0, sin(a1.x)) * a3.z * age;
    vec3 p = centre + vec3(cos(angle), 0.0, sin(angle)) * r;
    p.y += a3.w * sin(angle - a1.x) * r;
    at = viewMatrix * vec4(p, 1.0);
    span = (head - tail) * a1.y * 2.0 * a1.z;
  } else {
    vec3 from = a0.xyz + shift, to = a1.xyz + shift;
    float thin = 1.0;
    if (shape == ${THRUST}) {
      float head = 1.0 - pow(1.0 - min(1.0, t / 0.3), 3.0);
      float tail = pow(max(0.0, (t - 0.3) / 0.7), 1.5);
      vec3 a = mix(from, to, tail);
      to = mix(from, to, head);
      from = a;
      thin = u < 0.8 ? mix(0.12, 1.0, u / 0.8) : (1.0 - u) / 0.2;
      thin *= 1.0 - t * 0.6;
    } else if (shape == ${SHAFT}) {
      thin = t < 0.12 ? t / 0.12 : 1.0 - 0.85 * pow((t - 0.12) / 0.88, 1.4);
    } else if (shape == ${BEAM}) {
      thin = (0.85 + 0.15 * sin(uTime * 45.0)) * min(1.0, (1.0 - t) / 0.35);
    } else if (shape == ${JET}) {
      thin = mix(0.1, 1.0, pow(u, 0.8));
    } else if (shape == ${RIFT}) {
      // Tears open from its start, and closes from its edges.
      to = mix(from, to, min(1.0, age / 0.22));
      thin = (0.35 + 0.65 * sin(min(u * 1.15, 1.0) * 2.6 + 0.3)) * (1.0 - smoothstep(0.7, 1.0, t));
      thin *= 0.7 + 0.6 * hash1(floor(u * ${SEGMENTS}.0 + 0.5) * 5.3 + seed * 41.0);
    } else {
      thin = (1.0 - t * 0.5) * mix(1.0, 0.65, u);
    }
    vec4 a = viewMatrix * vec4(from, 1.0), b = viewMatrix * vec4(to, 1.0);
    vec2 d = b.xy - a.xy;
    float len = length(d);
    vec2 along = len > 0.001 ? d / len : vec2(0.0, 1.0);
    vec2 across = vec2(-along.y, along.x);
    at = mix(a, b, u);
    if (shape == ${BOLT} || shape == ${RIFT}) {
      // Joints thrown aside; lightning's are thrown anew every few hundredths of a second.
      float beat = shape == ${BOLT} ? floor(age * 20.0) : 0.0;
      float joint = floor(u * ${SEGMENTS}.0 + 0.5);
      float big = hash1(floor(joint / 4.0) * 7.7 + seed * 91.0 + beat * 13.0);
      float next = hash1((floor(joint / 4.0) + 1.0) * 7.7 + seed * 91.0 + beat * 13.0);
      float swing = mix(big, next, fract(joint / 4.0)) - 0.5;
      float small = hash1(joint * 3.1 + seed * 37.0 + beat * 5.0) - 0.5;
      float held = min(1.0, min(u, 1.0 - u) * 8.0);
      float wild = shape == ${BOLT} ? 1.0 : 0.6;
      at.xy += across * (swing * min(len * 0.34, 1.5) + small * min(len * 0.1, 0.34)) * held * wild;
    }
    at.xy += across * v * max(width * thin, uPixel * (shape == ${RIFT} ? 1.6 : 0.7));
    span = len;
  }
  vUv = vec2(u, v);
  vInfo = vec4(float(shape), t, age, seed);
  vMore = vec2(a3.y, span);
  vBright = unpackRgb(a2.x);
  vDeep = unpackRgb(a2.y);
  gl_Position = projectionMatrix * at;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vEdge;
flat varying vec4 vInfo;
flat varying vec2 vMore;
flat varying vec3 vBright;
flat varying vec3 vDeep;

void main() {
  int shape = int(vInfo.x + 0.5);
  float t = vInfo.y, age = vInfo.z, seed = vInfo.w;
  float u = vUv.x, v = vUv.y, d = abs(v);
  vec3 light;
  float a;
  float cover = 0.0;
  if (shape == ${RIFT}) {
    // Molten along its lips, black in its depth; the glow dies before the crack closes.
    float heat = max(0.0, 1.0 - t * 1.25);
    float lip = step(0.42, d);
    light = mix(vDeep * 0.12, mix(vDeep, mix(vBright, vec3(1.0), 0.3), bands(heat, 4.0)), max(lip, step(0.75, heat)));
    a = 1.0;
    cover = 1.0;
  } else if (shape == ${BOLT}) {
    float lit = step(0.18, hash1(floor(age * 24.0) + seed * 60.0));
    float heat = (1.15 - d) * min(1.0, 1.5 * (1.0 - t));
    light = ramp(heat, vBright, vDeep);
    a = step(0.06, heat) * lit;
    cover = 0.3;
  } else if (shape == ${ARC}) {
    // White hot along its edge and toward its head, then its colours, torn into lines behind.
    float edge = v * 0.5 + 0.5;
    float lines = noise(vec2(v * 6.5 + seed * 40.0, u * 3.0 + seed * 9.0));
    float heat = (0.3 + 0.75 * vEdge) * (0.2 + 0.85 * edge) * min(1.0, (1.0 - t) / 0.45);
    heat -= 0.4 * step(0.52, lines) * (1.0 - edge * edge);
    light = ramp(heat, vBright, vDeep);
    a = step(0.1, heat);
    cover = 0.4;
  } else if (shape == ${THRUST}) {
    float lines = noise(vec2(v * 6.0 + seed * 20.0, u * vMore.y * 0.8 - age * 9.0));
    float heat = (1.12 - d * 0.85) * (0.4 + 0.65 * u) * min(1.0, (1.0 - t) / 0.45) - 0.3 * d * step(0.55, lines);
    light = ramp(heat, vBright, vDeep);
    a = step(0.1, heat);
    cover = 0.4;
  } else if (shape == ${JET}) {
    // Fire rushing out of a mouth: whole and white there, torn to tongues at its end.
    float along = u * vMore.y;
    float n = noise(vec2(along * 1.5 - uTime * 15.0, v * 2.0)) * 0.6 + noise(vec2(along * 3.4 - uTime * 23.0, v * 4.4 + 9.0)) * 0.4;
    float heat = (1.3 - d * 0.7 - u * 0.45 - n * 0.85) * min(1.0, (1.0 - t) / 0.35);
    light = heat > 0.7 ? vec3(1.0, 0.98, 0.82) : ramp(heat, vBright, vDeep);
    a = step(0.1, heat);
    cover = 0.95;
  } else if (shape == ${BEAM}) {
    float n = noise(vec2(u * vMore.y * 2.2 - uTime * 17.0, v * 2.0 + seed * 30.0));
    float body = step(d, 0.62 + 0.38 * n);
    float coil = line(v - 0.72 * sin(u * vMore.y * 2.6 - uTime * 20.0), 0.16);
    light = d < (0.32 + 0.12 * n) * (1.0 - 0.6 * uCrowd) ? vec3(1.0) : d < 0.6 ? vBright : vDeep;
    light = mix(light, vec3(1.0), coil * 0.7);
    a = max(body * (d < 0.6 ? 0.95 : 0.6), coil) * min(1.0, u * 24.0 + 0.4);
  } else {
    // Light from above: brightest at the ground, streaming, gone near its top.
    float fall = noise(vec2(v * 4.0 + seed * 30.0, u * 5.0 + age * 5.0));
    float core = step(d, 0.38);
    light = core > 0.5 ? mix(vBright, vec3(1.0), 0.8) : d < 0.72 ? vBright : vDeep;
    a = (core > 0.5 ? 0.95 : 0.35 + 0.45 * step(0.45, fall)) * bands(pow(1.0 - u, 0.8) * min(1.0, (1.0 - t) / 0.45), 6.0);
  }
  a *= vMore.x;
  if (a <= 0.0) discard;
  gl_FragColor = shown(light, cover) * a * airy();
}
`;

/** A strip along x (0…1) and across y (−1…1). */
function strip(): THREE.BufferGeometry {
  const positions = new Float32Array((SEGMENTS + 1) * 2 * 3);
  const index: number[] = [];
  for (let k = 0; k <= SEGMENTS; k++) {
    positions.set([k / SEGMENTS, -1, 0, k / SEGMENTS, 1, 0], k * 6);
    if (k < SEGMENTS) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  g.setIndex(index);
  return g;
}

/**
 * The material of a batch of streaks. `onTop`: drawn over the crowd (a slash or a bolt hidden behind
 * the first skeleton reads as nothing); the ground's own cracks lie under it.
 */
export function streakMaterial(uniforms: VfxUniforms, onTop: boolean): THREE.ShaderMaterial {
  return vfxMaterial(uniforms, VERTEX, FRAGMENT, !onTop);
}

/** Lines of light: lightning, blade sweeps, lance thrusts, beams, jets of fire, shafts from the sky; and rifts. */
export class Streaks extends InstanceRing {
  constructor(material: THREE.Material, capacity: number, renderOrder: number) {
    super(strip(), material, capacity, renderOrder);
  }

  /** Jagged lightning from one point to another. `width` is half its thickness (m), as for all. */
  bolt(
    now: number,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    width: number,
    color: number,
    deep: number,
    life: number,
  ): void {
    this.write(BOLT, now, x1, y1, z1, x2, y2, z2, width, color, deep, life, 1);
  }

  /**
   * A blade's sweep: a crescent on a circle of `radius` round (x, y, z), from `heading − half` to
   * `heading + half` (a negative `half` sweeps the other way). With a `speed` it is a whole crescent
   * at once that flies along `heading` instead.
   */
  arc(
    now: number,
    x: number,
    y: number,
    z: number,
    heading: number,
    half: number,
    radius: number,
    width: number,
    color: number,
    deep: number,
    life: number,
    speed = 0,
    follow = false,
    alpha = 1,
    tilt = 0,
  ): void {
    const bits = ARC | (follow ? FOLLOW : 0);
    this.write(bits, now, x, y, z, heading, half, radius, width, color, deep, life, alpha);
    this.data[this.at + 14] = speed;
    this.data[this.at + 15] = tilt;
  }

  /** A spear of light shot from one point to another, its tail following. */
  thrust(
    now: number,
    x1: number,
    y: number,
    z1: number,
    x2: number,
    z2: number,
    width: number,
    color: number,
    deep: number,
    life: number,
  ): void {
    this.write(THRUST, now, x1, y, z1, x2, y, z2, width, color, deep, life, 1);
  }

  /** A steady beam between two points. */
  beam(
    now: number,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    width: number,
    color: number,
    deep: number,
    life: number,
    follow = false,
  ): void {
    const bits = BEAM | (follow ? FOLLOW : 0);
    this.write(bits, now, x1, y1, z1, x2, y2, z2, width, color, deep, life, 1);
  }

  /** Fire (or anything else) spewed from one point to another, `width` to each side at its end. */
  jet(
    now: number,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    width: number,
    color: number,
    deep: number,
    life: number,
    follow = false,
  ): void {
    const bits = JET | (follow ? FOLLOW : 0);
    this.write(bits, now, x1, y1, z1, x2, y2, z2, width, color, deep, life, 1);
  }

  /** The ground torn open from one point to another. */
  rift(
    now: number,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width: number,
    color: number,
    deep: number,
    life: number,
  ): void {
    this.write(RIFT, now, x1, 0.06, z1, x2, 0.06, z2, width, color, deep, life, 1);
  }

  /** A shaft of light standing on (x, z), `height` tall. */
  shaft(
    now: number,
    x: number,
    z: number,
    height: number,
    width: number,
    color: number,
    deep: number,
    life: number,
    follow = false,
    alpha = 1,
  ): void {
    const bits = SHAFT | (follow ? FOLLOW : 0);
    this.write(bits, now, x, 0.05, z, x, height, z, width, color, deep, life, alpha);
  }

  /** How much of the field they have covered (m² × s), for whoever takes it down again. */
  covered = 0;

  /** Where the last record written starts. */
  private at = 0;

  private write(
    bits: number,
    now: number,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    width: number,
    color: number,
    deep: number,
    life: number,
    alpha: number,
  ): void {
    const o = this.take(now + life);
    const d = this.data;
    this.at = o;
    const length = (bits & 15) === ARC ? 2 * Math.abs(y2) * z2 : Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    this.covered += 2 * length * width * life * alpha;
    d[o] = x1;
    d[o + 1] = y1;
    d[o + 2] = z1;
    d[o + 3] = now;
    d[o + 4] = x2;
    d[o + 5] = y2;
    d[o + 6] = z2;
    d[o + 7] = life;
    d[o + 8] = color;
    d[o + 9] = deep;
    d[o + 10] = bits;
    d[o + 11] = Math.random();
    d[o + 12] = width;
    d[o + 13] = alpha;
    d[o + 14] = 0;
    d[o + 15] = 0;
  }
}
