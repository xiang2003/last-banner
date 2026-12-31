import * as THREE from "three";
import type { Banners } from "../game/Banners";
import { bannerTexture } from "./bannerCloth";

/** Banners are drawn within this distance of the hero (past the edge of the view). */
const DRAW_RADIUS = 36;
const MAX_BANNERS = 40;
const POLE_HEIGHT = 2.9;
const RED = new THREE.Color(0xd8202c);
const GOLD = new THREE.Color(0xf5b92c);
const RED_LIGHT = new THREE.Color(0xff2a3a);
const GOLD_LIGHT = new THREE.Color(0xffd060);

const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
const glow = () =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

/** A swallow-tailed cloth hanging from the pole's top, its left edge on the pole. */
export function clothGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(1.5, 0);
  s.lineTo(1.15, -0.5);
  s.lineTo(1.5, -1);
  s.lineTo(0, -1);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

/**
 * The war banners: a pole and cloth, red for the usurper and gold once taken, over a disc of light as
 * wide as what it does (rousing the crowd, or guarding our own). While the hero stands by one, a gold
 * disc grows inside the ring he has to stay in. Reads `Banners` only.
 */
export class BannerView {
  readonly group = new THREE.Group();
  private readonly poles: THREE.InstancedMesh;
  private readonly cloths: THREE.InstancedMesh;
  private readonly discs: THREE.InstancedMesh;
  private readonly rims: THREE.InstancedMesh;
  /** The ring to stand in, and how far the capture has come. */
  private readonly stands: THREE.InstancedMesh;
  private readonly fills: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3(1, 1, 1);
  private readonly c = new THREE.Color();

  /** The player's own on those that were taken, once one is sewn. */
  private readonly own: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  constructor(
    private readonly banners: Banners,
    /** The banner of whoever fights here (null: the taken ones turn gold). */
    private readonly sewn: () => string | null = () => null,
  ) {
    const make = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(geometry, material, MAX_BANNERS);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    this.poles = make(
      new THREE.CylinderGeometry(0.06, 0.08, POLE_HEIGHT, 6).translate(0, POLE_HEIGHT / 2, 0),
      new THREE.MeshLambertMaterial({ color: 0x6a4a2c }),
    );
    this.cloths = make(clothGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const hung = new THREE.PlaneGeometry(1.2, 1.63).translate(0.6, -0.815, 0);
    this.own = make(
      hung,
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 }),
    ) as typeof this.own;
    this.discs = make(flat(new THREE.CircleGeometry(1, 40)), glow());
    this.rims = make(flat(new THREE.RingGeometry(0.97, 1, 56)), glow());
    this.stands = make(flat(new THREE.RingGeometry(0.93, 1, 40)), glow());
    this.fills = make(flat(new THREE.CircleGeometry(1, 40)), glow());
    // Instance colours need their attribute before the shaders compile.
    for (const mesh of [this.cloths, this.discs, this.rims, this.stands, this.fills])
      mesh.setColorAt(0, this.c.setRGB(0, 0, 0));
  }

  update(hx: number, hz: number, now: number): void {
    const def = this.banners.def;
    this.group.visible = def !== null;
    if (!def) return;
    let n = 0;
    let stands = 0;
    let fills = 0;
    let taken = 0;
    const own = bannerTexture(this.sewn());
    if (own && this.own.material.map !== own) {
      this.own.material.map = own;
      this.own.material.needsUpdate = true;
    }
    this.banners.forEachBanner(hx, hz, DRAW_RADIUS, (x, z, state) => {
      if (n >= MAX_BANNERS) return;
      const gold = state?.gold ?? false;
      this.poles.setMatrixAt(n, this.m.makeTranslation(x, 0, z));
      const sway = now * 2.4 + x * 1.3 + z;
      this.q.setFromEuler(this.e.set(0, Math.sin(sway) * 0.35, Math.sin(sway * 1.7) * 0.05));
      this.m.compose(this.p.set(x, POLE_HEIGHT - 0.1, z), this.q, this.s);
      if (gold && own) this.own.setMatrixAt(taken++, this.m);
      // (Its place among the red ones stays empty.)
      this.cloths.setMatrixAt(n, gold && own ? this.m.makeScale(0, 0, 0) : this.m);
      this.cloths.setColorAt(n, gold ? GOLD : RED);
      const light = gold ? GOLD_LIGHT : RED_LIGHT;
      const pulse = 0.85 + 0.15 * Math.sin(now * 2 + x);
      this.disc(this.discs, n, x, z, gold ? def.guard : def.aura, 0.02, light, 0.008 * pulse);
      this.disc(this.rims, n, x, z, gold ? def.guard : def.aura, 0.025, light, 0.05 * pulse);
      n++;
      if (gold) return;
      this.disc(this.stands, stands++, x, z, def.captureRadius, 0.03, GOLD_LIGHT, state ? 0.9 : 0.22);
      if (state) {
        const r = def.captureRadius * 0.93 * state.progress;
        this.disc(this.fills, fills++, x, z, r, 0.03, GOLD_LIGHT, 0.25);
      }
    });
    for (const mesh of [this.poles, this.cloths, this.discs, this.rims]) mesh.count = n;
    this.own.count = taken;
    this.own.instanceMatrix.needsUpdate = true;
    this.stands.count = stands;
    this.fills.count = fills;
    for (const mesh of [this.poles, this.cloths, this.discs, this.rims, this.stands, this.fills]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private disc(
    mesh: THREE.InstancedMesh,
    k: number,
    x: number,
    z: number,
    radius: number,
    y: number,
    color: THREE.Color,
    level: number,
  ): void {
    mesh.setMatrixAt(k, this.m.makeScale(radius, 1, radius).setPosition(x, y, z));
    mesh.setColorAt(k, this.c.copy(color).multiplyScalar(level));
  }
}
