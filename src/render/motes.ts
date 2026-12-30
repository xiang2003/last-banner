import * as THREE from "three";
import { CONFIG } from "../config";

/** What hangs in the air: sizes in game pixels, speeds in m/s. */
export interface Motes {
  color: number;
  size: number;
  /** Share of all the motes there are. */
  share: number;
  /** Up (negative: falling) and sideways; and towards the camera. */
  rise: number;
  drift: number;
  deep?: number;
  /** Drawn as a stroke of this many pixels along its way instead of a dot. */
  streak?: number;
  /** How far each swings to and fro (m), at its own pace. */
  sway?: number;
  /** Each glows up and goes out again, in its own time. */
  blinks?: boolean;
  /** How much each covers of what is behind it (0–1; by default 0.75). */
  cover?: number;
  /** None within this distance of the hero (m): they come in over the next few metres. */
  clear?: number;
}

const SIN_PITCH = Math.sin((CONFIG.cameraPitchDeg * Math.PI) / 180);
/** The space the motes fill round the hero (m): across, up, deep. */
const BOX = [28, 7, 24] as const;

/** 0xRRGGBB as it appears on screen, for shaders that write what is seen. */
export const onScreen = (hex: number, into = new THREE.Vector3()) =>
  into.set(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

/** A material that lies over the whole picture, whatever stands there. */
export const overlay = (parameters: THREE.ShaderMaterialParameters) =>
  new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, ...parameters });

/** Sunflower seeds: `count` points in the unit cube, evenly spread, in no visible order. */
export function strewn(count: number): THREE.BufferAttribute {
  const seeds = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    seeds[k * 3] = (k * 0.754877) % 1;
    seeds[k * 3 + 1] = (k * 0.569841) % 1;
    seeds[k * 3 + 2] = (k * 0.341553) % 1;
  }
  return new THREE.BufferAttribute(seeds, 3);
}

/** Small things in the air all round the hero: dust, rain, snow, fireflies. One draw call, moved on the GPU. */
export class MoteCloud {
  readonly points = new THREE.Points(new THREE.BufferGeometry(), moteMaterial());
  /** How far the wind and their fall have carried them. */
  private readonly moved = new THREE.Vector3();

  /** Room for `count` of them, drawn at `order`. */
  constructor(count: number, order: number) {
    this.points.geometry.setAttribute("position", strewn(count));
    this.points.frustumCulled = false;
    this.points.renderOrder = order;
    this.points.visible = false;
  }

  /** `share` (0–1) of what `look` has, round (`x`, `z`), `step` seconds after the last time. */
  draw(look: Motes | undefined, share: number, step: number, x: number, z: number): void {
    this.points.visible = look !== undefined && share > 0;
    if (!look || share <= 0) return;
    const u = this.points.material.uniforms;
    this.moved.x += look.drift * step;
    this.moved.y += look.rise * step;
    this.moved.z += (look.deep ?? 0) * step;
    (u.uMoved.value as THREE.Vector3).copy(this.moved);
    (u.uHero.value as THREE.Vector2).set(x, z);
    onScreen(look.color, u.uColor.value as THREE.Vector3);
    const down = (look.deep ?? 0) * SIN_PITCH - look.rise;
    const long = Math.hypot(look.drift, down) || 1;
    (u.uWay.value as THREE.Vector2).set(look.drift / long, down / long);
    u.uStreak.value = look.streak ? 1 : 0;
    u.uSize.value = look.streak ?? look.size;
    u.uShare.value = look.share * share;
    u.uSway.value = look.sway ?? 0;
    u.uBlinks.value = look.blinks ? 1 : 0;
    u.uCover.value = look.cover ?? 0.75;
    u.uClear.value = look.clear ?? -9;
    u.uTime.value += step;
  }
}

function moteMaterial(): THREE.ShaderMaterial {
  return overlay({
    uniforms: {
      uTime: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uMoved: { value: new THREE.Vector3() },
      uBox: { value: new THREE.Vector3(...BOX) },
      uColor: { value: new THREE.Vector3() },
      uWay: { value: new THREE.Vector2(0, 1) },
      uStreak: { value: 0 },
      uSize: { value: 2 },
      uShare: { value: 1 },
      uSway: { value: 0 },
      uBlinks: { value: 0 },
      uCover: { value: 0.75 },
      uClear: { value: -9 },
    },
    vertexShader: /* glsl */ `
      uniform vec2 uHero;
      uniform vec3 uMoved, uBox;
      uniform float uTime, uSize, uShare, uSway, uBlinks, uClear;
      varying float vShow;
      void main() {
        float own = fract(position.x * 7.31 + position.z * 3.17);
        vec3 p = position * uBox + uMoved * (0.65 + 0.7 * own);
        p.xz += uSway * vec2(sin(uTime * (0.7 + own) + own * 40.0), 0.6 * cos(uTime * (0.9 + own) + own * 71.0));
        p.xz -= uHero;
        // They fill a box round the hero: whoever leaves on one side comes in on the other.
        p = mod(p, uBox);
        p.xz += uHero - uBox.xz * 0.5;
        // Fewer near the top and the bottom, so that none pops in or out.
        float edge = min(p.y, uBox.y - p.y);
        vShow = step(fract(position.y * 13.7 + position.x), uShare) * clamp(edge * 1.5, 0.0, 1.0);
        vShow *= mix(1.0, smoothstep(0.1, 0.8, sin(uTime * (1.1 + own) + own * 97.0)), uBlinks);
        vShow *= smoothstep(uClear, uClear + 3.5, length(p.xz - uHero));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec2 uWay;
      uniform float uStreak, uSize, uCover;
      varying float vShow;
      void main() {
        float a = vShow;
        if (uStreak > 0.5) {
          vec2 at = (gl_PointCoord - 0.5) * uSize;
          if (abs(at.x * uWay.y - at.y * uWay.x) > 0.55) discard;
          a *= 0.35 + 0.65 * smoothstep(-0.5, 0.5, dot(at, uWay) / uSize);
        }
        gl_FragColor = vec4(uColor, a * uCover);
      }`,
  });
}
