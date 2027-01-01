import * as THREE from "three";
import { BRIDGE } from "../../content/tales";
import type { Bridge } from "../../game/tale/stories/bridge";
import { ball, box, cone, DARK_WOOD, painted, rod, WOOD, type Parts } from "../camp/solids";
import { Gauge, ground, Many, solid, type TaleScene } from "./kit";

const { bank, half, road, carts } = BRIDGE;
const PLANKS = 15;
const CANVAS = 0xd8c8a0;
const STONE = 0x6f6a72;
const ROPE = 0xc8a868;

const wheel = (x: number, z: number) => [
  painted(
    new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10).rotateX(Math.PI / 2).translate(x, 0.34, z),
    DARK_WOOD,
  ),
  painted(new THREE.CylinderGeometry(0.1, 0.1, 0.13, 6).rotateX(Math.PI / 2).translate(x, 0.34, z), 0xb08a40),
];

/** A cart under canvas, with somebody's whole house on it. */
const cart = (): Parts => [
  box(1.9, 0.16, 0.95, 0, 0.55, 0, WOOD),
  box(1.9, 0.3, 0.07, 0, 0.76, 0.46, DARK_WOOD),
  box(1.9, 0.3, 0.07, 0, 0.76, -0.46, DARK_WOOD),
  // (And whoever pulls it.)
  box(0.3, 0.52, 0.42, 1.42, 0.62, 0, 0x7a6a4a),
  box(0.26, 0.38, 0.14, 1.34, 0.2, 0.11, 0x4a3a2c),
  box(0.26, 0.38, 0.14, 1.52, 0.2, -0.11, 0x4a3a2c),
  ball(0.17, 1.48, 1.04, 0, 0xd8a888),
  cone(0.34, 0.2, 1.48, 1.2, 0, 0xd8b860, 8),
  painted(
    new THREE.CylinderGeometry(0.56, 0.56, 1.5, 8, 1, false, 0, Math.PI)
      .rotateZ(Math.PI / 2)
      .rotateX(-Math.PI / 2)
      .translate(-0.12, 0.86, 0),
    CANVAS,
  ),
  box(0.09, 0.08, 0.06, 1.2, 0.56, 0.24, WOOD),
  box(0.9, 0.07, 0.07, 1.3, 0.55, 0, WOOD),
  ball(0.16, 0.72, 0.98, 0.2, 0xa04a3a),
  ball(0.13, 0.78, 0.95, -0.2, 0x4a6a9a),
  ...wheel(-0.62, 0.52),
  ...wheel(-0.62, -0.52),
  ...wheel(0.62, 0.52),
  ...wheel(0.62, -0.52),
];

