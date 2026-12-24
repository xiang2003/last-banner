import * as THREE from "three";
import { InstanceRing, STRIDE, vfxMaterial, type VfxUniforms } from "./InstanceRing";

/** Particle shapes (the numbers are the shader's). */
export const SPARK = {
  /** A plain square: embers, grit, distant sparks. */
  dot: 0,
  /** A soft round light. */
  glow: 1,
  /** A four-pointed twinkle. */
  star: 2,
  /** A lit ball of smoke or dust. */
  puff: 3,
  /** A sliver stretched along its flight. */
  streak: 4,
  /** A hollow bubble. */
  bubble: 5,
  snow: 6,
  /** A plus sign: healing. */
  plus: 7,
  /** A tumbling chip of stone or ice. */
  chip: 8,
  /** A tumbling petal or leaf. */
  petal: 9,
  /** A tongue of flame, wide at its foot. */
  flame: 10,
  /** A boiling ball of fire or force: a white heart, its colour, its end colour outside. */
  ball: 11,
  /** A hole in the world: black, with a burning rim. */
  hole: 12,
  /** A disc lying flat, whirling so fast that only streaks of it show. */
  whirl: 13,
  /** A great war hammer, head down. */
  hammer: 14,
} as const;

/** What a particle looks like from birth to death. */
export interface SparkLook {
  shape: number;
  /** Seconds it lives, and its size (m) at birth and at death. */
  life: number;
  size: number;
  endSize: number;
  color: number;
  endColor: number;
  /** Downward pull (m/s²; negative floats up) and how fast the air stops it (per second). */
  gravity: number;
  drag: number;
  /** Turns a second, for shapes that tumble. */
  spin: number;
  /** Covers what is behind it (smoke, dust, stone) instead of adding light. */
  solid: boolean;
  /** How far one's life and size may be from the next one's, as a share. */
  vary: number;
}

/** Fill in a look: small, bright, still and gone in half a second unless told otherwise. */
export function sparkLook(look: Partial<SparkLook> & Pick<SparkLook, "color">): SparkLook {
  return {
    shape: SPARK.dot,
    life: 0.5,
    size: 0.1,
    endSize: look.size ?? 0.1,
    endColor: look.color,
    gravity: 0,
    drag: 0,
    spin: 0,
    solid: false,
    vary: 0.3,
    ...look,
  };
}

const ORBIT = 16;
const SOLID = 32;
const FOLLOW = 64;

