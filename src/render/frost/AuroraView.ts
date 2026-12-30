import * as THREE from "three";
import { AURORA_SIDE, paintAurora } from "./auroraPaint";

/** How far its light lies on the ground round the hero (m): past every screen's edge. */
const REACH = 90;
/** Two sheets of it: side of a tile (m), how it wanders (m/s, across and down the picture), how strong. */
const SHEETS = [
  { metres: 46, across: 0.55, down: 0.1, strong: 0.27 },
  { metres: 71, across: -0.35, down: 0.06, strong: 0.18 },
] as const;
/** Over the night's film, under the marks and everybody who stands there. */
const ORDER = -0.9;

/**
 * 極光: what one sees of it from above, its light wandering over the snow. Weak, added to the ground alone:
 * it colours the night and hides nothing.
 */
export class AuroraView {
  readonly group = new THREE.Group();
  private readonly materials: THREE.MeshBasicMaterial[] = [];

  constructor() {
    const data = paintAurora();
    const shape = new THREE.PlaneGeometry(REACH, REACH).rotateX(-Math.PI / 2);
    for (const { metres } of SHEETS) {
      const map = new THREE.DataTexture(new Uint8Array(data.buffer), AURORA_SIDE, AURORA_SIDE);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.magFilter = map.minFilter = THREE.NearestFilter;
      map.repeat.setScalar(REACH / metres);
      map.needsUpdate = true;
      const material = new THREE.MeshBasicMaterial({
        map,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(shape, material);
      mesh.frustumCulled = false;
      mesh.position.y = 0.018;
      mesh.renderOrder = ORDER;
      this.materials.push(material);
      this.group.add(mesh);
    }
    this.group.visible = false;
  }

  /** `share` (0–1) of it is there, over the hero at (hx, hz). */
  update(hx: number, hz: number, now: number, share: number): void {
    this.group.visible = share > 0;
    if (share <= 0) return;
    this.group.position.set(hx, 0, hz);
    for (let k = 0; k < SHEETS.length; k++) {
      const { metres, across, down, strong } = SHEETS[k];
      const material = this.materials[k];
      // It breathes, slowly, one sheet as the other fades.
      material.opacity = strong * share * (0.8 + 0.2 * Math.sin(now * 0.7 + k * 2.4));
      // (A plane's texture runs up the picture, the ground's z down it.)
      material.map!.offset.set(((hx - now * across) / metres) % 1, ((-hz + now * down) / metres) % 1);
    }
  }
}
