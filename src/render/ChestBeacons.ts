import * as THREE from "three";
import { MAX_CHESTS, type Chests } from "../game/Chests";
import { CHEST_STAR, CHEST_STAR_SMALL, markerSprite } from "./markers";

/** The column of light over a chest: thin, and tall enough to stand clear of a crowd. */
const BEAM_HEIGHT = 4.5;
const BEAM_RADIUS = 0.2;
/** The sparkle hangs this high, above the bobbing chest and most enemies' heads. */
const STAR_HEIGHT = 1.6;
/** The sparkle swaps frames every this many seconds. */
const TWINKLE = 0.22;
/** The ring a new chest sends out once: how long it lasts and how wide it grows (metres). */
const RING_TIME = 0.8;
const RING_RADIUS = 2.6;
const BEAM = new THREE.Color(0xffe08a);
const RING = new THREE.Color(0xfff0b0);

/** An open column of light, bright at its foot and fading out toward the top. */
function beamGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(BEAM_RADIUS, BEAM_RADIUS * 1.4, BEAM_HEIGHT, 10, 3, true).translate(
    0,
    BEAM_HEIGHT / 2,
    0,
  );
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let v = 0; v < pos.count; v++) {
    const fade = (1 - pos.getY(v) / BEAM_HEIGHT) ** 1.5;
    colors.set([fade, fade, fade], v * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Additive light drawn over everything, so a crowd standing on the chest cannot hide it. */
const overlay = (vertexColors: boolean) =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    vertexColors,
  });

/** How bright the beam is at `now` (a slow breath, never off). */
export function beamLevel(now: number): number {
  return 0.42 + 0.12 * Math.sin(now * 4);
}

/** The ring a chest dropped at `born` shows at `now`: its radius and brightness, or null once done. */
export function dropRing(born: number, now: number): { radius: number; level: number } | null {
  const t = (now - born) / RING_TIME;
  if (t < 0 || t >= 1) return null;
  const ease = 1 - (1 - t) ** 3;
  return { radius: 0.4 + (RING_RADIUS - 0.4) * ease, level: (1 - t) * 0.9 };
}

/**
 * Keeps chests findable in a crowd: a thin column of light and a twinkling pixel sparkle over each,
 * both drawn over the enemies, and a ring that sweeps out once when a chest drops. Reads `Chests`
 * only; the chest meshes themselves stay in `Chests`.
 */
export class ChestBeacons {
  readonly group = new THREE.Group();
  private readonly beams: THREE.InstancedMesh;
  private readonly rings: THREE.InstancedMesh;
  private readonly stars: THREE.Sprite[] = [];
  private readonly smallStars: THREE.Sprite[] = [];
  /** When each chest still showing its drop ring was first seen, by serial. */
  private readonly born = new Map<number, number>();
  private lastSerial = 0;
  private readonly m = new THREE.Matrix4();
  private readonly c = new THREE.Color();

  constructor(private readonly chests: Chests) {
    this.beams = new THREE.InstancedMesh(beamGeometry(), overlay(true), MAX_CHESTS);
    this.beams.renderOrder = 25;
    this.rings = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2),
      overlay(false),
      MAX_CHESTS,
    );
    this.rings.renderOrder = 25;
    for (const mesh of [this.beams, this.rings]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.setColorAt(0, this.c.setRGB(0, 0, 0));
      this.group.add(mesh);
    }
    for (let k = 0; k < MAX_CHESTS; k++) {
      const star = markerSprite(CHEST_STAR, 1);
      const small = markerSprite(CHEST_STAR_SMALL, 1);
      for (const s of [star, small]) {
        s.visible = false;
        this.group.add(s);
      }
      this.stars.push(star);
      this.smallStars.push(small);
    }
  }

  update(now: number): void {
    const chests = this.chests;
    const m = this.m;
    const c = this.c;
    const bright = (Math.floor(now / TWINKLE) & 3) !== 3;
    const level = beamLevel(now);
    let rings = 0;
    for (let k = 0; k < chests.count; k++) {
      const x = chests.x(k);
      const z = chests.z(k);
      m.makeTranslation(x, 0, z);
      this.beams.setMatrixAt(k, m);
      this.beams.setColorAt(k, c.copy(BEAM).multiplyScalar(level));
      this.stars[k].position.set(x, STAR_HEIGHT, z);
      this.smallStars[k].position.set(x, STAR_HEIGHT, z);
      this.stars[k].visible = bright;
      this.smallStars[k].visible = !bright;

      const serial = chests.serial(k);
      if (serial > this.lastSerial) {
        this.lastSerial = serial;
        this.born.set(serial, now);
      }
      const born = this.born.get(serial);
      const ring = born === undefined ? null : dropRing(born, now);
      if (!ring) {
        this.born.delete(serial);
        continue;
      }
      m.makeScale(ring.radius, 1, ring.radius).setPosition(x, 0.05, z);
      this.rings.setMatrixAt(rings, m);
      this.rings.setColorAt(rings++, c.copy(RING).multiplyScalar(ring.level));
    }
    for (let k = chests.count; k < MAX_CHESTS; k++) {
      this.stars[k].visible = false;
      this.smallStars[k].visible = false;
    }
    this.beams.count = chests.count;
    this.rings.count = rings;
    for (const mesh of [this.beams, this.rings]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    if (chests.count === 0) this.born.clear();
  }
}