const VERTEX = /* glsl */ `
attribute vec4 a0;  // place (or the centre it circles), birth
attribute vec4 a1;  // velocity (or radius, angle, turn), life
attribute vec4 a2;  // size, end size, gravity (or rise), drag (or end radius)
attribute vec4 a3;  // colour, end colour, bits, spin (a ball's or a hole's seed)
varying vec2 vUv;
varying vec3 vColor;
flat varying vec3 vEnd;
flat varying vec4 vInfo;  // shape, t, seed, solid

void main() {
  float age = uTime - a0.w;
  float t = age / a1.w;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  int bits = int(a3.z + 0.5);
  int shape = bits & 15;
  vec3 p, v;
  if ((bits & ${ORBIT}) != 0) {
    float r = mix(a1.x, a2.w, t * t);
    float angle = a1.y + a1.z * age;
    vec2 d = vec2(cos(angle), sin(angle));
    p = a0.xyz + vec3(d.x * r, a2.z * age, d.y * r);
    v = vec3(-d.y * r * a1.z, a2.z, d.x * r * a1.z);
  } else {
    float s = a2.w > 0.001 ? (1.0 - exp(-a2.w * age)) / a2.w : age;
    p = a0.xyz + a1.xyz * s;
    p.y = max(p.y - 0.5 * a2.z * age * age, 0.06);
    v = a1.xyz * exp(-a2.w * age);
    v.y -= a2.z * age;
  }
  if ((bits & ${FOLLOW}) != 0) p.xz += uHero;
  float seed = shape > 10 ? a3.w : fract(a0.w * 7.13 + a0.x * 3.71 + a1.x * 5.17 + a1.z * 2.39);
  float size = max(mix(a2.x, a2.y, t), uPixel);
  vec4 at = viewMatrix * vec4(p, 1.0);
  vec2 corner = position.xy;
  if (shape == 4) {
    vec2 along = (viewMatrix * vec4(v, 0.0)).xy;
    float speed = length(along);
    along = speed > 0.01 ? along / speed : vec2(1.0, 0.0);
    at.xy += along * corner.x * (size + min(speed * 0.07, 1.4));
    at.xy += vec2(-along.y, along.x) * corner.y * max(size * 0.8, uPixel);
  } else if (shape == 8 || shape == 9) {
    float turn = (seed + a3.w * age) * TAU;
    float c = cos(turn), s = sin(turn);
    at.xy += vec2(corner.x * c - corner.y * s, corner.x * s + corner.y * c) * size;
  } else if (shape == 10) {
    at.xy += vec2(corner.x, corner.y * 1.7 + 0.5) * size;
  } else if (shape == 13) {
    // As flat as the ground under the tilted camera.
    at.xy += vec2(corner.x, corner.y * 0.82) * size;
  } else if (shape == 14) {
    at.xy += (corner + vec2(0.0, 0.5)) * size;
  } else {
    at.xy += corner * size;
  }
  vUv = corner * 2.0;
  vEnd = unpackRgb(a3.y);
  vColor = mix(unpackRgb(a3.x), vEnd, t);
  vInfo = vec4(float(shape), t, seed, (bits & ${SOLID}) != 0 ? 1.0 : 0.0);
  gl_Position = projectionMatrix * at;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
flat varying vec3 vEnd;
flat varying vec4 vInfo;

void main() {
  int shape = int(vInfo.x + 0.5);
  float t = vInfo.y;
  vec2 p = vUv;
  float d = length(p);
  float a = 0.0;
  vec3 color = vColor;
  if (shape == 0) {
    a = 1.0;
  } else if (shape == 1) {
    a = bands((1.0 - d) * (1.0 - d), 5.0) * 0.75;
  } else if (shape == 2) {
    // Two crossed slivers and a bright heart, twinkling as it dies.
    float arm = abs(p.x) * abs(p.y) * 14.0 + max(abs(p.x), abs(p.y));
    a = step(arm, 0.95);
    color = mix(color, vec3(1.0), step(arm, 0.45));
  } else if (shape == 3) {
    // Lit from the upper left, eaten away from inside as it thins out.
    float n = noise(p * 2.2 + vInfo.z * 40.0);
    a = dithered((1.08 - d - n * 0.4) * 3.2 * (1.15 - t), 3.0) * step(t * 1.25 - 0.3, n);
    float lit = 0.75 + 0.45 * bands(0.5 + 0.5 * dot(p, vec2(-0.6, 0.75)), 3.0);
    color *= lit;
  } else if (shape == 4) {
    a = step(abs(p.y), 1.0 - abs(p.x));
    color = mix(color, vec3(1.0), step(abs(p.y) + abs(p.x) * 0.6, 0.45) * (1.0 - t));
  } else if (shape == 5) {
    a = step(d, 1.0) * max(step(0.62, d), step(length(p - vec2(-0.3, 0.35)), 0.24));
  } else if (shape == 6) {
    float q = abs(fract((atan(p.y, p.x) + 0.5) / TAU * 6.0) - 0.5);
    a = step(d, 1.0) * max(step(q * d, 0.09), step(d, 0.35));
  } else if (shape == 7) {
    vec2 q = abs(p);
    a = max(step(q.x, 0.34) * step(q.y, 1.0), step(q.y, 0.34) * step(q.x, 1.0));
    color = mix(color, vec3(1.0), step(max(q.x, q.y), 0.4));
  } else if (shape == 8) {
    a = step(abs(p.x) + abs(p.y) * 0.8, 1.0);
    color *= p.x + p.y > 0.1 ? 0.6 : 1.1;
  } else if (shape == 9) {
    a = step(p.x * p.x + p.y * p.y * 4.0, 1.0);
    color *= p.y > 0.0 ? 0.75 : 1.1;
  } else if (shape == 11) {
    float e = d + (noise(p * 2.3 + vec2(uTime * 5.0, uTime * -7.0) + vInfo.z * 20.0) - 0.4) * 0.5;
    // It burns out from the outside in, its heart cooling first.
    a = step(e + t * t * 0.85, 1.0);
    float hot = 1.0 - t;
    color = e < 0.44 * hot ? mix(color, vec3(1.0, 1.0, 0.92), 0.8) : e < 0.3 + 0.48 * hot ? color : vEnd;
  } else if (shape == 12) {
    float e = d + (noise(p * 3.0 - uTime * 3.0) - 0.5) * 0.18;
    a = step(e, 1.0);
    color = e < 0.7 ? vec3(0.02, 0.0, 0.05) : e < 0.86 ? color : vEnd;
  } else if (shape == 13) {
    float turn = atan(p.y, p.x) / TAU + uTime * 5.0 + vInfo.z;
    float tail = fract(-turn * 2.0);
    float heat = (1.0 - tail * 1.15) * smoothstep(0.35, 0.95, d) * 0.92;
    a = step(d, 1.0) * step(0.12, heat);
    color = ramp(heat, color, vEnd);
  } else if (shape == 14) {
    // Its head at the bottom, a block at each end of it, the haft standing above.
    vec2 q = vec2(abs(p.x), p.y + 0.52);
    float block = step(0.5, q.x);
    float tall = mix(0.3, 0.42, block);
    float head = step(q.x, 0.95) * step(abs(q.y), tall) * step(q.x + abs(q.y), 1.26);
    float haft = step(q.x, 0.12) * step(-0.25, p.y);
    float knob = step(length(p - vec2(0.0, 0.86)), 0.19);
    a = max(head, max(haft, knob)) * dithered((1.0 - t) * 5.0, 1.0);
    if (head > 0.0) {
      color = q.y < -0.08 ? vEnd : color;
      color = mix(color, vec3(1.0), step(tall - 0.1, q.y) * 0.9);
      color *= 1.0 - 0.5 * line(q.x - 0.5, 0.035);
      color = mix(color, vec3(1.0), step(q.x + abs(q.y), 0.2));
    } else {
      color = knob > 0.0 || fract(p.y * 4.0) < 0.5 ? color : vEnd * 0.7;
    }
  } else {
    // Wide low down, licking to a point; hotter toward its foot.
    float h = p.y * 0.5 + 0.5;
    float sway = (noise(vec2(h * 3.0 - uTime * 7.0, vInfo.z * 50.0)) - 0.5) * 0.7 * h;
    float w = (1.0 - h) * (0.45 + 0.75 * h) * 1.5;
    float q = abs(p.x - sway) / max(w, 0.01);
    a = step(q, 1.0);
    color = mix(color, vec3(1.0, 0.96, 0.75), step(q + h * 1.3, 0.75));
  }
  if (shape < 11 && t > 0.6) a *= bands((1.0 - t) / 0.4, 4.0);
  if (a <= 0.0) discard;
  gl_FragColor = shown(color, vInfo.w) * a * airy();
}
`;

