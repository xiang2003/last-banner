import * as THREE from "three";
import { GLYPHS } from "../../content/glyphs";
import { InstanceRing, STRIDE, vfxMaterial, type VfxUniforms } from "./InstanceRing";

/** What is drawn on the ground (the numbers are the shader's). */
export const MARK = {
  /** A shock front racing outward, its wake torn. `param`: the wake's width, a share of the radius. */
  shock: 0,
  /** The fire of a burst, white hot at first, burning away in layers. */
  flash: 1,
  /** Light falling on the ground. */
  glow: 2,
  /** A circle of runes, a six-pointed star inside. `param`: radians it turns a second. */
  rune: 3,
  /** Ice spreading over the ground. */
  frost: 4,
  /** The ground split from the middle: glowing, then dark. */
  cracks: 5,
  /** Burnt ground with embers in it. */
  scorch: 6,
  /** Burning ground. */
  fire: 7,
  /** A bubbling pool. */
  bog: 8,
  /** Arms spiralling inward (`param` > 0: turns a second) or outward (< 0). */
  swirl: 9,
  /** A place about to be struck: a turning dashed ring and one closing in. */
  target: 10,
  /** Rays standing out from the middle. */
  rays: 11,
  /** Light along both axes. `param`: the arms' half width, a share of the radius. */
  cross: 12,
  /** Lightning crawling over the ground. */
  web: 13,
  /** Rings within rings, moving outward. `param`: how many. */
  ripple: 14,
  /** The face of a die, in light. `param`: its number. */
  pips: 15,
  /** A character of GLYPHS, written in fire. `param`: which one. */
  glyph: 16,
  /** A piece of a stroke of ink along its x axis (`turn`): it runs dry in its bristles. */
  ink: 17,
  /** Light running along such a piece. `param`: the share of its half length that is lit. */
  edge: 18,
  /** A blot of ink; many side by side are one pool. `param` 1: a pond that stays, slowly turning. */
  blot: 19,
} as const;

/** Everything about a mark that has a usual value. */
export interface MarkOptions {
  /** Radius it starts at, a share of its full one (a shock front, a flash). */
  from?: number;
  /** See MARK. */
  param?: number;
  /** Brightness (0–1). */
  alpha?: number;
  /** Turned by this much (radians). */
  turn?: number;
  /** Seconds before it shows. */
  delay?: number;
  /** Moves with the hero; its x and z are then measured from them. */
  follow?: boolean;
  /** What makes it unlike the next one (0–1); by chance if left out. */
  seed?: number;
}

const VERTEX = /* glsl */ `
attribute vec4 a0;  // x, z, birth, life
attribute vec4 a1;  // radius, starting share, turn, follow
attribute vec4 a2;  // colour, deep colour, shape, seed
attribute vec4 a3;  // param, alpha
varying vec2 vP;
varying vec2 vWorld;
flat varying vec4 vInfo;  // shape, t, age, seed
flat varying vec4 vMore;  // starting share, param, alpha, seconds left
flat varying vec3 vBright;
flat varying vec3 vDeep;

void main() {
  float age = uTime - a0.z;
  float t = age / a0.w;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec2 p = position.xy;
  vec2 at = a0.xy + p * a1.x + uHero * a1.w;
  float c = cos(a1.z), s = sin(a1.z);
  vP = vec2(p.x * c + p.y * s, p.y * c - p.x * s);
  vWorld = at;
  vInfo = vec4(a2.z, t, age, a2.w);
  vMore = vec4(a1.y, a3.x, a3.y, a0.w - age);
  vBright = unpackRgb(a2.x);
  vDeep = unpackRgb(a2.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(at.x, 0.04, at.y, 1.0);
}
`;

/** How wide a piece of ink is, a share of how long. */
export const INK_WIDE = 0.72;
/** The rows of all glyphs, a bit for each cell: the lowest is the leftmost. */
const CELLS = GLYPHS[0].rows.length;
const GLYPH_ROWS = GLYPHS.flatMap(({ rows }) =>
  rows.map((row) => [...row].reduce((bits, cell, k) => bits + (cell === "#" ? 2 ** k : 0), 0)),
);