/** 斷橋: the river, what spans it, and the carts on the road behind. */
export class BridgeScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly river;
  private readonly planks = new Many(
    [box(half * 2, 0.16, (bank * 2) / PLANKS - 0.05, 0, 0, 0, WOOD)],
    PLANKS,
  );
  private readonly rails = new THREE.Group();
  private readonly carts = new Many(cart(), carts);
  private readonly cuts = [new Gauge(0xffe08a), new Gauge(0xffe08a)];
  private readonly ropes = new Many([box(0.07, 0.07, 1, 0, 0, 0, ROPE)], 4);
  private readonly shade = new THREE.Color();

  constructor(private readonly story: Bridge) {
    this.river = ground(
      90,
      bank * 2 + 0.5,
      0.02,
      /* glsl */ `
      void main() {
        float shore = abs(vAt.y) - ${bank.toFixed(2)} + 0.28 * taleNoise(vAt * vec2(0.9, 2.0));
        float flow = taleNoise(vec2(vAt.x * 0.55 - uTime * 1.5, vAt.y * 2.4));
        float crest = step(0.78, taleNoise(vec2(vAt.x * 1.1 - uTime * 2.3, vAt.y * 4.5)));
        vec3 c = mix(vec3(0.035, 0.07, 0.13), vec3(0.07, 0.14, 0.22), step(0.5, flow));
        c = mix(c, vec3(0.34, 0.5, 0.58), crest * 0.7);
        c = mix(c, vec3(0.5, 0.62, 0.66), step(-0.22, shore) * step(shore, -0.08));
        c = mix(c, vec3(0.1, 0.085, 0.08), step(-0.08, shore));
        if (shore > 0.16) discard;
        gl_FragColor = vec4(c, 1.0);
      }`,
    );
    const track = ground(
      70,
      3.4,
      0.016,
      /* glsl */ `
      void main() {
        float edge = abs(vAt.y - ${road.toFixed(1)}) + 0.5 * taleNoise(vAt * 1.3);
        float rut = step(abs(abs(vAt.y - ${road.toFixed(1)}) - 0.52), 0.13);
        gl_FragColor = vec4(vec3(0.2, 0.15, 0.11) * (1.0 - 0.35 * rut), 0.75 * step(edge, 1.55));
      }`,
      {},
      true,
    );
    track.position.z = road;
    const posts: Parts = [-1, 1].flatMap((side) =>
      [-1, 1].flatMap((x) => [
        rod(0.17, 1.7, x * (half + 0.18), 0, side * (bank + 0.35), DARK_WOOD),
        ball(0.2, x * (half + 0.18), 1.75, side * (bank + 0.35), STONE),
      ]),
    );
    const beams: Parts = [-1, 1].flatMap((x) => [
      box(0.12, 0.12, bank * 2 + 0.6, x * (half + 0.05), 0.95, 0, DARK_WOOD),
      ...[-0.6, 0, 0.6].map((k) => rod(0.07, 0.95, x * (half + 0.05), 0.02, k * bank, DARK_WOOD)),
    ]);
    this.rails.add(solid(beams));
    const stakes: Parts = [0, 1].flatMap((k) => {
      const { x, z } = story.post(k);
      return [rod(0.15, 1, x, 0, z, WOOD), rod(0.2, 0.14, x, 0.62, z, ROPE)];
    });
    this.group.add(this.river, track, this.planks.mesh, this.rails, this.carts.mesh, this.ropes.mesh);
    this.group.add(solid(posts), solid(stakes), ...this.cuts.map((c) => c.group));
  }

  update(t: number): void {
    const { story } = this;
    this.river.material.uniforms.uTime.value = t;
    const down = story.fellAt < 0 ? 0 : t - story.fellAt;
    this.planks.begin();
    for (let k = 0; k < PLANKS; k++) {
      // From the near bank on they go, one after the other.
      const z = -bank + ((k + 0.5) * bank * 2) / PLANKS;
      const f = Math.max(0, down - (PLANKS - k) * 0.045);
      const y = 0.16 - 5 * f * f;
      if (y > -1.4) this.planks.put(0, y, z, 0.25 * f * ((k % 3) - 1), 1, f * 1.6, f * ((k % 2) - 0.5));
    }
    this.planks.end();
    this.rails.position.y = -4 * down * down;
    this.rails.rotation.x = 0.4 * down;
    this.rails.visible = down < 0.7;

    this.carts.begin();
    story.carts.forEach((one, k) => {
      if (one.state === "away") return;
      const lost = one.state === "lost";
      const jolt = lost ? 0 : 0.03 * Math.abs(Math.sin(one.x * 3.1 + k));
      this.carts.put(one.x, jolt, one.z, 0, 1, lost ? 0.55 : 0, lost ? 0.16 : 0.02 * Math.sin(one.x * 2.2));
      this.carts.tint(this.shade.setScalar(lost ? 0.35 : 0.55 + 0.45 * one.whole));
    });
    this.carts.end();

    this.ropes.begin();
    for (const k of [0, 1]) {
      const { x, z } = story.post(k);
      const cut = story.ropes[k];
      if (cut < 1) this.ropes.put(x * 0.93, 0.95, (z + bank) / 2 + 0.1, 0, 1, 0.5, 0);
      this.cuts[k].group.visible = story.clear && cut < 1;
      this.cuts[k].at(x, z, BRIDGE.near * (1 + 0.05 * Math.sin(t * 5)));
      this.cuts[k].show(cut);
    }
    this.ropes.end();
  }
}
