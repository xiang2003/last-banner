import * as THREE from "three";
import { STRINGS } from "../../content/tales";
import type { Strings } from "../../game/tale/stories/strings";
import { firelight } from "../camp/fires";
import { painted } from "../camp/solids";
import { Gauge, ground, Many, type TaleScene } from "./kit";
import { STONE_COLORS } from "./stoneColors";

/** The five tones, low to high. */
const TONES = STONE_COLORS.map((c) => new THREE.Color(c));
const DULL = new THREE.Color(0x565a66);
const NOTES = 40;

/** 五弦: a ring of five standing stones by the water, and the strings between them. */
export class StringsScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly stones = new Many(
    [
      painted(new THREE.CylinderGeometry(0.3, 0.52, 1.7, 5).translate(0, 0.85, 0), 0xffffff),
      painted(new THREE.ConeGeometry(0.3, 0.42, 5).translate(0, 1.9, 0), 0xffffff),
    ],
    STRINGS.stones,
  );
  private readonly pads: Gauge[] = [];
  private readonly lights: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly strings: Many;
  private readonly notes = new Many(
    new THREE.SphereGeometry(0.12, 6, 4),
    NOTES,
    new THREE.MeshBasicMaterial(),
  );
  private readonly floor;
  private readonly color = new THREE.Color();

  constructor(private readonly story: Strings) {
    this.floor = ground(
      80,
      80,
      0.017,
      /* glsl */ `
      void main() {
        float d = length(vAt);
        float n = taleNoise(vAt * 0.9);
        vec3 moss = mix(vec3(0.06, 0.1, 0.085), vec3(0.085, 0.14, 0.105), step(0.5, n));
        // Flat water round it, with the moon on it.
        float wave = taleNoise(vec2(vAt.x * 0.9 + uTime * 0.35, vAt.y * 3.2));
        vec3 water = mix(vec3(0.03, 0.06, 0.09), vec3(0.05, 0.1, 0.135), step(0.48, wave));
        water = mix(water, vec3(0.3, 0.44, 0.5), step(0.86, wave));
        float shore = d + 1.3 * taleNoise(vAt * 0.6);
        vec3 c = mix(moss, water, step(${(STRINGS.apart + 5.4).toFixed(1)}, shore));
        c = mix(c, vec3(0.17, 0.2, 0.16), step(${(STRINGS.apart + 5.1).toFixed(1)}, shore) * step(shore, ${(STRINGS.apart + 5.4).toFixed(1)}));
        // A worn ring where she walks.
        c = mix(c, vec3(0.125, 0.135, 0.115), step(abs(d - ${STRINGS.apart.toFixed(1)}) + 0.3 * n, 0.55));
        gl_FragColor = vec4(c, 1.0);
      }`,
    );
    this.strings = new Many(
      new THREE.CylinderGeometry(0.022, 0.022, 1, 4).rotateX(Math.PI / 2),
      STRINGS.stones,
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    story.stones.forEach(({ x, z }, k) => {
      const pad = new Gauge(TONES[k].getHex(), x, z, STRINGS.near);
      const light = firelight(x, z, 2.6, TONES[k].getHex(), 0.9) as (typeof this.lights)[number];
      this.pads.push(pad);
      this.lights.push(light);
      this.group.add(pad.group, light);
    });
    this.group.add(this.floor, this.stones.mesh, this.strings.mesh, this.notes.mesh);
  }

  update(t: number): void {
    const { story, color, stones, strings, notes } = this;
    this.floor.material.uniforms.uTime.value = t;
    const since = t - story.soundAt;
    const ring = Math.max(0, 1 - since / 0.55);
    stones.begin();
    strings.begin();
    story.stones.forEach(({ x, z }, k) => {
      const on = story.sounds === k ? ring : 0;
      // (The stone stands behind its pad, where one does not run into it.)
      const out = 1 + 1.15 / STRINGS.apart;
      stones.put(x * out, 0, z * out, k * 1.3, 1, 0, 0, 1 + 0.1 * on);
      stones.tint(color.copy(DULL).lerp(TONES[k], 0.35 + 0.65 * on));
      this.lights[k].material.opacity = 0.16 + 0.84 * on;
      this.lights[k].scale.setScalar(1.7 + 1.5 * on);
      this.pads[k].show(story.phase === "plays" || on > 0 ? 1 : 0);
      // A string from every stone to the next but one: the star she plays on.
      const to = story.stones[(k + 2) % STRINGS.stones];
      const long = Math.hypot(to.x - x, to.z - z);
      const sway = on > 0 ? 0.05 * on * Math.sin(t * 90) : 0;
      strings.put((x + to.x) / 2 + sway, 0.06, (z + to.z) / 2 + sway, Math.atan2(to.x - x, to.z - z), 1);
      this.stretch(k, long);
      strings.tint(color.copy(TONES[k]).multiplyScalar(0.28 + 0.72 * on));
    });
    stones.end();
    strings.end();
    // The tones go up like bubbles of light.
    notes.begin();
    if (story.sounds >= 0 && since < 1.3) {
      const { x, z } = story.stones[story.sounds];
      for (let k = 0; k < 9; k++) {
        const u = since / 1.3;
        const a = k * 2.4;
        notes.put(
          x + Math.cos(a) * (0.35 + 0.5 * u),
          0.3 + u * (1.6 + (k % 3) * 0.7),
          z + Math.sin(a) * (0.35 + 0.5 * u),
          0,
          Math.max(0.01, 1 - u),
        );
        notes.tint(TONES[story.sounds]);
      }
    }
    notes.end();
  }

  /** The string placed last is so long. */
  private stretch(k: number, long: number): void {
    const { mesh } = this.strings;
    mesh.getMatrixAt(k, M);
    M.scale(S.set(1, 1, long));
    mesh.setMatrixAt(k, M);
  }
}

const M = new THREE.Matrix4();
const S = new THREE.Vector3();