const FRAGMENT = /* glsl */ `
const int GLYPH_ROWS[${GLYPH_ROWS.length}] = int[${GLYPH_ROWS.length}](${GLYPH_ROWS.join(", ")});

/** Whether the cell of character \`n\` at \`c\` is lit. */
float written(int n, ivec2 c) {
  if (c.x < 0 || c.y < 0 || c.x >= ${CELLS} || c.y >= ${CELLS}) return 0.0;
  return float((GLYPH_ROWS[n * ${CELLS} + c.y] >> c.x) & 1);
}

varying vec2 vP;
varying vec2 vWorld;
flat varying vec4 vInfo;
flat varying vec4 vMore;
flat varying vec3 vBright;
flat varying vec3 vDeep;

/** Distance to the nearest edge of a random mosaic. */
float mosaic(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float near = 8.0, next = 8.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hash2(i + g), hash2(i + g + 57.0));
      float d = length(g + o - f);
      if (d < near) { next = near; near = d; } else if (d < next) next = d;
    }
  return next - near;
}

/** The outline of a triangle inside a circle of radius r. */
float triangle(vec2 p, float r, float w) {
  float d = max(p.y, max(dot(p, vec2(0.866, -0.5)), dot(p, vec2(-0.866, -0.5))));
  return line(d - r * 0.5, w);
}

void main() {
  float r = length(vP);
  int shape = int(vInfo.x + 0.5);
  if (r > 1.0 && shape != ${MARK.glyph}) discard;
  float t = vInfo.y, age = vInfo.z, seed = vInfo.w;
  float param = vMore.y;
  vec2 dir = vP / max(r, 0.001);
  float angle = atan(vP.y, vP.x);
  // One game pixel as a share of the radius: lines never get thinner than that.
  float px = max(fwidth(vP.x), fwidth(vP.y)) * 0.6;
  // Appears at once, leaves over the last part of its life.
  float stay = min(1.0, age / 0.12) * min(1.0, vMore.w / 0.45);
  vec3 light = vec3(0.0);
  vec3 paint = vDeep;
  float cover = 0.0;

  if (shape == 0) {
    float front = mix(vMore.x, 1.0, 1.0 - pow(1.0 - t, 2.4));
    float e = (front - r) / max(param * (1.0 - 0.5 * t), px * 2.0);
    if (e >= 0.0 && e < 1.0) {
      float torn = 0.45 + 0.55 * step(0.42, noise(dir * 9.0 + seed * 23.0 + e));
      float a = bands((1.0 - e) * (1.0 - t * t) * torn, 4.0);
      light = mix(vBright, vec3(1.0), step(e, 0.3) * (1.0 - t)) * a;
    }
  } else if (shape == 1) {
    // Burning outward: the noise runs with the flames.
    float n = noise(dir * (2.0 + r * 3.0) - r * 2.5 + age * 6.0 + seed * 19.0) * 0.55 + noise(vP * 9.0 - seed * 7.0) * 0.45;
    float reach = mix(vMore.x, 1.0, 1.0 - pow(1.0 - min(1.0, t * 2.2), 2.0));
    float heat = 1.3 - r / reach * 0.62 - t * 1.25 - n * 0.6;
    if (r < reach && heat > 0.0) {
      light = heat > 0.72 ? mix(vBright, vec3(1.0), 0.85)
        : heat > 0.46 ? mix(vBright, vec3(1.0), 0.25)
        : heat > 0.28 ? mix(vDeep, vBright, 0.6)
        : heat > 0.12 ? vDeep
        : vDeep * 0.45;
      cover = 0.7;
    }
  } else if (shape == 2) {
    float a = pow(1.0 - r, 2.0) * (1.0 - t);
    light = mix(vDeep, vBright, a) * dithered(a, 8.0) * 0.85;
  } else if (shape == 3) {
    float turn = param * age;
    float a1 = angle + turn;
    float c = cos(turn), s = sin(turn);
    vec2 q = vec2(vP.x * c - vP.y * s, vP.x * s + vP.y * c);
    float w = max(0.022, px);
    float g = line(r - 0.96, w) + line(r - 0.74, w * 0.8);
    // Letters between the two rings: small blocks, different every place.
    float cell = a1 / TAU * 22.0;
    vec2 in_ = vec2(fract(cell), (r - 0.78) / 0.14);
    if (in_.y > 0.0 && in_.y < 1.0 && in_.x > 0.2 && in_.x < 0.8)
      g += step(0.42, hash2(vec2(floor(cell), floor(in_.y * 3.0) + floor(in_.x * 3.0) * 5.0) + seed * 9.0));
    g += triangle(q, 0.74, w * 0.8) * step(r, 0.74) + triangle(-q, 0.74, w * 0.8) * step(r, 0.74);
    g += line(r - 0.24, w);
    // Drawn round by a quick hand.
    g *= step(fract(angle / TAU + 0.5), age / 0.25);
    light = vBright * min(g, 1.0) * bands(stay, 4.0) + vDeep * bands((1.0 - r) * 0.8, 4.0) * stay * 0.6;
  } else if (shape == 4) {
    float grow = min(1.0, age / 0.18);
    float edge = r + 0.22 * (noise(dir * 4.0 + seed * 31.0) - 0.5);
    if (edge < grow) {
      float fold = mod(angle + seed * 6.0, TAU / 6.0) - TAU / 12.0;
      vec2 q = vec2(cos(fold), abs(sin(fold))) * r;
      float w = max(0.018, px);
      float branch = line(q.y - (fract(q.x * 4.5) * 0.18), w) * step(q.y, 0.2) * step(0.12, r);
      float veins = step(mosaic(vP * 3.4 + seed * 11.0), 0.07);
      float ice = max(line(q.y, w), max(branch, veins * 0.75));
      ice = max(ice, step(grow - 0.09, edge) * (1.0 - t));
      // Bright as it forms, then it only glints.
      light = mix(vBright, vec3(1.0), 0.35) * ice * bands(stay, 4.0) * mix(0.8, 0.42, smoothstep(0.12, 0.45, t));
      cover = 0.42 * stay;
    }
  } else if (shape == 5) {
    float grow = min(1.0, age / 0.12);
    float bend = (noise(vec2(r * 6.0, seed * 37.0)) - 0.5) * 1.3 + (noise(vec2(r * 17.0, seed * 11.0)) - 0.5) * 0.45;
    float ray = (angle + bend) / TAU * 9.0 + seed * 9.0;
    float off = abs(fract(ray) - 0.5) * TAU / 9.0 * r;
    float reach = (0.6 + 0.4 * hash1(floor(ray) + seed * 71.0)) * grow;
    float w = 0.055 * (1.0 - r / max(reach, 0.01)) + px;
    float split = step(off, w) * step(r, reach);
    float net = step(mosaic(vP * 4.2 + seed * 5.0), 0.05 + px * 0.5) * step(r, 0.62 * grow);
    float all_ = max(split, net * 0.8);
    float heat = max(0.0, 1.0 - age / 0.7);
    light = mix(vBright, vec3(1.0), step(off, w * 0.45) * heat) * all_ * bands(heat, 4.0);
    paint = vDeep * 0.22;
    cover = all_ * 0.85 * stay;
  } else if (shape == 6) {
    float n = noise(vP * 3.2 + seed * 13.0) * 0.65 + noise(vP * 8.0 + seed * 3.0) * 0.35;
    float burn = step(r + (n - 0.5) * 0.6, 0.78);
    paint = vec3(0.045, 0.03, 0.05);
    cover = burn * (0.38 + 0.3 * step(r + (n - 0.5) * 0.5, 0.5)) * stay;
    float ember = step(0.7, noise(vP * 11.0 + seed * 29.0)) * step(0.45, noise(vec2(age * 5.0, floor(vP.x * 9.0) + floor(vP.y * 9.0) * 3.0)));
    light = vBright * ember * burn * bands(1.0 - t, 4.0) * 0.9;
  } else if (shape == 7) {
    // Tongues licking up-screen, in the ground's own coordinates: patches side by side burn as one, and
    // where much of it burns the same gaps open in all of them.
    vec2 w = vWorld;
    float n = noise(vec2(w.x * 2.7, w.y * 1.7 + uTime * 3.2)) * 0.6 + noise(vec2(w.x * 6.0 + 9.0, w.y * 3.8 + uTime * 6.0)) * 0.4;
    float heat = (1.0 - r * r) * 0.8 * stay + n * 1.15 - 0.92 - 0.4 * uFloor;
    if (heat > 0.0) {
      light = heat > 0.62 ? mix(vBright, vec3(1.0, 0.98, 0.8), 0.8)
        : heat > 0.42 ? vBright
        : heat > 0.26 ? mix(vDeep, vBright, 0.45)
        : heat > 0.12 ? vDeep
        : vDeep * 0.45;
      cover = 0.92;
    }
  } else if (shape == 8) {
    float edge = r + 0.16 * (noise(dir * 2.4 + vec2(uTime * 0.5, seed * 9.0)) - 0.5);
    if (edge < 0.94) {
      // Slow curdled swirls, brighter where they fold.
      vec2 w = vWorld + 0.5 * vec2(noise(vWorld * 0.9 + uTime * 0.22), noise(vWorld * 0.9 - uTime * 0.2 + 40.0));
      float n = noise(w * 1.7 + uTime * 0.12) * 0.62 + noise(w * 4.1 - uTime * 0.25) * 0.38;
      paint = vDeep * (n > 0.66 ? 0.95 : n > 0.53 ? 0.62 : n > 0.4 ? 0.42 : 0.28);
      cover = 0.74 * stay * (n > 0.53 ? 1.0 : 1.0 - 0.7 * uFloor);
      vec2 g = vWorld * 1.9;
      vec2 id = floor(g);
      float beat = fract(uTime * 0.8 + hash2(id + seed));
      vec2 off = fract(g) - 0.5 - (vec2(hash2(id + 3.0), hash2(id + 7.0)) - 0.5) * 0.4;
      float bubble = line(length(off) - beat * 0.32, 0.055) * step(beat, 0.92);
      float rim = step(0.94 - 0.035 - px, edge) * step(0.34, noise(dir * 5.0 + uTime * 0.5 + seed * 7.0));
      float fold = line(n - 0.6, 0.018);
      light = (vBright * max(bubble * 0.75, rim * 0.5) + vDeep * fold * 0.6) * bands(stay, 4.0);
    }
  } else if (shape == 9) {
    float s = angle / TAU * 3.0 + log(r + 0.06) * 1.1 + uTime * param;
    float q = fract(s);
    float arm = step(0.45, q) * (0.35 + 0.65 * step(0.72, q)) * (0.5 + 0.5 * step(0.4, noise(vec2(q * 5.0, r * 9.0 + seed))));
    float mask = smoothstep(0.08, 0.3, r) * (1.0 - smoothstep(0.6, 1.0, r));
    light = mix(vDeep, vBright, step(0.72, q)) * bands(arm * mask * stay, 5.0);
    paint = vDeep * 0.35;
    cover = bands((1.0 - r) * stay, 4.0) * 0.55;
  } else if (shape == 10) {
    float w = max(0.035, px);
    float dash = step(0.4, fract((angle + uTime * 1.8) / TAU * 10.0));
    float close = line(r - (1.0 - t) * 0.9, w * 0.8);
    light = vBright * max(line(r - 0.95, w) * dash, close) + vDeep * bands((1.0 - r) * t, 4.0) * 0.8;
  } else if (shape == 11) {
    float ray = (angle + param * age) / TAU * 14.0;
    float q = abs(fract(ray) - 0.5) * 2.0;
    float len = (0.55 + 0.45 * hash1(floor(ray) + seed * 53.0)) * min(1.0, age / 0.1);
    float a = step(q, (1.0 - r / max(len, 0.01)) * 0.75);
    light = mix(vBright, vec3(1.0), step(r, 0.25)) * a * bands(1.0 - t, 5.0);
  } else if (shape == 12) {
    float reach = min(1.0, age / 0.1);
    vec2 q = abs(vP);
    float off = min(q.x, q.y);
    float w = param * (1.0 - t * 0.8) * (1.0 - max(q.x, q.y) * 0.55) + px;
    float a = step(off, w) * step(max(q.x, q.y), reach);
    light = mix(vBright, vec3(1.0), step(off, w * 0.45)) * a * bands(1.0 - t * t, 5.0);
  } else if (shape == 13) {
    float beat = floor(age * 22.0);
    float n = noise(vP * 3.6 + beat * 3.7 + seed * 17.0);
    float n2 = noise(vP * 7.0 - beat * 5.1 + seed * 5.0);
    float a = max(line(n - 0.5, 0.035), line(n2 - 0.5, 0.03) * 0.6);
    light = mix(vBright, vec3(1.0), step(abs(n - 0.5), 0.016)) * bands(a * (1.0 - r) * 1.6 * (1.0 - t), 4.0);
  } else if (shape == 15) {
    vec2 q = vP * 1.42;
    vec2 a = abs(q);
    int n = int(param + 0.5);
    float d = 9.0;
    if (n % 2 == 1) d = length(q);
    if (n == 2 || n == 3) d = min(d, min(length(q - vec2(0.52, -0.52)), length(q + vec2(0.52, -0.52))));
    if (n > 3) d = min(d, length(a - 0.52));
    if (n == 6) d = min(d, length(vec2(a.x - 0.52, q.y)));
    // It springs up a little too large, and fades.
    float size = (n == 1 ? 0.34 : 0.21) * (1.0 + 0.5 * max(0.0, 1.0 - age / 0.12));
    float edge = max(a.x, a.y);
    float pip = step(d, size);
    float frame = line(edge - 0.93, max(0.045, px * 1.42));
    float left = bands(min(1.0, (1.0 - t) * 1.6), 5.0);
    light = mix(vBright, vec3(1.0), 0.6 * step(d, size * 0.55)) * pip * left * 0.85 + vBright * frame * left * 0.8;
    light += vDeep * step(edge, 0.93) * left * 0.22;
  } else if (shape == 16) {
    // One stroke of the hand from the upper left to the lower right, then it burns down to embers.
    vec2 g = (vP * 0.5 + 0.5) * ${CELLS}.0;
    ivec2 c = ivec2(floor(g));
    int n = int(param + 0.5);
    float at = (g.x * 0.35 + g.y) / (${CELLS}.0 * 1.35);
    float since = age - at * 0.45;
    if (since > 0.0) {
      vec2 f = fract(g) - 0.5;
      // Its strokes, and a glow round them.
      float on = written(n, c);
      vec2 side = sign(f);
      float near = max(written(n, c + ivec2(side.x, 0)), written(n, c + ivec2(0, side.y)));
      float flicker = noise(vec2(vWorld.x * 3.1, vWorld.y * 2.2 + uTime * 3.6));
      float heat = max(0.0, 1.0 - since / 0.35);
      float left = min(1.0, vMore.w / 0.7);
      if (on > 0.5) {
        // White hot where the brush has just been, then glowing.
        vec3 glow = flicker > 0.66 ? vBright : flicker > 0.42 ? vDeep : vDeep * 0.62;
        light = mix(glow, vec3(1.0, 0.98, 0.86), heat * 0.85) * bands(left, 4.0);
        cover = 0.5 * left;
      } else if (near > 0.5) {
        light = vDeep * 0.5 * bands(left * (0.5 + 0.5 * flicker), 4.0);
      }
    }
  } else if (shape == 17 || shape == 18) {
    // Rounded at both ends, and the same bristles all along, whichever piece they are in.
    float side = abs(vP.y) / ${INK_WIDE};
    float end = max(abs(vP.x) - 0.4, 0.0) / 0.6;
    if (length(vec2(end, side)) > 1.0) discard;
    float hair = noise(vec2(vP.y * 9.0 + 31.0, 4.0));
    if (shape == 17) {
      float dry = smoothstep(0.5, 1.05, side) * 0.75 + t * t * 0.95;
      float wear = hair * 0.6 + noise(vWorld * 2.3) * 0.5;
      if (dry > wear + 0.12) discard;
      paint = vDeep * 0.17;
      cover = 0.86 * min(1.0, age / 0.08);
      // Wet: its edge and a few hairs catch the light.
      float gleam = step(0.8, side) * 0.55 + step(0.72, hair) * step(0.45, noise(vWorld * 1.7 + 9.0)) * 0.5;
      light = mix(vDeep, vBright, 0.35) * gleam * (1.0 - t) * 0.8;
    } else {
      // A line of light as thin as a blade, and its shine on the hairs beside it.
      if (abs(vP.x) > param) discard;
      float blade = step(side, 0.2 * (1.0 - t));
      float shine = (1.0 - side) * (1.0 - t) * (0.25 + 0.75 * step(0.5, hair));
      light = mix(vBright, vec3(1.0), 0.5) * blade + vDeep * bands(shine, 4.0) * 0.7;
    }
  } else if (shape == 19) {
    float grow = 1.0 - pow(1.0 - min(1.0, age / 0.2), 2.0);
    float ragged = r + 0.3 * (noise(dir * 2.6 + seed * 17.0) - 0.5) + 0.14 * (noise(dir * 8.0 + seed * 7.0) - 0.5);
    if (ragged > 0.88 * grow) discard;
    // Marbled: pale lines where the ink folds, one pattern over all the blots.
    float slow = uTime * (param > 0.5 ? 0.16 : 0.05);
    vec2 w = vWorld * 0.55 + 0.7 * vec2(noise(vWorld * 0.5 + slow), noise(vWorld * 0.5 - slow + 40.0));
    float fold = abs(fract(noise(w * 1.6) * 4.5 + slow) - 0.5);
    float left = min(1.0, vMore.w / 0.6);
    paint = vDeep * (fold < 0.2 ? 0.26 : 0.15);
    cover = 0.88 * bands(left, 4.0);
    light = mix(vDeep, vBright, 0.5) * step(fold, 0.06) * left * 0.55;
  } else {
    float q = fract(r * param - age * 2.2);
    light = mix(vDeep, vBright, step(0.9, q)) * step(0.78, q) * bands((1.0 - r) * 1.3 * stay, 4.0);
  }

  float alpha = vMore.z;
  if (cover <= 0.0 && max(light.r, max(light.g, light.b)) <= 0.0) discard;
  gl_FragColor = shown(light, cover);
  gl_FragColor.rgb += paint * cover * uStrength;
  gl_FragColor *= alpha;
}
`;

