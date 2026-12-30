import * as THREE from "three";
import type { PixelArt } from "../../content/icons";
import { artTexture, clamp01 } from "./kit";

interface Pop {
  sprite: THREE.Sprite;
  art: PixelArt | null;
  /** What it hangs over (it goes along with it), and how high above. */
  at: THREE.Vector3;
  dy: number;
  size: number;
  since: number;
  seconds: number;
  rise: number;
}

/** Small drawings that come up over something, hang there a moment and go: +4, a bone, a sign of what somebody does. */
export class Pops {
  readonly group = new THREE.Group();
  private readonly pops: Pop[] = [];
  private next = 0;

  constructor(private readonly most = 14) {}

  /** `at` may move on: the drawing goes along. */
  show(art: PixelArt, at: THREE.Vector3, dy: number, size: number, seconds = 0.8, rise = 0.35): void {
    let pop = this.pops[this.next];
    if (!pop) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ transparent: true, depthTest: false, alphaTest: 0.5 }),
      );
      sprite.renderOrder = 9;
      this.group.add(sprite);
      pop = this.pops[this.next] = { sprite, art: null, at, dy, size, since: 0, seconds, rise };
    }
    this.next = (this.next + 1) % this.most;
    if (pop.art !== art) {
      pop.art = art;
      pop.sprite.material.map = artTexture(art);
      pop.sprite.material.needsUpdate = true;
    }
    Object.assign(pop, { at, dy, size, since: 0, seconds, rise });
    pop.sprite.visible = true;
  }

  clear(): void {
    for (const { sprite } of this.pops) sprite.visible = false;
  }

  update(dt: number): void {
    for (const pop of this.pops) {
      const { sprite, art, at, dy, size, seconds, rise } = pop;
      if (!sprite.visible || !art) continue;
      pop.since += dt;
      const u = pop.since / seconds;
      if (u >= 1) {
        sprite.visible = false;
        continue;
      }
      // Out in a jump, and small again at the end.
      const s =
        size * (u < 0.16 ? 0.5 + (u / 0.16) * 0.75 : u < 0.28 ? 1.25 - ((u - 0.16) / 0.12) * 0.25 : 1);
      const fades = clamp01((1 - u) / 0.14);
      sprite.scale.set((s * fades * art.rows[0].length) / art.rows.length, s * fades, 1);
      sprite.position.set(at.x, at.y + dy + rise * u, at.z);
    }
  }
}
