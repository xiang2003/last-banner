import * as THREE from "three";
import type { GiftId } from "../../content/arena";
import { GIFT_ICONS } from "../../content/arenaIcons";
import type { Gift } from "../../game/arena/Crowd";
import { groundRing, type GroundRing } from "../groundLight";
import { markerSprite } from "../markers";

/** How high one is thrown, and how high it floats once it lies there (m). */
const ARC = 4.2;
const FLOATS = 0.62;
/** It blinks in its last seconds. */
const BLINKS = 3;

interface Shown {
  sprite: THREE.Sprite;
  ring: GroundRing;
}

/** What the shades throw in: on its way, and lying there to be picked up. */
export class GiftsView {
  readonly group = new THREE.Group();
  private readonly pool = new Map<GiftId, Shown[]>();
  private readonly used = new Map<GiftId, number>();

  private take(id: GiftId): Shown {
    const all = this.pool.get(id) ?? [];
    this.pool.set(id, all);
    const n = this.used.get(id) ?? 0;
    this.used.set(id, n + 1);
    if (all[n]) return all[n];
    const shown = { sprite: markerSprite(GIFT_ICONS[id], 1), ring: groundRing(0.84, 0.8) };
    shown.ring.material.color.setHex(0xffcf5a);
    this.group.add(shown.sprite, shown.ring);
    all.push(shown);
    return shown;
  }

  update(gifts: readonly Gift[], now: number): void {
    this.used.clear();
    for (const gift of gifts) {
      const { sprite, ring } = this.take(gift.id);
      const t = Math.min(1, (now - gift.born) / (gift.lands - gift.born));
      const lies = t >= 1;
      const x = gift.fromX + (gift.x - gift.fromX) * t;
      const z = gift.fromZ + (gift.z - gift.fromZ) * t;
      const y = lies
        ? FLOATS + Math.sin(now * 3.2 + gift.born) * 0.1
        : 1.4 * (1 - t) + ARC * 4 * t * (1 - t) + FLOATS * t;
      sprite.position.set(x, y, z);
      const left = gift.until - now;
      sprite.visible = left > BLINKS || Math.sin(now * 16) > -0.3;
      // Where it will come down is told while it flies.
      ring.visible = true;
      ring.position.set(gift.x, 0.05, gift.z);
      ring.scale.setScalar(lies ? 0.72 + 0.06 * Math.sin(now * 5) : 1.5 - 0.78 * t);
      ring.material.opacity = lies ? 0.75 : 0.25 + 0.4 * t;
    }
    for (const [id, all] of this.pool)
      for (let k = this.used.get(id) ?? 0; k < all.length; k++)
        all[k].sprite.visible = all[k].ring.visible = false;
  }
}
