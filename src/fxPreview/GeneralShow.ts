import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { GENERAL, type GeneralId } from "../content/generals";
import { DamageMeter } from "../game/DamageMeter";
import { Generals } from "../game/generals/Generals";
import { Hazards } from "../game/Hazards";
import type { MoveVector } from "../game/Input";
import type { BlobShadows } from "../render/BlobShadows";
import { FrostWorksView } from "../render/FrostWorksView";
import { GeneralView } from "../render/GeneralView";
import type { GiantParts, GiantShow } from "./GiantShows";

/** Seconds he serves here before it begins again. */
const SERVES = 13;
/** Seconds of quiet before he falls, and where: so far ahead of the hero (m). */
const QUIET = 0.8;
const AHEAD = 3.2;
const STILL: MoveVector = { x: 0, z: 0 };

/** 降將: he kneels, the hero takes his word, and he fights on their side for a while. */
export class GeneralShow implements GiantShow {
  readonly holdsArmy = false;
  readonly group = new THREE.Group();
  private readonly generals: Generals;
  private readonly view: GeneralView;
  /** What some of them set up on the field. */
  private readonly hazards = new Hazards();
  private readonly works = new FrostWorksView(this.hazards.frost);
  private quiet = 0;
  private served = 0;

  constructor(
    private readonly id: GeneralId,
    source: UnitSource,
    private readonly parts: GiantParts,
  ) {
    this.generals = new Generals({
      ...parts,
      hazards: this.hazards,
      meter: new DamageMeter(),
      chests: { has: () => true, take: () => undefined },
      floor: { inside: false, x: 0, z: 0, radius: 0 },
      announce: () => undefined,
      tell: () => true,
      loot: () => undefined,
    });
    this.view = new GeneralView(this.generals);
    this.view.add(id, source);
    this.group.add(this.view.group, this.works.group);
  }

  /** Up to him while he kneels, and as it likes from then on. */
  steer(move: MoveVector): MoveVector {
    const { offer, phase } = this.generals;
    if (!offer) return phase === "serving" ? move : STILL;
    if (offer.left > GENERAL.waits) return STILL;
    const { x, z } = this.parts.hero.position;
    const far = Math.hypot(offer.x - x, offer.z - z) || 1;
    return far < GENERAL.reach * 0.7 ? STILL : { x: (offer.x - x) / far, z: (offer.z - z) / far };
  }

  update(dt: number, now: number): void {
    const { generals, parts } = this;
    if (generals.phase === "serving") {
      this.served += dt;
      if (this.served > SERVES) {
        generals.reset();
        this.quiet = this.served = 0;
      }
    } else if (!generals.id && !generals.offer && (this.quiet += dt) >= QUIET) {
      const { position, object } = parts.hero;
      const yaw = object.rotation.y;
      // (Models face −Z.)
      const [x, z] = [position.x - Math.sin(yaw) * AHEAD, position.z - Math.cos(yaw) * AHEAD];
      generals.fell(this.id, x, z, yaw + Math.PI);
    }
    generals.update(dt, now);
    this.view.update(now);
    const { hero } = parts;
    this.hazards.frost.update(dt, now, hero, undefined, false);
    this.works.update(dt, now, hero.position.x, hero.position.z);
  }

  shade(shadows: BlobShadows, k: number): number {
    for (const { x, z, size } of this.view.shadows) if (size > 0) shadows.set(k++, x, z, size);
    return k;
  }
}
