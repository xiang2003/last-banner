import * as THREE from "three";
import { FORGE } from "../../content/tales";
import type { Forge } from "../../game/tale/stories/forge";
import { Flames, firelight, flicker } from "../camp/fires";
import { box, DARK_WOOD, painted, rod, type Parts } from "../camp/solids";
import { lightMaterial } from "../groundLight";
import { Gauge, Many, solid, type SceneContext, type TaleScene } from "./kit";

const STONE = 0x5c5660;
const IRON = 0x40404c;
const HOT = new THREE.Color(0xffa838);
const COLD = new THREE.Color(0x8fa6c8);

/** The hearth, its chimney, and the anvil before it. */
const hearth = (): Parts => [
  painted(new THREE.CylinderGeometry(1.25, 1.4, 0.7, 10).translate(0, 0.35, 0), STONE),
  painted(new THREE.TorusGeometry(1.1, 0.16, 5, 12).rotateX(Math.PI / 2).translate(0, 0.72, 0), IRON),
  box(0.5, 2.6, 0.5, -1.05, 1.3, -1.05, STONE),
  box(0.5, 2.6, 0.5, 1.05, 1.3, -1.05, STONE),
  box(2.7, 0.4, 0.66, 0, 2.7, -1.05, IRON),
  painted(new THREE.CylinderGeometry(0.28, 0.34, 0.46, 8).translate(1.95, 0.23, 0.7), DARK_WOOD),
  box(0.72, 0.18, 0.32, 1.95, 0.6, 0.7, IRON),
  painted(new THREE.ConeGeometry(0.13, 0.34, 6).rotateZ(-Math.PI / 2).translate(2.45, 0.61, 0.7), IRON),
  // (The bellows.)
  painted(new THREE.SphereGeometry(0.5, 7, 5).scale(1, 0.55, 0.8).translate(-1.95, 0.42, 0.35), 0x7a4a2c),
  rod(0.08, 0.7, -2.1, 0.5, 0.35, DARK_WOOD),
];

/** The axe, in the seven pieces it is made of: the haft, and the head from the middle outward. */
const axe: readonly (() => Parts)[] = [
  () => [rod(0.07, 1.3, 0, -0.65, 0, 0x6a4a2c)],
  () => [box(0.26, 0.3, 0.2, 0, 0.46, 0, 0x9aa4b4)],
  () => [box(0.3, 0.42, 0.13, 0.25, 0.46, 0, 0xb4becc)],
  () => [box(0.3, 0.42, 0.13, -0.25, 0.46, 0, 0xb4becc)],
  () => [box(0.14, 0.74, 0.09, 0.45, 0.46, 0, 0xe4ecf6)],
  () => [box(0.14, 0.74, 0.09, -0.45, 0.46, 0, 0xe4ecf6)],
  () => [painted(new THREE.OctahedronGeometry(0.15).translate(0, 0.46, 0.12), 0xffc440)],
];

const lump = () => {
  const g = new THREE.DodecahedronGeometry(0.2);
  return [
    painted(g, 0x2c2a34),
    painted(new THREE.DodecahedronGeometry(0.13).translate(0.05, 0.13, 0.07), 0xffa040),
  ];
};

/** 爐火: the last forge of the mountains, and the coal they carry. */
export class ForgeScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly fire = { x: 0, y: 0.7, z: 0.05, size: 1 };
  private readonly flames = new Flames([this.fire]);
  private readonly glow = firelight(0, 0.3, 6, 0xff8a30, 0.5);
  private readonly heat = new Gauge(0xffa838, 0, 0, 2.15);
  private readonly coal = new Many(lump(), FORGE.lie + FORGE.carry + 8);
  /** They glow where they lie: one looks for them in the dark. */
  private readonly embers = new Many(
    new THREE.CircleGeometry(0.62, 12).rotateX(-Math.PI / 2),
    FORGE.lie,
    lightMaterial(0.4),
  );
  private readonly pieces = new THREE.Group();
  private readonly color = new THREE.Color();

  constructor(
    private readonly story: Forge,
    private readonly c: SceneContext,
  ) {
    (this.embers.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xff7a28);
    for (const piece of axe) this.pieces.add(solid(piece()));
    this.pieces.position.set(0, 3.9, -0.7);
    this.pieces.scale.setScalar(1.7);
    this.group.add(
      solid(hearth()),
      this.flames.mesh,
      this.glow,
      this.heat.group,
      this.coal.mesh,
      this.embers.mesh,
      this.pieces,
    );
  }

  update(t: number): void {
    const { story, color, coal, embers } = this;
    const hot = Math.min(1, Math.max(0, story.heat / 100));
    const since = t - story.blowAt;
    const flash = since < 0.5 ? 1 - since / 0.5 : 0;
    this.fire.size = 0.45 + 1.25 * hot + 0.9 * flash;
    this.flames.update(t);
    this.glow.scale.setScalar((3.4 + 4.4 * hot + 3 * flash) * (0.96 + 0.04 * flicker(t)));
    const low = hot < 0.22 && Math.sin(t * 12) > 0;
    this.heat.show(hot, color.copy(COLD).lerp(HOT, low ? 0 : Math.min(1, hot * 2.4)));
    // What is done of the axe hangs over the fire, the last piece still glowing.
    this.pieces.children.forEach((piece, k) => {
      piece.visible = k < story.score;
      if (k === story.score - 1) piece.scale.setScalar(1 + 0.5 * flash);
    });
    this.pieces.rotation.y = t * 0.9;
    this.pieces.position.y = 4.4 + 0.1 * Math.sin(t * 2);

    const { x: hx, z: hz } = this.c.hero.position;
    coal.begin();
    embers.begin();
    story.coal.forEach(({ x, z }, k) => {
      coal.put(x, 0.16, z, k * 1.9, 1.15);
      embers.put(x, 0.04, z, 0, 0.9 + 0.14 * Math.sin(t * 5 + k * 1.7));
    });
    embers.end();
    for (let k = 0; k < story.carried; k++) {
      // A stack on his shoulders, swaying.
      const sway = 0.03 * k * Math.sin(t * 7);
      coal.put(hx + sway + (k % 2 ? 0.14 : -0.14), 2.05 + 0.2 * Math.floor(k / 2), hz, k * 2.1, 0.95);
    }
    for (const { x, z, at } of story.thrown) {
      const k = Math.min(1, (t - at) / 0.38);
      coal.put(x * (1 - k), 1.9 * (1 - k) + 0.8 * k + 1.6 * k * (1 - k) * 2, z * (1 - k), t * 9, 0.95);
    }
    coal.end();
  }
}
