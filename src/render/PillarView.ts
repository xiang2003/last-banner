import * as THREE from "three";
import type { Pillars } from "../game/Pillars";

/** Idle pillar sites are drawn within this distance of the hero (past the edge of the view). */
const DRAW_RADIUS = 36;
/** Redraw the idle sites once the hero has moved this far. */
const REFRESH = 3;
const MAX_SITES = 80;
/** Lit pillars drawn at once (Pillars lights at most this many). */
const MAX_LIT = 16;
const BEAM_HEIGHT = 9;
/** A lit pillar fades out over its last this many seconds. */
const FADE = 0.5;
const SITE_COLOR = 0xb8ae98;
const LIGHT = new THREE.Color(0xffe2a0);
const BEAM = new THREE.Color(0xffd878);
/** Lit pillars help the enemy: a thin hostile rim, like every enemy effect (decision 22). */
const RIM = new THREE.Color(0xff2a3a);

const flat = (geometry: THREE.BufferGeometry) => geometry.rotateX(-Math.PI / 2);
const glow = (vertexColors = false) =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexColors,
  });

/** An open column of light, bright at its foot and fading out toward the top. */
function beamGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.55, 0.7, BEAM_HEIGHT, 24, 4, true).translate(0, BEAM_HEIGHT / 2, 0);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let v = 0; v < pos.count; v++) {
    const fade = (1 - pos.getY(v) / BEAM_HEIGHT) ** 2;
    colors.set([fade, fade, fade], v * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

/**
 * The gate's pillars of light: every site is a worn stone ring in the floor, so the player learns
 * where light can fall; a lit pillar is a column of light over a bright disc with a hostile rim,
 * glowing faintly while it warms up. Reads `Pillars` only.
 */
export class PillarView {
  readonly group = new THREE.Group();
  private readonly sites: THREE.InstancedMesh;
  private readonly discs: THREE.InstancedMesh;
  private readonly beams: THREE.InstancedMesh;
  private readonly rims: THREE.InstancedMesh;
  private lastX = Infinity;
  private lastZ = Infinity;
  private def: Pillars["def"] = null;
  private readonly m = new THREE.Matrix4();
  private readonly c = new THREE.Color();

  constructor(private readonly pillars: Pillars) {
    this.sites = new THREE.InstancedMesh(
      flat(new THREE.RingGeometry(0.9, 1, 32)),
      new THREE.MeshBasicMaterial({
        color: SITE_COLOR,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      MAX_SITES,
    );
    this.discs = new THREE.InstancedMesh(flat(new THREE.CircleGeometry(1, 32)), glow(), MAX_LIT);
    this.rims = new THREE.InstancedMesh(flat(new THREE.RingGeometry(0.96, 1.04, 40)), glow(), MAX_LIT);
    this.beams = new THREE.InstancedMesh(beamGeometry(), glow(true), MAX_LIT);
    for (const mesh of [this.sites, this.discs, this.rims, this.beams]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    // Instance colours (fading in additive blending) need the attribute up front.
    for (const mesh of [this.discs, this.rims, this.beams]) mesh.setColorAt(0, this.c.setRGB(0, 0, 0));
  }

  update(hx: number, hz: number, now: number): void {
    const def = this.pillars.def;
    this.group.visible = def !== null;
    if (!def) return;
    if (def !== this.def || Math.hypot(hx - this.lastX, hz - this.lastZ) > REFRESH) this.rebuild(hx, hz);
    const lit = this.pillars.lit;
    const m = this.m;
    const c = this.c;
    const r = def.radius;
    let n = 0;
    for (let k = 0; k < lit.length && n < MAX_LIT; k += 4) {
      const x = lit[k];
      const z = lit[k + 1];
      const on = lit[k + 2];
      const off = lit[k + 3];
      // Warming: a faint, quick pulse; lit: full light, fading over its last moment.
      const level =
        now < on ? 0.06 + 0.05 * (0.5 + 0.5 * Math.sin(now * 14)) : Math.min(1, (off - now) / FADE) * 0.22;
      m.makeScale(r, 1, r).setPosition(x, 0.03, z);
      this.discs.setMatrixAt(n, m);
      this.discs.setColorAt(n, c.copy(LIGHT).multiplyScalar(level));
      m.makeScale(r, 1, r).setPosition(x, 0.035, z);
      this.rims.setMatrixAt(n, m);
      this.rims.setColorAt(n, c.copy(RIM).multiplyScalar(Math.min(1, level * 4)));
      m.makeScale(r * 0.9, now < on ? 0.15 : 1, r * 0.9).setPosition(x, 0, z);
      this.beams.setMatrixAt(n, m);
      this.beams.setColorAt(n, c.copy(BEAM).multiplyScalar(level * 0.6));
      n++;
    }
    for (const mesh of [this.discs, this.rims, this.beams]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private rebuild(hx: number, hz: number): void {
    const def = this.pillars.def!;
    this.def = def;
    this.lastX = hx;
    this.lastZ = hz;
    let n = 0;
    this.pillars.forEachPillar(hx, hz, DRAW_RADIUS, (x, z) => {
      if (n >= MAX_SITES) return;
      this.m.makeScale(def.radius, 1, def.radius).setPosition(x, 0.02, z);
      this.sites.setMatrixAt(n++, this.m);
    });
    this.sites.count = n;
    this.sites.instanceMatrix.needsUpdate = true;
  }
}