/** The material every spark batch shares. */
export function sparkMaterial(uniforms: VfxUniforms): THREE.ShaderMaterial {
  return vfxMaterial(uniforms, VERTEX, FRAGMENT);
}

/**
 * Particles: sparks, embers, smoke, snow. Each flies on its own once thrown (InstanceRing): straight,
 * slowed by the air and pulled by gravity, or circling a point while its circle widens or closes.
 */
export class Sparks extends InstanceRing {
  constructor(material: THREE.Material, capacity: number, renderOrder: number) {
    super(new THREE.PlaneGeometry(1, 1), material, capacity, renderOrder);
  }

  /** Throw one from (x, y, z) at `now`. */
  fly(
    look: SparkLook,
    now: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    follow = false,
  ): void {
    this.write(look, now, x, y, z, follow ? FOLLOW : 0);
    const d = this.data;
    const o = this.at;
    d[o + 4] = vx;
    d[o + 5] = vy;
    d[o + 6] = vz;
    d[o + 10] = look.gravity;
    d[o + 11] = look.drag;
  }

  /**
   * Send one round (x, z) from `angle` at `turn` radians a second, its circle going from `radius` to
   * `endRadius` while it climbs `rise` metres a second.
   */
  orbit(
    look: SparkLook,
    now: number,
    x: number,
    y: number,
    z: number,
    radius: number,
    endRadius: number,
    angle: number,
    turn: number,
    rise: number,
    follow = false,
  ): void {
    this.write(look, now, x, y, z, ORBIT | (follow ? FOLLOW : 0));
    const d = this.data;
    const o = this.at;
    d[o + 4] = radius;
    d[o + 5] = angle;
    d[o + 6] = turn;
    d[o + 10] = rise;
    d[o + 11] = endRadius;
  }

  /** One that holds still: a light a flying shot carries, written anew every frame. */
  hold(
    shape: number,
    now: number,
    x: number,
    y: number,
    z: number,
    size: number,
    color: number,
    endColor: number,
    solid: boolean,
    seed = 0,
  ): void {
    const o = this.take(now + 1);
    const d = this.data;
    d.fill(0, o, o + STRIDE);
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = now;
    d[o + 7] = 1;
    d[o + 8] = size;
    d[o + 9] = size;
    d[o + 12] = color;
    d[o + 13] = endColor;
    d[o + 14] = shape + (solid ? SOLID : 0);
    d[o + 15] = seed;
  }

  /** Where the record being written starts. */
  private at = 0;

  private write(look: SparkLook, now: number, x: number, y: number, z: number, bits: number): void {
    const life = look.life * (1 + (Math.random() * 2 - 1) * look.vary);
    const scale = 1 + (Math.random() * 2 - 1) * look.vary;
    const o = this.take(now + life);
    const d = this.data;
    this.at = o;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = now;
    d[o + 7] = life;
    d[o + 8] = look.size * scale;
    d[o + 9] = look.endSize * scale;
    d[o + 12] = look.color;
    d[o + 13] = look.endColor;
    d[o + 14] = look.shape + bits + (look.solid ? SOLID : 0);
    d[o + 15] = look.spin;
  }
}
