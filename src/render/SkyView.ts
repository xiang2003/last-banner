import * as THREE from "three";
import { STAGES, type StageId } from "../content/stages";
import { castShadows, PLAIN_LIGHT } from "./castShadow";
import { MoteCloud, onScreen, overlay, strewn } from "./motes";
import type { StageLight, WorldLight } from "./OmenView";
import { between, hourOf, lightAt, MORNING_AT, SKIES, weatherAt, type SkyId } from "./skies";
import { COMMON } from "./vfx/shaders";

/** Seconds the morning takes to come once the stage's master has fallen. */
const DAWN = 1.8;
/** How wide the film over the ground is (m): past every screen's edge. */
const FILM = 90;
/** Things in the air at most, and drops hitting the ground at a time. */
const MOTES = 340;
const DROPS = 110;
/** The ground they fall on, round the hero (m). */
const WET = [28, 24] as const;

/** The run whose day it is. */
export interface SkyRun {
  stage: StageId;
  elapsed: number;
  endless: boolean;
  won: boolean;
  /** The hour itself, where it does not go by the run's clock (0: evening, 1: the end of the night). */
  hour?: number;
  /** Whose sky it is under, if not the stage's. */
  place?: SkyId;
}

/**
 * 天色: a run's evening, night and morning. The light turns with the time, shadows follow the sun and the
 * moon, clouds drift over the ground, and each stage has its own weather. Looks only: nothing here knows
 * the rules, and the menus, the rifts and 通天塔 keep their own light (`rest`).
 */
export class SkyView {
  readonly group = new THREE.Group();
  /** The light of this moment, for whoever mixes it with another (天降異象). */
  readonly light: Required<StageLight> & { ambient: [number, number] } = {
    sky: 0,
    ambient: [0, 0],
    sun: 0,
    bright: 1,
  };
  /** Whether the run is out under it, and at what hour of its day. */
  open = false;
  hour = 0;
  private readonly ambientPower: number;
  private readonly sunPower: number;
  /** How far the morning has come (0–1). */
  private dawn = 0;

  private readonly film = overlay({
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uColor: { value: new THREE.Vector3() },
      uDark: { value: 0 },
      uClouds: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      uniform vec3 uColor;
      uniform float uDark, uClouds;
      varying vec2 vP;
      void main() {
        float a = uDark * dithered(smoothstep(3.0, 11.0, length(vP)), 10.0);
        if (uClouds > 0.0) {
          // Shadows of clouds, going by with the wind.
          vec2 at = (vP + uHero) * 0.13 + uTime * vec2(0.14, 0.05);
          float n = noise(at) * 0.7 + noise(at * 2.7 + 5.0) * 0.3;
          a = max(a, uClouds * dithered(smoothstep(0.48, 0.6, n), 4.0));
        }
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  private readonly veil = new THREE.Mesh(
    new THREE.PlaneGeometry(FILM, FILM).rotateX(-Math.PI / 2),
    this.film,
  );
  private readonly air = new MoteCloud(MOTES, 5);
  private readonly drops = new THREE.Points(new THREE.BufferGeometry(), dropMaterial());

  constructor(private readonly world: WorldLight) {
    this.ambientPower = world.ambient.intensity;
    this.sunPower = world.sun.intensity;
    this.veil.frustumCulled = false;
    this.veil.renderOrder = -1;
    this.drops.geometry.setAttribute("position", strewn(DROPS));
    this.drops.frustumCulled = false;
    this.group.add(this.veil, this.air.points, this.drops);
    this.group.visible = false;
  }

  /** The world in its plain daylight again. The colours are whoever's who asks for it. */
  rest(): void {
    this.open = this.group.visible = false;
    const { world } = this;
    world.ambient.intensity = this.ambientPower;
    world.sun.intensity = this.sunPower;
    world.sun.position.set(...PLAIN_LIGHT.stands);
    castShadows(...PLAIN_LIGHT.stands, PLAIN_LIGHT.shade);
  }

  /** `dt` seconds later, with the hero at (`x`, `z`). */
  update(dt: number, run: SkyRun, x: number, z: number): void {
    const { world, light } = this;
    this.dawn = run.won ? Math.min(1, this.dawn + dt / DAWN) : 0;
    const hour = run.hour ?? hourOf(run.elapsed, STAGES[run.stage].bossAt, run.endless);
    const place = run.place ?? run.stage;
    let now = lightAt(place, hour);
    if (this.dawn > 0) {
      const k = this.dawn * this.dawn * (3 - 2 * this.dawn);
      now = between(now, SKIES[place].dawn, k);
    }
    this.hour = hour + (MORNING_AT - hour) * this.dawn;
    light.sky = now.sky;
    light.ambient[0] = now.above;
    light.ambient[1] = now.below;
    light.sun = now.sun;
    light.bright = now.bright;
    world.sky.setHex(now.sky);
    world.ambient.color.setHex(now.above);
    world.ambient.groundColor.setHex(now.below);
    world.sun.color.setHex(now.sun);
    world.ambient.intensity = this.ambientPower * now.bright;
    world.sun.intensity = this.sunPower * now.bright;
    world.sun.position.set(...now.stands);
    castShadows(...now.stands, now.shade);

    this.open = this.group.visible = true;
    this.veil.visible = now.dark > 0 || now.clouds > 0;
    this.veil.position.set(x, 0, z);
    const film = this.film.uniforms;
    film.uTime.value += dt;
    (film.uHero.value as THREE.Vector2).set(x, z);
    onScreen(now.sky, film.uColor.value as THREE.Vector3);
    film.uDark.value = now.dark;
    film.uClouds.value = now.clouds;

    const air = weatherAt(place, hour);
    const share = (air?.share ?? 0) * (1 - this.dawn);
    this.air.draw(air?.weather.motes, share, dt, x, z);
    this.drops.visible = share > 0 && air?.weather.wet === true;
    const wet = this.drops.material.uniforms;
    wet.uTime.value += dt;
    wet.uShare.value = share;
    (wet.uHero.value as THREE.Vector2).set(x, z);
  }
}

/** A ring spreading where a drop hits the ground; bodies hide it. */
function dropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uShare: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uWet: { value: new THREE.Vector2(...WET) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime, uShare;
      uniform vec2 uHero, uWet;
      varying float vAge;
      void main() {
        float beat = uTime * (1.5 + position.y) + position.z * 7.0;
        // Another place every time.
        vec2 at = fract(position.xz + floor(beat) * vec2(0.618, 0.414)) * uWet;
        at = mod(at - uHero, uWet) + uHero - uWet * 0.5;
        vAge = fract(beat) * 2.5 + step(uShare, position.y) * 9.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(at.x, 0.03, at.y, 1.0);
        gl_PointSize = 6.0;
      }`,
    fragmentShader: /* glsl */ `
      varying float vAge;
      void main() {
        if (vAge > 1.0) discard;
        vec2 p = (gl_PointCoord - 0.5) * 6.0;
        p.y *= 1.5;
        if (abs(length(p) - (0.6 + 1.9 * vAge)) > 0.5) discard;
        gl_FragColor = vec4(0.72, 0.82, 0.95, 0.5 * (1.0 - vAge));
      }`,
  });
}
