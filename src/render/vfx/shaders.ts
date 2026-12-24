/**
 * GLSL shared by the effect shaders. The scene is drawn about 270 pixels high and scaled up, so
 * everything here is crisp on purpose: hard edges and a few bands of brightness, no smooth
 * gradients, to sit beside pixel art. Where light must fall off softly, bands are dithered.
 */
export const COMMON = /* glsl */ `
#define TAU 6.2831853
uniform float uTime;
uniform float uPixel;
uniform vec2 uHero;
uniform float uCrowd;
uniform float uFloor;

/** A colour packed as 0xRRGGBB in one float. */
vec3 unpackRgb(float c) {
  return vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0;
}
float hash1(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y);
}
/** Round a brightness to n steps. */
float bands(float a, float n) {
  return floor(clamp(a, 0.0, 1.0) * n + 0.5) / n;
}
/** The same, the steps between broken up in a 4 by 4 pattern of pixels (fragment shaders only). */
#define dithered(a, n) (floor(clamp(a, 0.0, 1.0) * n + bayer(gl_FragCoord.xy)) / n)
float bayer(vec2 at) {
  ivec2 p = ivec2(at) & 3;
  int q = p.x ^ p.y;
  return (float(((q & 1) << 3) | ((p.y & 1) << 2) | (q & 2) | (p.y >> 1)) + 0.5) / 16.0;
}
/**
 * The colour of something this hot (0–1): white, bright, its own colour, then dying down. Where the air is
 * full of such things, their white hearts would be all one sees: there they burn in their own colours.
 */
vec3 ramp(float heat, vec3 bright, vec3 own) {
  return heat > 0.7 + 0.35 * uCrowd ? vec3(1.0) : heat > 0.46 ? bright : heat > 0.24 ? own : own * 0.5;
}
/** 1 within w of zero. */
float line(float d, float w) {
  return step(abs(d), w);
}
`;

/** What only the fragment shaders have on top: how an effect comes to the screen. */
export const ON_SCREEN = /* glsl */ `
uniform vec4 uClear;
uniform float uStrength;

/**
 * An effect's light, and how much of what is behind it it hides (0–1), as they go on the screen. Light
 * hides as much as it shines: piled up it grows stronger in its own colour, where light that is only added
 * turns everything white.
 */
vec4 shown(vec3 light, float cover) {
  return vec4(light, max(cover, max(light.r, max(light.g, light.b)))) * uStrength;
}
/** The share of what is over the field that shows here: little of it right in front of the hero. */
float clearing() {
  if (uClear.z <= 0.0) return 1.0;
  vec2 d = (gl_FragCoord.xy - uClear.xy) / uClear.zw;
  return mix(0.2, 1.0, bands(smoothstep(0.45, 1.0, dot(d, d)), 4.0));
}
/** The same for something bright: the more of it there is, the thinner. */
float airy() {
  return clearing() * (1.0 - 0.35 * uCrowd);
}
/** Something solid, of which only this share shows: dots of it are left out. */
#define thinned(share) if ((share) < bayer(gl_FragCoord.xy)) discard
`;
