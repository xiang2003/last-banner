import type * as THREE from "three";
import { MAX_CHESTS, type Chests } from "../game/Chests";
import { Beacons } from "./Beacons";
import { CHEST_STAR, CHEST_STAR_SMALL, markerSprite } from "./markers";

/** The sparkle hangs this high, above the bobbing chest and most enemies' heads. */
const STAR_HEIGHT = 1.6;
/** The sparkle swaps frames every this many seconds. */
const TWINKLE = 0.22;

/**
 * Keeps chests findable in a crowd: over each a column of light (Beacons) and a twinkling pixel
 * sparkle, both drawn over the enemies. Reads `Chests` only; the chest meshes stay there.
 */
export class ChestBeacons extends Beacons {
  private readonly stars: THREE.Sprite[] = [];
  private readonly smallStars: THREE.Sprite[] = [];

  constructor(private readonly chests: Chests) {
    super(chests, { capacity: MAX_CHESTS, beam: 0xffe08a, ring: 0xfff0b0, radius: 0.2 });
    for (let k = 0; k < MAX_CHESTS; k++) {
      const star = markerSprite(CHEST_STAR, 1);
      const small = markerSprite(CHEST_STAR_SMALL, 1);
      for (const s of [star, small]) {
        s.visible = false;
        this.group.add(s);
      }
      this.stars.push(star);
      this.smallStars.push(small);
    }
  }

  override update(now: number): void {
    super.update(now);
    const chests = this.chests;
    const bright = (Math.floor(now / TWINKLE) & 3) !== 3;
    for (let k = 0; k < MAX_CHESTS; k++) {
      const lies = k < chests.count;
      this.stars[k].visible = lies && bright;
      this.smallStars[k].visible = lies && !bright;
      if (!lies) continue;
      this.stars[k].position.set(chests.x(k), STAR_HEIGHT, chests.z(k));
      this.smallStars[k].position.copy(this.stars[k].position);
    }
  }
}
