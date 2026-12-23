import * as THREE from "three";

/** Things lying on the ground that beacons can stand over. */
export interface Beaconed {
  readonly count: number;
  x(k: number): number;
  z(k: number): number;
  /** A number new for every drop, so a fresh one can be told from one moved by a removal. */
  serial(k: number): number;
  /** How bright its beam is, 0..1 (1 when left out). */
  level?(k: number): number;
}

export interface BeaconLook {
  /** Most of them at once. */
  capacity: number;
  beam: number;
  ring: number;
  /** The column's radius (m). */
  radius: number;
}

/** The column of light: thin, and tall enough to stand clear of a crowd. */
const BEAM_HEIGHT = 4.5;
/** The ring a new drop sends out once: how long it lasts and how wide it grows (metres). */
const RING_TIME = 0.8;
const RING_RADIUS = 2.6;

/** An open column of light, bright at its foot and fading out toward the top. */
function beamGeometry(radius: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radius, radius * 1.4, BEAM_HEIGHT, 10, 3, true).translate(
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

/** Additive light drawn over everything, so a crowd standing on the thing cannot hide it. */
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

/** The ring something dropped at `born` shows at `now`: its radius and brightness, or null once done. */
export function dropRing(born: number, now: number): { radius: number; level: number } | null {
  const t = (now - born) / RING_TIME;
  if (t < 0 || t >= 1) return null;
  const ease = 1 - (1 - t) ** 3;
  return { radius: 0.4 + (RING_RADIUS - 0.4) * ease, level: (1 - t) * 0.9 };
}

/**
 * Keeps what lies on the ground findable in a crowd: a thin column of light over each, drawn over
 * the enemies, and a ring that sweeps out once when one drops. Reads the things only.
 */
export class Beacons {
  readonly group = new THREE.Group();
  private readonly beams: THREE.InstancedMesh;
  private readonly rings: THREE.InstancedMesh;
  private readonly beamColor: THREE.Color;
  private readonly ringColor: THREE.Color;
  /** When each thing still showing its drop ring was first seen, by serial. */
  private readonly born = new Map<number, number>();
  private lastSerial = 0;
  private readonly m = new THREE.Matrix4();
  private readonly c = new THREE.Color();

  constructor(
    private readonly things: Beaconed,
    look: BeaconLook,
  ) {
    this.beamColor = new THREE.Color(look.beam);
    this.ringColor = new THREE.Color(look.ring);
    this.beams = new THREE.InstancedMesh(beamGeometry(look.radius), overlay(true), look.capacity);
    this.beams.renderOrder = 25;
    this.rings = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2),
      overlay(false),
      look.capacity,
    );
    this.rings.renderOrder = 25;
    for (const mesh of [this.beams, this.rings]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.setColorAt(0, this.c.setRGB(0, 0, 0));
      this.group.add(mesh);
    }
  }

  update(now: number): void {
    const things = this.things;
    const m = this.m;
    const c = this.c;
    const level = beamLevel(now);
    let rings = 0;
    for (let k = 0; k < things.count; k++) {
      const x = things.x(k);
      const z = things.z(k);
      m.makeTranslation(x, 0, z);
      this.beams.setMatrixAt(k, m);
      this.beams.setColorAt(k, c.copy(this.beamColor).multiplyScalar(level * (things.level?.(k) ?? 1)));

      const serial = things.serial(k);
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
      this.rings.setColorAt(rings++, c.copy(this.ringColor).multiplyScalar(ring.level));
    }
    this.beams.count = things.count;
    this.rings.count = rings;
    for (const mesh of [this.beams, this.rings]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    if (things.count === 0) this.born.clear();
  }
}
