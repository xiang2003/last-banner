import * as THREE from "three";
import { type Fuse, FUSE_GATE } from "../../game/tale/stories/fuse";
import { box } from "../camp/solids";
import { firelight, flicker } from "../camp/fires";
import { kegGeometry } from "../kegMesh";
import { Gate } from "./gate";
import { Gauge, ground, Many, type SceneContext, type TaleScene } from "./kit";

const ROPE = new THREE.Color(0xe6cf98);
const BURNT = new THREE.Color(0x1c1814);
const SPARKS = 22;
const HOT = new THREE.Color(0xffb040);
const DYING = new THREE.Color(0xff3a20);

/** 引信: a line over the whole of a battlefield, and a spark on it. */
export class FuseScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly rope: Many;
  private readonly kegs: Many;
  private readonly sparks = new Many(
    new THREE.OctahedronGeometry(0.1),
    SPARKS,
    new THREE.MeshBasicMaterial({ color: 0xffe08a }),
  );
  private readonly glow = firelight(0, 0, 2.2, 0xffa040, 0.75);
  private readonly life = new Gauge(0xffb040);
  private readonly gate: Gate;
  private readonly field;
  private readonly color = new THREE.Color();
  private burnt = -1;

  constructor(
    private readonly story: Fuse,
    private readonly c: SceneContext,
  ) {
    const { path, kegs } = story;
    this.rope = new Many([box(0.13, 0.1, 0.56, 0, 0, 0, 0xffffff)], path.length);
    this.kegs = new Many(
      kegGeometry(),
      kegs.length * 3,
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    );
    this.lay();
    const end = path[path.length - 1];
    this.gate = new Gate(end.z - FUSE_GATE, 0x6a6570, 0x5a4028);
    this.gate.group.position.x = end.x;
    // Ninety days of a siege: trampled earth, ash, and old scars.
    this.field = ground(
      90,
      70,
      0.016,
      /* glsl */ `
      void main() {
        float n = taleNoise(vAt * 0.5) * 0.6 + taleNoise(vAt * 1.7) * 0.4;
        vec2 cell = floor(vAt / 7.0);
        vec2 scar = (cell + 0.25 + 0.5 * vec2(taleHash(cell), taleHash(cell + 9.1))) * 7.0;
        float d = distance(vAt, scar) + 0.5 * taleNoise(vAt * 2.3);
        float r = 0.9 + 1.1 * taleHash(cell + 3.3);
        vec3 c = mix(vec3(0.115, 0.095, 0.085), vec3(0.17, 0.14, 0.115), step(0.5, n));
        c = mix(c, vec3(0.055, 0.048, 0.05), step(d, r) * step(0.45, taleHash(cell + 1.7)));
        c = mix(c, vec3(0.22, 0.185, 0.15), step(r, d) * step(d, r + 0.22) * step(0.45, taleHash(cell + 1.7)));
        gl_FragColor = vec4(c, 1.0);
      }`,
    );
    this.group.add(
      this.field,
      this.rope.mesh,
      this.kegs.mesh,
      this.sparks.mesh,
      this.glow,
      this.life.group,
      this.gate.group,
    );
  }

  /** The rope as far as it is left, and black behind the spark. */
  private lay(): void {
    const { path, burnt } = this.story;
    const { rope } = this;
    const gone = Math.floor(burnt * 2);
    if (gone === this.burnt) return;
    this.burnt = gone;
    rope.begin();
    for (let k = 0; k + 1 < path.length; k++) {
      const a = path[k];
      const b = path[k + 1];
      rope.put((a.x + b.x) / 2, k < gone ? 0.03 : 0.08, (a.z + b.z) / 2, Math.atan2(b.x - a.x, b.z - a.z));
      rope.tint(k < gone ? BURNT : ROPE);
    }
    rope.end();
  }

  update(t: number): void {
    const { story, kegs, sparks, color } = this;
    const { x: hx, z: hz } = this.c.hero.position;
    this.field.position.set(hx, 0.016, hz);
    this.lay();
    kegs.begin();
    for (const { x, z, at, blown } of story.kegs) {
      if (blown) continue;
      // Three of them beside the fuse; they tremble when it is near.
      const near = Math.max(0, 1 - (at - story.burnt) / 5);
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + at;
        const jolt = near * 0.05 * Math.sin(t * 50 + k * 2);
        kegs.put(x + Math.cos(a) * 0.72 + jolt, 0.5, z + Math.sin(a) * 0.62, a, 0.82);
      }
    }
    kegs.end();

    const { x, z } = story.spark;
    const lit = !story.out && story.blownAt < 0;
    const size = 0.5 + 0.5 * story.life;
    sparks.begin();
    if (lit)
      for (let k = 0; k < SPARKS; k++) {
        const u = (t * (2 + (k % 4) * 0.5) + k * 0.37) % 1;
        const a = k * 2.4 + Math.floor(t * 2 + k * 0.37) * 1.3;
        const r = u * (0.35 + (k % 3) * 0.28) * size;
        sparks.put(
          x + Math.cos(a) * r,
          0.18 + 1.1 * u * (1 - 0.55 * u) * size,
          z + Math.sin(a) * r,
          t * 9 + k,
          (1.25 - u) * size,
        );
      }
    sparks.end();
    this.glow.visible = lit;
    this.glow.position.set(x, 0.05, z);
    this.glow.scale.setScalar((1.5 + 1.2 * story.life) * (0.94 + 0.06 * flicker(t * 2)));
    this.life.group.visible = story.blownAt < 0;
    // (While it is out: how near one has to stand to light it again.)
    this.life.at(x, z, story.out ? 1.6 * (1 + 0.05 * Math.sin(t * 9)) : 0.95);
    this.life.show(story.out ? 1 : story.life, color.copy(DYING).lerp(HOT, story.out ? 1 : story.life));
    this.gate.update(t, 1, -Infinity, story.blownAt < 0 ? -1 : t - story.blownAt);
  }
}