/** The material every mark batch shares. */
export function markMaterial(uniforms: VfxUniforms): THREE.ShaderMaterial {
  return vfxMaterial(uniforms, VERTEX, FRAGMENT);
}

/** Where the ground in sight is looked at (`apart`: m). */
const POINTS = { columns: 13, rows: 9, apart: 1.5 } as const;

/** Animated marks on the ground: shock fronts, rune circles, ice, cracks, burning and poisoned ground. */
export class Marks extends InstanceRing {
  /** Records of what burns now, only used while `smothered` counts. */
  private readonly live: number[] = [];

  constructor(material: THREE.Material, capacity: number, renderOrder: number) {
    super(new THREE.PlaneGeometry(2, 2), material, capacity, renderOrder);
  }

  /** The share of the ground seen round (x, z) that burns or bubbles at `now`, told by a grid of points. */
  smothered(now: number, x: number, z: number): number {
    const d = this.data;
    const { live } = this;
    live.length = 0;
    for (let o = 0; o < this.count * STRIDE; o += STRIDE) {
      const burns = d[o + 10] === MARK.fire || d[o + 10] === MARK.bog;
      if (burns && now >= d[o + 2] && now < d[o + 2] + d[o + 3]) live.push(o);
    }
    if (live.length === 0) return 0;
    const { columns, rows, apart } = POINTS;
    let n = 0;
    for (let k = 0; k < columns * rows; k++) {
      const px = x + ((k % columns) - (columns - 1) / 2) * apart;
      const pz = z + (Math.floor(k / columns) - (rows - 1) / 2) * apart;
      if (live.some((o) => (d[o] - px) ** 2 + (d[o + 1] - pz) ** 2 < d[o + 4] ** 2)) n++;
    }
    return n / (columns * rows);
  }

  /** Put `shape` (MARK) at (x, z) for `life` seconds. */
  add(
    shape: number,
    now: number,
    x: number,
    z: number,
    radius: number,
    life: number,
    color: number,
    deep: number,
    options: MarkOptions = {},
  ): void {
    const born = now + (options.delay ?? 0);
    const o = this.take(born + life);
    const d = this.data;
    d[o] = x;
    d[o + 1] = z;
    d[o + 2] = born;
    d[o + 3] = life;
    d[o + 4] = radius;
    d[o + 5] = options.from ?? 0.2;
    d[o + 6] = options.turn ?? 0;
    d[o + 7] = options.follow ? 1 : 0;
    d[o + 8] = color;
    d[o + 9] = deep;
    d[o + 10] = shape;
    d[o + 11] = options.seed ?? Math.random();
    d[o + 12] = options.param ?? 0.3;
    d[o + 13] = options.alpha ?? 1;
  }
}
