import * as THREE from "three";
import type { Eruptions } from "../game/Eruptions";

/** Vents are drawn within this distance of the hero (past the edge of the view). */
const DRAW_RADIUS = 34;
/** Redraw the set once the hero has moved this far. */
const REFRESH = 3;
const MAX_VENTS = 160;
const CRUST = 0x1c0c0a;
const GLOW_DIM = new THREE.Color(0x8a2a08);
const GLOW_HOT = new THREE.Color(0xff7a20);

const flat = (r: number, segments: number) => new THREE.CircleGeometry(r, segments).rotateX(-Math.PI / 2);
const decal = (color: number) =>
  new THREE.MeshBasicMaterial({ color, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });

/**
 * The lava vents on the ground: a dark crust with a glowing core that throbs, so the player can
 * see where eruptions come from before any warning shows. Reads `Eruptions` only.
 */
export class VentView {
  readonly group = new THREE.Group();
  private readonly crust: THREE.InstancedMesh;
  private readonly core: THREE.InstancedMesh;
  private readonly coreMaterial: THREE.MeshBasicMaterial;
  private lastX = Infinity;
  private lastZ = Infinity;
  private def: Eruptions["def"] = null;

  constructor(private readonly eruptions: Eruptions) {
    this.crust = new THREE.InstancedMesh(flat(1, 9), decal(CRUST), MAX_VENTS);
    this.coreMaterial = decal(0xffffff);
    this.core = new THREE.InstancedMesh(flat(0.5, 7), this.coreMaterial, MAX_VENTS);
    for (const mesh of [this.crust, this.core]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }

  update(hx: number, hz: number, now: number): void {
    const def = this.eruptions.def;
    this.group.visible = def !== null;
    if (!def) return;
    if (def !== this.def || Math.hypot(hx - this.lastX, hz - this.lastZ) > REFRESH) this.rebuild(hx, hz);
    this.coreMaterial.color.lerpColors(GLOW_DIM, GLOW_HOT, 0.5 + 0.5 * Math.sin(now * 2.2));
  }

  private rebuild(hx: number, hz: number): void {
    this.def = this.eruptions.def;
    this.lastX = hx;
    this.lastZ = hz;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const size = (this.def?.radius ?? 2) * 0.42;
    let n = 0;
    this.eruptions.forEachVent(hx, hz, DRAW_RADIUS, (x, z) => {
      if (n >= MAX_VENTS) return;
      // Each vent turned its own way, so the shapes do not line up.
      q.setFromAxisAngle(up, (x * 12.9898 + z * 78.233) % (Math.PI * 2));
      m.compose(p.set(x, 0.02, z), q, s.set(size, 1, size));
      this.crust.setMatrixAt(n, m);
      m.compose(p.set(x, 0.03, z), q, s.set(size, 1, size));
      this.core.setMatrixAt(n, m);
      n++;
    });
    for (const mesh of [this.crust, this.core]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
