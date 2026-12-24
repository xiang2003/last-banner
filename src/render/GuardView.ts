import * as THREE from "three";
import { GUARD_SHIELD } from "../content/menuIcons";
import type { BlackBanner } from "../game/BlackBanner";
import { drawPixelArt } from "./markers";

const MOST = 40;
const HEIGHT = 2.45;

/** 黑旗: a small shield over everyone who stands in for an elite, so that it is clear whom to strike first. */
export class GuardView {
  readonly group = new THREE.Group();
  private readonly signs: THREE.Sprite[] = [];

  constructor(private readonly guards: Pick<BlackBanner, "forEachGuard">) {
    const map = new THREE.CanvasTexture(drawPixelArt(GUARD_SHIELD));
    map.magFilter = map.minFilter = THREE.NearestFilter;
    map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map, depthTest: false });
    for (let k = 0; k < MOST; k++) {
      const sign = new THREE.Sprite(material);
      sign.scale.set(0.72, 0.5, 1);
      sign.renderOrder = 3;
      sign.visible = false;
      this.signs.push(sign);
      this.group.add(sign);
    }
  }

  update(now: number): void {
    let k = 0;
    this.guards.forEachGuard((x, z, uid) => {
      if (k >= MOST) return;
      const sign = this.signs[k++];
      sign.visible = true;
      sign.position.set(x, HEIGHT + Math.sin(now * 3 + uid) * 0.05, z);
    });
    for (; k < MOST; k++) this.signs[k].visible = false;
  }
}
