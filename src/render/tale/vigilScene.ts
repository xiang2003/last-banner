import * as THREE from "three";
import { VIGIL } from "../../content/tales";
import type { Vigil } from "../../game/tale/stories/vigil";
import { Flames, firelight, flicker } from "../camp/fires";
import { box, DARK_WOOD, painted, rod, type Parts } from "../camp/solids";
import { Gauge, ground, solid, type SceneContext, type TaleScene } from "./kit";

const STONE = 0x77707c;
const IRON = 0x3a3842;
const WARM = new THREE.Color(0xffb050);
const PALE = new THREE.Color(0x8fa6c8);

/** A stone post with a bowl of oil on it; the one in the middle stands on steps. */
const lamp = (x: number, z: number, great: boolean): Parts => [
  box(great ? 1.7 : 1.1, 0.18, great ? 1.7 : 1.1, x, 0.09, z, STONE),
  ...(great ? [box(1.2, 0.18, 1.2, x, 0.27, z, STONE)] : []),
  rod(0.17, great ? 1.15 : 0.95, x, great ? 0.34 : 0.16, z, STONE),
  painted(new THREE.CylinderGeometry(0.42, 0.22, 0.26, 8).translate(x, great ? 1.56 : 1.18, z), IRON),
];

/** What is left of the nunnery round them: broken walls and a fallen roof beam. */
function ruins(): Parts {
  const parts: Parts = [];
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2;
    if (k % 13 > 9) continue;
    const r = 14.6 + ((k * 7) % 5) * 0.16;
    const tall = 0.7 + ((k * 5) % 7) * 0.24;
    parts.push(
      painted(
        new THREE.BoxGeometry(2.7, tall, 0.7)
          .rotateY(Math.PI / 2 - a)
          .translate(Math.cos(a) * r, tall / 2, Math.sin(a) * r),
        k % 3 ? 0x5a5462 : 0x67606e,
      ),
    );
  }
  parts.push(box(4.4, 0.3, 0.34, -10.8, 0.2, 1.5, DARK_WOOD));
  return parts;
}

/** 守夜: five lamps and the dark between them. */
export class VigilScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly gauges: Gauge[] = [];
  private readonly pools: THREE.Mesh[] = [];
  private readonly fires: { x: number; z: number; y: number; size: number }[] = [];
  private readonly flames: Flames;
  private readonly dark;
  private readonly lights = Array.from({ length: VIGIL.lamps + 1 }, () => new THREE.Vector3());
  private readonly color = new THREE.Color();

  constructor(
    private readonly story: Vigil,
    private readonly c: SceneContext,
  ) {
    const parts = ruins();
    story.lamps.forEach(({ x, z }, k) => {
      parts.push(...lamp(x, z, k === 0));
      const gauge = new Gauge(0xffb050, x, z, k === 0 ? 1.5 : 1.25);
      const pool = firelight(x, z, 1, 0xffa040, 0.42);
      this.gauges.push(gauge);
      this.pools.push(pool);
      this.fires.push({ x, z, y: k === 0 ? 1.68 : 1.3, size: 1 });
      this.group.add(gauge.group, pool);
    });
    this.flames = new Flames(this.fires);
    this.dark = ground(
      90,
      90,
      0.07,
      /* glsl */ `
      uniform vec3 uLights[${VIGIL.lamps + 1}];
      void main() {
        float lit = 0.0;
        for (int k = 0; k < ${VIGIL.lamps + 1}; k++) {
          float d = distance(vAt, uLights[k].xy);
          float r = max(0.001, uLights[k].z);
          lit = max(lit, 1.0 - smoothstep(r * 0.55, r, d + 0.5 * taleNoise(vAt * 1.4 + uTime * 0.25)));
        }
        float dither = fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25)) + 0.125);
        float a = 0.86 * (1.0 - lit);
        a = floor(a * 6.0 + dither) / 6.0;
        gl_FragColor = vec4(0.012, 0.014, 0.05, a);
      }`,
      { uLights: { value: this.lights } },
      true,
    );
    // Over everybody: who stands in it is hardly to be seen.
    this.dark.material.depthTest = false;
    this.dark.renderOrder = 6;
    this.group.add(solid(parts), this.flames.mesh, this.dark);
  }

  update(t: number): void {
    const { story, lights, color } = this;
    const { x: hx, z: hz } = this.c.hero.position;
    story.lamps.forEach(({ x, z, oil }, k) => {
      const low = oil > 0 && oil < 0.25 && Math.sin(t * 12) > 0;
      color.copy(PALE).lerp(WARM, low ? 0.1 : Math.min(1, oil * 2.2));
      this.gauges[k].show(oil, color);
      const reach = oil > 0 ? VIGIL.light * (0.42 + 0.58 * oil) * (0.96 + 0.04 * flicker(t + k)) : 0;
      this.pools[k].visible = oil > 0;
      this.pools[k].scale.setScalar(Math.max(0.01, reach * 0.85));
      this.fires[k].size = oil > 0 ? 0.35 + 0.65 * oil : 0.001;
      lights[k].set(x, z, reach);
    });
    // (The hero has a little light of his own.)
    lights[VIGIL.lamps].set(hx, hz, 2.7);
    this.flames.update(t);
    this.dark.position.set(hx, 0.07, hz);
    this.dark.material.uniforms.uTime.value = t;
  }
}
