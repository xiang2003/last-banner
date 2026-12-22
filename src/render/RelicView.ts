import type * as THREE from "three";
import type { RelicId } from "../content/relics";
import { MAX_RELICS, type Relics } from "../game/Relics";
import { Beacons } from "./Beacons";
import { FUSION_CORE, GENERAL_STAR, markerSprite, type PixelArt } from "./markers";

/** What each relic looks like, on the ground and on its off-screen pointer. */
export const RELIC_ART: Record<RelicId, PixelArt> = {
  generalStar: GENERAL_STAR,
  fusionCore: FUSION_CORE,
};

/** A relic hovers this high (m), bobbing. */
const HEIGHT = 0.9;

/** Draws the relics on the field: each its own icon, hovering in a wide column of light. */
export class RelicView extends Beacons {
  /** One sprite per place, and which relic it is drawn as. */
  private readonly sprites: { id: RelicId; sprite: THREE.Sprite }[] = [];

  constructor(private readonly relics: Relics) {
    super(relics, { capacity: MAX_RELICS, beam: 0xffd050, ring: 0xfff0b0, radius: 0.34 });
  }

  override update(now: number): void {
    super.update(now);
    const relics = this.relics;
    for (let k = 0; k < relics.count; k++) {
      const id = relics.id(k);
      let slot = this.sprites[k];
      if (slot?.id !== id) {
        if (slot) this.group.remove(slot.sprite);
        slot = { id, sprite: markerSprite(RELIC_ART[id], 1) };
        this.sprites[k] = slot;
        this.group.add(slot.sprite);
      }
      slot.sprite.visible = true;
      slot.sprite.position.set(relics.x(k), HEIGHT + 0.12 * Math.sin(now * 3 + k), relics.z(k));
    }
    for (let k = relics.count; k < this.sprites.length; k++) this.sprites[k].sprite.visible = false;
  }
}
