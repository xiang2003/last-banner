import * as THREE from "three";
import { ROAD } from "../../content/tales";
import type { Road } from "../../game/tale/stories/road";
import { Flames, firelight } from "../camp/fires";
import { ball, box, cone, DARK_WOOD, painted, rod, type Parts } from "../camp/solids";
import { Gate } from "./gate";
import { ground, Many, solid, type SceneContext, type TaleScene } from "./kit";

const PUFFS = 90;
const WIDE = 46;

/** A tent half under snow, and a log to sit on, by every fire. */
const camp = (x: number, z: number, side: number): Parts => [
  cone(1.1, 1.5, x + side * 2, 0.75, z - 0.9, 0xcfd6de, 6),
  cone(0.75, 0.5, x + side * 2, 1.5, z - 0.9, 0xf2f7ff, 6),
  painted(
    new THREE.CylinderGeometry(0.17, 0.17, 1.5, 6).rotateZ(Math.PI / 2).translate(x, 0.17, z + 1.15),
    DARK_WOOD,
  ),
  box(0.5, 0.14, 0.14, x, 0.07, z, DARK_WOOD),
  box(0.14, 0.14, 0.5, x, 0.1, z, DARK_WOOD),
];

/** 向前: the way through the snow, the fires beside it, the gate at its end, and what comes behind. */
export class RoadScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly gate = new Gate(-ROAD.length - 2.5, 0x6d7686, 0x5d4028);
  private readonly fires: { x: number; y: number; z: number; size: number }[];
  private readonly flames: Flames;
  private readonly sitting = new Many(
    [
      box(0.44, 0.5, 0.36, 0, 0.42, 0, 0x8a3a34),
      ball(0.2, 0, 0.84, 0, 0xd8b090),
      cone(0.23, 0.26, 0, 1.02, 0, 0x8c95a2, 6),
      box(0.42, 0.16, 0.5, 0, 0.16, 0.2, 0x4a4036),
    ],
    ROAD.fires * ROAD.each,
  );
  private readonly snow;
  private readonly puffs = new Many(
    new THREE.IcosahedronGeometry(1, 0),
    PUFFS,
    new THREE.MeshLambertMaterial({ color: 0xe6f0fc, emissive: 0x3a4a62 }),
  );
  private readonly flag: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly pole = solid([rod(0.05, 3.5, 0, 0, 0, DARK_WOOD), ball(0.11, 0, 3.55, 0, 0xffce50)]);
  private readonly rest: Float32Array;

  constructor(
    private readonly story: Road,
    private readonly c: SceneContext,
  ) {
    this.fires = story.camps.map(({ x, z }) => ({ x, y: 0.12, z, size: 0.85 }));
    this.flames = new Flames(this.fires);
    const parts = story.camps.flatMap(({ x, z }) => camp(x, z, Math.sign(x)));
    // Poles show the way where there is none to be seen.
    for (let k = 1; k * 9 < ROAD.length; k++)
      for (const side of [-1, 1])
        parts.push(
          rod(0.07, 1.5, side * 3.4, 0, -k * 9 + side, DARK_WOOD),
          box(0.34, 0.2, 0.03, side * 3.4 + 0.18, 1.34, -k * 9 + side, 0xa8403a),
        );
    this.group.add(solid(parts), this.flames.mesh, this.sitting.mesh, this.gate.group);
    for (const { x, z } of story.camps) this.group.add(firelight(x, z, 3.4, 0xff9a40, 0.4));
    this.snow = ground(
      WIDE * 2,
      44,
      0.05,
      /* glsl */ `
      uniform float uEdge;
      void main() {
        float from = vAt.y - uEdge - 1.1 * taleNoise(vec2(vAt.x * 0.5, uTime * 1.6));
        if (from < 0.0) discard;
        float roll = taleNoise(vec2(vAt.x * 0.6, (vAt.y - uEdge) * 0.7 - uTime * 2.6));
        vec3 c = mix(vec3(0.5, 0.6, 0.76), vec3(0.86, 0.92, 1.0), step(0.45, roll));
        gl_FragColor = vec4(mix(vec3(1.0), c, step(0.5, from)), 1.0);
      }`,
      { uEdge: { value: 0 } },
    );
    this.flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 1.7, 7, 1).translate(0.68, 2.6, 0),
      new THREE.MeshBasicMaterial({
        map: c.cloth,
        color: c.cloth ? 0xffffff : 0xb23a34,
        side: THREE.DoubleSide,
        transparent: true,
        alphaTest: 0.5,
      }),
    );
    this.rest = (this.flag.geometry.attributes.position.array as Float32Array).slice();
    this.flag.frustumCulled = false;
    this.group.add(this.snow, this.puffs.mesh, this.flag, this.pole);
  }

  update(t: number): void {
    const { story, c, sitting, puffs } = this;
    const { x: hx, z: hz } = c.hero.position;
    sitting.begin();
    story.camps.forEach(({ x, z, upAt, men }, k) => {
      if (upAt >= 0) {
        this.fires[k].size = Math.max(0.3, 0.85 - (t - upAt) * 0.2);
        return;
      }
      men.forEach((_, n) => {
        const a = Math.PI * (0.18 + 0.32 * n) + k;
        sitting.put(
          x + Math.cos(a) * 1.25,
          0.02 * Math.sin(t * 3 + n),
          z + Math.sin(a) * 1.05,
          Math.atan2(-Math.cos(a), -Math.sin(a)),
        );
      });
    });
    sitting.end();
    this.flames.update(t);

    const { storm } = story;
    this.snow.material.uniforms.uTime.value = t;
    this.snow.material.uniforms.uEdge.value = storm;
    this.snow.position.set(hx, 0.05, storm + 21);
    puffs.begin();
    for (let k = 0; k < PUFFS; k++) {
      // The front of it boils: every ball comes up, rolls over and goes under again.
      const u = (t * (0.5 + (k % 5) * 0.06) + k * 0.37) % 1;
      const x = hx + (((k * 0.618) % 1) * 2 - 1) * 21;
      const size = (0.5 + ((k * 13) % 7) * 0.13) * Math.sin(u * Math.PI);
      puffs.put(
        x,
        0.2 + 1.5 * Math.sin(u * Math.PI),
        storm + 1.9 - 2.5 * u + (k % 3) * 0.7,
        k,
        Math.max(0.01, size),
        t * 2 + k,
      );
    }
    puffs.end();

    // The flag over the hero's shoulder, in the wind that comes from behind.
    this.pole.position.set(hx - 0.35, 0, hz + 0.15);
    this.pole.rotation.z = 0.08 + 0.03 * Math.sin(t * 2.2);
    this.flag.position.copy(this.pole.position);
    this.flag.rotation.z = this.pole.rotation.z;
    const { position } = this.flag.geometry.attributes;
    for (let v = 0; v < position.count; v++) {
      const x = this.rest[v * 3];
      const out = Math.max(0, x - 0.05);
      position.setZ(v, out * 0.28 * Math.sin(t * 7 - x * 4.2));
      position.setY(v, this.rest[v * 3 + 1] + out * 0.1 * Math.sin(t * 5 - x * 3));
    }
    position.needsUpdate = true;
    this.gate.update(
      t,
      1,
      -Infinity,
      -1,
      Math.min(1, Math.max(0, (hz + ROAD.length < 16 ? 16 - hz - ROAD.length : 0) / 10)),
    );
  }
}
