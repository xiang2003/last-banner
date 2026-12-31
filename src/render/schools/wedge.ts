import * as THREE from "three";
import { VANGUARD } from "../../content/schools";
import type { Vanguard } from "../../game/schools/Vanguard";
import { COMMON } from "../vfx/shaders";
import type { SchoolScene, Spot } from "./scene";

/** The light on the ground reaches from behind him to before the tip, and so far to each side (m). */
const BACK = 2.2;
const AHEAD = VANGUARD.tip + 1.8;
const SIDE = 3.4;

/** 先鋒: arrowheads of light run before him over the ground, faster and golden once the wedge charges. */
export class WedgeScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly light: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** The wedge as one sees it: it does not come and go within one frame. */
  private seen = 0;
  private ran = 0;
  private last = 0;

  constructor(private readonly rule: Vanguard) {
    const shape = new THREE.PlaneGeometry(BACK + AHEAD, SIDE * 2)
      .rotateX(-Math.PI / 2)
      .translate((AHEAD - BACK) / 2, 0, 0);
    this.light = new THREE.Mesh(shape, wedgeMaterial());
    this.light.frustumCulled = false;
    this.light.renderOrder = 0.3;
    this.group.add(this.light);
  }

  update(now: number, { x, z }: Spot): void {
    const { rule, light } = this;
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    this.seen += (rule.pace - this.seen) * Math.min(1, dt * 10);
    this.ran += dt * (rule.charging ? 7.5 : 3.2);
    light.visible = this.seen > 0.05;
    if (!light.visible) return;
    light.position.set(x, 0.036, z);
    // (Turned about y, +x goes to −z.)
    light.rotation.y = -rule.way;
    const { uPace, uGold, uRan } = light.material.uniforms;
    uPace.value = this.seen;
    uGold.value += ((rule.charging ? 1 : 0) - uGold.value) * Math.min(1, dt * 12);
    uRan.value = this.ran;
  }
}

function wedgeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uCrowd: { value: 0 },
      uFloor: { value: 0 },
      uPace: { value: 0 },
      uGold: { value: 0 },
      uRan: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      varying vec2 vP;
      uniform float uPace, uGold, uRan;
      void main() {
        // How far behind the tip of the wedge, along its sides.
        float side = abs(vP.y);
        float along = vP.x + side * 0.95;
        float reach = mix(1.2, ${AHEAD.toFixed(1)}, uPace);
        if (along > reach || along < ${(-BACK).toFixed(1)} || side > ${SIDE.toFixed(1)}) discard;
        float run = fract((along - uRan) / 1.5);
        float arrow = step(0.62, run);
        float tip = step(reach - 0.3, along);
        float fade = smoothstep(${(-BACK).toFixed(1)}, 1.4, along) * (1.0 - smoothstep(1.6, ${SIDE.toFixed(1)}, side));
        float a = max(arrow * fade * (0.16 + 0.28 * uPace), tip * 0.8 * uPace * step(side, 2.6));
        if (a < 0.02) discard;
        vec3 calm = vec3(0.55, 0.76, 1.0);
        vec3 gold = mix(vec3(1.0, 0.72, 0.24), vec3(1.0, 0.95, 0.66), max(tip, step(0.9, run)));
        gl_FragColor = vec4(mix(calm, gold, uGold), a);
      }`,
  });
}
