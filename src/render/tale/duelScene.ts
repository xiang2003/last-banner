import * as THREE from "three";
import { DUELS } from "../../content/tales";
import type { Duels } from "../../game/tale/stories/duels";
import { box, DARK_WOOD, painted, type Parts } from "../camp/solids";
import { HeroDouble } from "../HeroDouble";
import { Gauge, ground, Many, type SceneContext, type TaleScene } from "./kit";

const STEEL = 0xc8d0dc;
const SWORDS = 46;
const GUARD = 0x9a7a3a;

/** A sword standing in the ground, its point below. */
const sword = (): Parts => [
  box(0.13, 1.05, 0.05, 0, 0.5, 0, STEEL),
  box(0.5, 0.09, 0.11, 0, 1.05, 0, GUARD),
  box(0.09, 0.3, 0.09, 0, 1.22, 0, DARK_WOOD),
  painted(new THREE.SphereGeometry(0.08, 6, 4).translate(0, 1.4, 0), GUARD),
];

/** 一閃: a field of swords under the moon, and seven men. */
export class DuelScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly swords = new Many(sword(), SWORDS);
  private readonly seven = new Many(sword(), DUELS.foes.length);
  private readonly open = new Gauge(0xffe08a);
  private readonly floor;
  private readonly double = new HeroDouble({
    teamHue: 0,
    mirrored: true,
    dress: (m) => m.color.multiplyScalar(0.72),
  });
  private seen = false;
  private readonly shade = new THREE.Color();

  constructor(
    private readonly story: Duels,
    { source }: SceneContext,
  ) {
    const { field } = DUELS;
    this.floor = ground(
      70,
      70,
      0.018,
      /* glsl */ `
      void main() {
        float d = length(vAt);
        // Raked sand in rings, and silver grass beyond.
        float rake = step(0.62, fract(d * 1.35 + 0.12 * taleNoise(vAt * 0.7)));
        vec3 sand = mix(vec3(0.2, 0.22, 0.3), vec3(0.25, 0.275, 0.37), rake);
        float wind = taleNoise(vec2(vAt.x * 0.35 - uTime * 0.9, vAt.y * 0.35));
        float blade = step(0.52, taleNoise(vec2(vAt.x * 5.0, vAt.y * 1.6 + wind * 2.2)));
        vec3 grass = mix(vec3(0.08, 0.1, 0.17), vec3(0.34, 0.4, 0.52), blade * (0.35 + 0.65 * wind));
        float edge = step(${(field + 0.5).toFixed(1)}, d + 0.7 * taleNoise(vAt * 1.9));
        gl_FragColor = vec4(mix(sand, grass, edge), 1.0);
      }`,
    );
    this.swords.begin();
    for (let k = 0; k < SWORDS; k++) {
      const a = k * 2.4;
      const r = field + 1.9 + ((k * 13) % 17) * 0.3;
      this.swords.put(
        Math.cos(a) * r,
        -0.12,
        Math.sin(a) * r,
        k * 1.7,
        0.9 + (k % 4) * 0.09,
        0.16 * Math.sin(k * 3),
        0.2 * Math.cos(k * 5),
      );
      this.swords.tint(this.shade.setScalar(0.42 + (k % 5) * 0.06));
    }
    this.swords.end();
    if (source) this.double.wear(source);
    this.group.add(this.floor, this.swords.mesh, this.seven.mesh, this.open.group, this.double.object);
  }

  drop(): void {
    this.double.drop();
  }

  update(t: number, dt: number): void {
    const { story, double } = this;
    this.floor.material.uniforms.uTime.value = t;
    // One more stands at the head of the field for everyone who has been beaten.
    this.seven.begin();
    for (let k = 0; k < DUELS.foes.length; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.17;
      const r = DUELS.field + 1.1;
      const won = k < story.score;
      this.seven.put(Math.cos(a) * r, won ? 0 : -0.95, Math.sin(a) * r, 0, 1.25);
      this.seven.tint(won ? this.shade.setHex(0xffe6a8) : this.shade.setScalar(0.3));
    }
    this.seven.end();
    const opens = story.phase === "open";
    this.open.group.visible = opens;
    if (opens) {
      const u = story.foe / (DUELS.foes.length - 1);
      const long = DUELS.open[0] + (DUELS.open[1] - DUELS.open[0]) * u;
      this.open.at(story.x, story.z, DUELS.reach * (1 + 0.04 * Math.sin(t * 20)));
      this.open.show(1 - story.age / long);
    }
    const there = story.mirrored && story.phase !== "rest";
    if (!there) double.hide();
    else {
      const { x, z } = story;
      const ahead = { x: x - Math.sin(story.yaw), z: z - Math.cos(story.yaw) };
      if (!this.seen) double.appear(x, z, ahead.x, ahead.z);
      double.object.visible = true;
      double.moveTo(x, z, dt, ahead);
      if (story.phase === "falls") double.object.scale.y = Math.max(0.05, 1 - story.age * 1.2);
      else double.object.scale.y = 1;
    }
    this.seen = there;
  }
}
