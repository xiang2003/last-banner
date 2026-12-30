import * as THREE from "three";
import { AVALANCHE, FUSE } from "../../content/lands/frost/works";
import { COMMON } from "../vfx/shaders";

/** The time that all of them share. */
export type Clock = THREE.IUniform<number>;

/**
 * Flat things on the ground: `vAt` is where on it (as its geometry has it, or as its attribute `at` says),
 * `vInfo` what `Many.add` was told.
 */
const VERTEX = /* glsl */ `
  varying vec2 vAt;
  varying vec3 vInfo;
  #ifdef BENT
    attribute vec2 at;
  #endif
  void main() {
    vAt = position.xz;
    #ifdef BENT
      vAt = at;
    #endif
    vInfo = vec3(1.0);
    #ifdef USE_INSTANCING_COLOR
      vInfo = instanceColor;
    #endif
    vec4 place = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      place = instanceMatrix * place;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * place;
  }`;

function onGround(
  clock: Clock,
  main: string,
  uniforms: Record<string, THREE.IUniform> = {},
  parameters: THREE.ShaderMaterialParameters = {},
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: clock, ...uniforms },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec2 vAt;
      varying vec3 vInfo;
      ${Object.keys(uniforms)
        .map((name) => `uniform float ${name};`)
        .join("\n")}
      void main() {
        vec4 c = vec4(0.0);
        ${main}
        if (c.a < 0.01) discard;
        gl_FragColor = c;
      }`,
    ...parameters,
  });
}

/**
 * "Stand here": a golden circle whose arc fills up (from its far side, clockwise). Told: how full it is, how
 * strong. One and the same sign for all that the hero can break, topple or kick.
 */
export const standMaterial = (clock: Clock) =>
  onGround(
    clock,
    /* glsl */ `
      float d = length(vAt);
      float share = fract(atan(vAt.x, -vAt.y) / TAU + 1.0);
      float line = step(abs(d - 0.9), 0.03) * 0.6;
      float arc = step(abs(d - 0.87), 0.1) * step(share, vInfo.r) * 0.95;
      float field = step(d, 0.9) * (0.13 + 0.06 * sin(uTime * 6.0));
      c = vec4(1.0, 0.84, 0.36, vInfo.g * max(max(line, arc), field));`,
  );

/** Lightning that is about to run from one rod to the next. Told: how near it is (0-1), its length / 20, a seed. */
export const threadMaterial = (clock: Clock) =>
  onGround(
    clock,
    /* glsl */ `
      float near = vInfo.r;
      float along = vAt.x * vInfo.g * 20.0;
      float ends = min(along, vInfo.g * 20.0 - along);
      float tick = floor(uTime * 15.0);
      float wild = smoothstep(0.0, 0.7, ends) * (0.14 + 0.42 * near);
      float path = wild * (noise(vec2(along * 1.8, tick * 3.1 + vInfo.b * 57.0)) - 0.5);
      float off = abs(vAt.y - path);
      float core = step(off, 0.018 + 0.035 * near);
      float glow = exp(-off * 10.0) * (0.18 + 0.5 * near);
      float on = step(hash1(tick + vInfo.b * 91.0), 0.4 + 0.6 * near);
      vec3 blue = mix(vec3(0.3, 0.56, 1.0), vec3(0.74, 0.9, 1.0), core);
      c = vec4(blue, on * max(core * (0.4 + 0.6 * near), glow));`,
    {},
    { blending: THREE.AdditiveBlending },
  );

/** The shadow of a storm cloud. Told: how near its lightning is (0-1), how much of it is there. */
export const cloudMaterial = (clock: Clock) =>
  onGround(
    clock,
    /* glsl */ `
      float d = length(vAt) + 0.3 * (noise(vAt * 2.1 + uTime * 0.3) - 0.5)
        + 0.12 * (noise(vAt * 6.0 - uTime * 0.5) - 0.5);
      float body = 1.0 - smoothstep(0.66, 0.9, d);
      float dark = 0.4 + 0.32 * vInfo.r;
      float flicker = step(0.8, noise(vAt * 4.5 + floor(uTime * 13.0) * 1.7)) * vInfo.r;
      vec3 night = mix(vec3(0.04, 0.06, 0.15), vec3(0.45, 0.68, 1.0), flicker * 0.8);
      c = vec4(night, vInfo.g * dithered(body * dark, 9.0));`,
  );

/**
 * The fuse, seen along its length (`vAt.x`, metres from its beginning; `vAt.y` across): rope that has not
 * burnt yet, ash behind the spark, and before the spark the stretch where a foot puts it out.
 */
export const fuseMaterial = (clock: Clock) =>
  onGround(
    clock,
    /* glsl */ `
      if (vAt.x > uLaid) discard;
      float off = abs(vAt.y);
      float ahead = vAt.x - uSpark;
      float twist = step(0.5, fract(vAt.x * 4.5 + vAt.y * 5.0));
      vec3 rope = mix(vec3(0.93, 0.77, 0.5), vec3(0.6, 0.41, 0.22), twist);
      if (ahead < 0.0) {
        float ember = exp(ahead * 1.8);
        c = vec4(mix(vec3(0.1, 0.07, 0.06), vec3(1.0, 0.5, 0.12), ember), step(off, 0.075) * 0.85);
      } else {
        float here = uBurns * step(ahead, ${FUSE.before.toFixed(2)});
        float run = step(0.52, fract(vAt.x * 1.5 - off * 1.3 + uTime * 2.4));
        float glow = here * step(off, 0.42) * (0.2 + 0.3 * run) * (1.0 - 0.45 * ahead / ${FUSE.before.toFixed(2)});
        c = vec4(1.0, 0.8, 0.3, glow);
        c = mix(c, vec4(rope, 1.0), step(off, 0.065));
        c = mix(c, vec4(0.16, 0.1, 0.07, 0.8), step(0.065, off) * step(off, 0.1));
      }
      c.a *= uThere;`,
    { uSpark: { value: 0 }, uLaid: { value: 0 }, uBurns: { value: 0 }, uThere: { value: 0 } },
    { defines: { BENT: "" } },
  );

/** An avalanche's lane, in metres along it and across: snow that trickles down it, and what the front leaves. */
export const laneMaterial = (clock: Clock) =>
  onGround(
    clock,
    /* glsl */ `
      const float HALF = ${AVALANCHE.half.toFixed(2)};
      float edge = 1.0 - smoothstep(HALF - 0.9, HALF, abs(vAt.y));
      if (uRuns < 0.5) {
        float streak = noise(vec2(vAt.x * 0.5 - uTime * 8.0, vAt.y * 4.0));
        float snow = step(1.0 - 0.55 * uCalls, streak) * (0.25 + 0.4 * uCalls);
        // Which way it will run.
        float point = step(0.74, fract((vAt.x + abs(vAt.y) * 0.8) * 0.3 - uTime * 1.1));
        point *= step(abs(vAt.y), HALF * 0.62) * 0.4;
        c = vec4(0.9, 0.96, 1.0, edge * max(snow, point));
      } else {
        float behind = uFront - vAt.x;
        float churn = noise(vAt * 1.7 - vec2(uTime * 5.0, 0.0));
        float left = step(0.0, behind) * exp(-behind * 0.24);
        c = vec4(mix(vec3(0.72, 0.84, 0.96), vec3(1.0), churn), dithered(edge * left * (0.5 + 0.5 * churn), 8.0));
      }`,
    { uCalls: { value: 0 }, uRuns: { value: 0 }, uFront: { value: 0 } },
  );
