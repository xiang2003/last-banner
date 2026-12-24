import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DEATH_SIGN, LIFE_SIGN, TURNED_SIGN } from "../content/riftIcons";
import { GATES } from "../content/rifts";
import { Gates } from "../game/rift/Gates";
import type { World } from "../game/rift/world";
import { groundRing } from "./groundLight";
import { markerSprite } from "./markers";

const STONE = 0xc4cec8;
const FOOT = 0x84908c;
const TILES = 0x2f8f7c;
const GILT = 0xe0b850;
/** Width, height, depth; where its middle is; its colour. */
type Block = readonly [number, number, number, number, number, number, number];
/** Two posts, a beam, and a roof with its corners turned up. */
const GATE: readonly Block[] = [
  [0.46, 0.26, 0.54, -0.76, 0.13, 0, FOOT],
  [0.46, 0.26, 0.54, 0.76, 0.13, 0, FOOT],
  [0.3, 2, 0.34, -0.76, 1, 0, STONE],
  [0.3, 2, 0.34, 0.76, 1, 0, STONE],
  [1.9, 0.18, 0.26, 0, 1.6, 0, STONE],
  [2.05, 0.14, 0.4, 0, 1.96, 0, GILT],
  [2.2, 0.2, 0.52, 0, 2.12, 0, TILES],
  [0.28, 0.2, 0.52, -1.12, 2.24, 0, TILES],
  [0.28, 0.2, 0.52, 1.12, 2.24, 0, TILES],
  [1.7, 0.16, 0.24, 0, 2.28, 0, TILES],
];
/** So deep they lie (m) before they come up, in so many seconds. */
const DEEP = 3.2;
const RISES = 0.26;
const SIGN_AT = 2.85;

function block([w, h, d, x, y, z, hex]: Block): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const { r, g, b } = new THREE.Color(hex);
  const colors = Array.from({ length: box.attributes.position.count }, () => [r, g, b]).flat();
  return box.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
}

const clamp = (u: number) => Math.min(1, Math.max(0, u));

/** 八陣圖: the eight gates, the signs over them, and the circle the hero is held in. Reads `Gates` only. */
export class GatesView {
  readonly group = new THREE.Group();
  private readonly mesh = new THREE.InstancedMesh(
    mergeGeometries(GATE.map(block)),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    GATES.count,
  );
  private readonly signs: THREE.Sprite[] = [];
  private readonly life = markerSprite(LIFE_SIGN, 1).material;
  private readonly death = markerSprite(DEATH_SIGN, 1).material;
  private readonly turned = markerSprite(TURNED_SIGN, 1).material;
  private readonly circle = groundRing(0.9, 0.7);
  private readonly at = new THREE.Matrix4();
  private readonly width: number;

  constructor() {
    this.mesh.frustumCulled = false;
    this.circle.material.color.setHex(0x58e0b0);
    this.circle.scale.setScalar(1.15);
    this.group.add(this.mesh, this.circle);
    for (let k = 0; k < GATES.count; k++) {
      const sign = markerSprite(TURNED_SIGN, 1.35);
      sign.material = this.turned;
      this.signs.push(sign);
      this.group.add(sign);
    }
    this.width = this.signs[0].scale.x;
    this.group.visible = false;
  }

  update(world: World | null, now: number): void {
    const gates = world instanceof Gates ? world : null;
    this.group.visible = gates !== null;
    if (!gates) return;
    const { phase } = gates;
    const t = now - gates.since;
    // Up out of the ground, and back into it once the formation is broken.
    let up = 1;
    if (phase === "show") up = clamp(t / RISES);
    else if (phase === "broken") up = 1 - clamp((t - GATES.breaks + RISES) / RISES);
    // How far the signs have been turned: 0 face up, 1 face down.
    let turn = 1;
    if (phase === "show") turn = clamp((t - GATES.shows) / GATES.turns);
    else if (phase === "told" || phase === "broken") turn = 1 - clamp(t / GATES.turns);
    gates.gates.forEach((gate, k) => {
      const y = -DEEP * (1 - up) ** 2;
      // Its opening faces the middle.
      this.at.makeRotationY(Math.PI / 2 - Math.atan2(gate.z - gates.z, gate.x - gates.x));
      this.at.setPosition(gate.x, y, gate.z);
      this.mesh.setMatrixAt(k, this.at);
      const sign = this.signs[k];
      const face = k === gates.right ? this.life : this.death;
      sign.material = turn < 0.5 ? face : this.turned;
      sign.scale.x = this.width * Math.max(0.05, Math.abs(Math.cos(Math.PI * turn)));
      sign.position.set(gate.x, y + SIGN_AT + 0.06 * Math.sin(now * 3 + k), gate.z);
      sign.visible = up > 0.5;
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.circle.visible = phase === "show" || phase === "move";
    this.circle.position.set(gates.x, 0.05, gates.z);
  }
}
