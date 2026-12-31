import * as THREE from "three";
import { ARMY } from "../../content/army";

/** The banner's gold: the ring around the hero and the marks under soldiers it reaches. */
export const BANNER_COLOR = 0xf2c14e;
/** Just above the ground patches (poison, fire) and below hazard telegraphs. */
const Y = 0.035;
/** The ring's width as a share of its radius. */
const RING_WIDTH = 0.035;
/** The ring breathes between these opacities, this fast (radians per second). */
const RING_OPACITY = 0.42;
const RING_PULSE = 0.14;
const PULSE_SPEED = 2.4;
/** A soldier's mark sits outside the blue ally ring (0.42–0.56 m) some soldiers already wear. */
const MARK_INNER = 0.6;
const MARK_OUTER = 0.72;
/** Marks grow with the soldier's stars, as its body does. */
const STAR_SCALE = 0.1;

/** What the aura needs to know about a soldier. */
export interface AuraSoldier {
  readonly alive: boolean;
  readonly star: number;
  readonly position: { x: number; z: number };
}

/**
 * The banner hero's aura, drawn: a ring on the ground at the aura's reach around the hero, and a
 * gold mark under every soldier inside it, so the player sees both how far it reaches and who is
 * getting it. Two draw calls in all: the marks are one instanced mesh.
 */
export class BannerAura {
  readonly group = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private readonly marks: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();

  constructor() {
    this.ringMaterial = new THREE.MeshBasicMaterial({
      color: BANNER_COLOR,
      transparent: true,
      opacity: RING_OPACITY,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(1 - RING_WIDTH, 1, 96).rotateX(-Math.PI / 2),
      this.ringMaterial,
    );
    this.ring.position.y = Y;
    this.ring.visible = false;
    this.marks = new THREE.InstancedMesh(
      new THREE.RingGeometry(MARK_INNER, MARK_OUTER, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: BANNER_COLOR,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
      ARMY.maxSoldiers,
    );
    // Instances move with the soldiers: the mesh's own bounds would cull them wrongly.
    this.marks.frustumCulled = false;
    this.marks.count = 0;
    this.group.add(this.ring, this.marks);
  }

  /** Whether the ring around the hero is shown. */
  get ringShown(): boolean {
    return this.ring.visible;
  }

  /** How many soldiers carry the mark right now. */
  get marked(): number {
    return this.marks.count;
  }

  /**
   * Place the ring at the hero (radius `radius`; 0: no ring; null: nothing at all) and mark the soldiers
   * that `inside` says the aura reaches.
   */
  update(
    radius: number | null,
    heroX: number,
    heroZ: number,
    soldiers: readonly AuraSoldier[],
    inside: (s: AuraSoldier) => boolean,
    now: number,
  ): void {
    if (radius === null) {
      this.ring.visible = false;
      this.marks.count = 0;
      return;
    }
    this.ring.visible = radius > 0;
    this.ring.position.set(heroX, Y, heroZ);
    this.ring.scale.set(radius, 1, radius);
    this.ringMaterial.opacity = RING_OPACITY + RING_PULSE * Math.sin(now * PULSE_SPEED);
    let n = 0;
    for (const s of soldiers) {
      if (!inside(s)) continue;
      const scale = 1 + STAR_SCALE * (s.star - 1);
      this.matrix.makeScale(scale, 1, scale).setPosition(s.position.x, Y, s.position.z);
      this.marks.setMatrixAt(n++, this.matrix);
    }
    this.marks.count = n;
    if (n > 0) this.marks.instanceMatrix.needsUpdate = true;
  }

  /** Hide everything (a new run). */
  clear(): void {
    this.ring.visible = false;
    this.marks.count = 0;
  }
}
