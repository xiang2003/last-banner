import * as THREE from "three";
import type { Pools } from "../game/Pools";

/** Pools are drawn within this distance of the hero (past the edge of the view). */
const DRAW_RADIUS = 36;
/** Redraw the set once the hero has moved this far (or the pools grew). */
const REFRESH = 3;
const MAX_POOLS = 120;
const MUD = 0x2c3a14;
const SURFACE_DIM = new THREE.Color(0x34701e);
const SURFACE_LIT = new THREE.Color(0x529a30);

const flat = (r: number, segments: number) => new THREE.CircleGeometry(r, segments).rotateX(-Math.PI / 2);
const decal = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

/**
 * The swamp's poison pools on the ground: a muddy rim with a murky green surface that slowly
 * shimmers, so the player sees where not to stand. Reads `Pools` only.
 */
export class PoolView {
  readonly group = new THREE.Group();
  private readonly rim: THREE.InstancedMesh;
  private readonly surface: THREE.InstancedMesh;
  private readonly surfaceMaterial: THREE.MeshBasicMaterial;
  private lastX = Infinity;
  private lastZ = Infinity;
  private def: Pools["def"] = null;
  private grow = 1;

  constructor(private readonly pools: Pools) {
    this.rim = new THREE.InstancedMesh(flat(1, 18), decal(MUD), MAX_POOLS);
    this.surfaceMaterial = decal(0xffffff, 0.82);
    this.surface = new THREE.InstancedMesh(flat(0.86, 18), this.surfaceMaterial, MAX_POOLS);
    for (const mesh of [this.rim, this.surface]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }

  update(hx: number, hz: number, now: number): void {
    const def = this.pools.def;
    this.group.visible = def !== null;
    if (!def) return;
    if (
      def !== this.def ||
      this.pools.grow !== this.grow ||
      Math.hypot(hx - this.lastX, hz - this.lastZ) > REFRESH
    )
      this.rebuild(hx, hz);
    this.surfaceMaterial.color.lerpColors(SURFACE_DIM, SURFACE_LIT, 0.5 + 0.5 * Math.sin(now * 1.3));
  }

  private rebuild(hx: number, hz: number): void {
    this.def = this.pools.def;
    this.grow = this.pools.grow;
    this.lastX = hx;
    this.lastZ = hz;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    let n = 0;
    this.pools.forEachPool(hx, hz, DRAW_RADIUS, (x, z, r) => {
      if (n >= MAX_POOLS) return;
      // Each pool stretched and turned its own way, so they do not read as stamped circles.
      const turn = (x * 12.9898 + z * 78.233) % (Math.PI * 2);
      const stretch = 0.85 + 0.3 * Math.abs(Math.sin(turn * 3.1));
      q.setFromAxisAngle(up, turn);
      m.compose(p.set(x, 0.015, z), q, s.set(r * stretch, 1, r / stretch));
      this.rim.setMatrixAt(n, m);
      m.compose(p.set(x, 0.025, z), q, s.set(r * stretch, 1, r / stretch));
      this.surface.setMatrixAt(n, m);
      n++;
    });
    for (const mesh of [this.rim, this.surface]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
