import * as THREE from "three";
import { BEAST_ART, BEASTS } from "../../content/lands/forest/beasts";
import { groundRing } from "../groundLight";
import { markerSprite } from "../markers";

const STONE = 0x8a8c80;
const MOSS = 0x74883e;
/** How far the ring of a cry spreads (m), and in how long (s). */
const SPREAD = 2.6;
const FADES = 0.9;
/** How bright an animal shows while its stone is silent. */
const SILENT = 0.5;

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });

/** One of the stones of 群獸石環: stands `at` a place of its own, with the head of its animal over it. */
export interface CryingStone {
  readonly root: THREE.Group;
  /** Each frame: `cry` is how long ago (s) it cried, or null; `lit`: it has been walked in its turn. */
  show(cry: number | null, lit: boolean, now: number): void;
}

export function cryingStone(k: number, color: number): CryingStone {
  const root = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 1.15, 6), lambert(STONE));
  stone.position.y = 0.55;
  stone.rotation.set(0.05 * Math.sin(k * 2.1), k * 1.3, 0.06 * Math.cos(k * 1.7));
  const moss = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.37, 0.12, 6), lambert(MOSS));
  moss.position.y = 1.15;
  moss.rotation.y = stone.rotation.y;
  const head = markerSprite(BEAST_ART[BEASTS[k % BEASTS.length]], 1);
  head.position.y = 1.85;
  const size = head.scale.clone();
  const ring = groundRing(0.86, 0.8);
  ring.position.y = 0.04;
  ring.material.color.setHex(color);
  root.add(stone, moss, head, ring);
  return {
    root,
    show(cry, lit, now) {
      const loud = cry === null ? 0 : Math.max(0, 1 - cry / FADES);
      head.material.color.setScalar(lit ? 1 : SILENT + (1 - SILENT) * Math.min(1, loud * 3));
      head.scale.copy(size).multiplyScalar(1 + 0.35 * loud);
      head.position.y = 1.85 + (lit ? 0.06 * Math.sin(now * 2.6 + k) : 0.12 * loud);
      ring.visible = lit || loud > 0;
      ring.scale.setScalar(lit ? 0.95 : 0.6 + SPREAD * (1 - loud));
      ring.material.opacity = lit ? 0.8 : 0.9 * loud;
    },
  };
}
