import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { TORN_FLAG } from "../content/legacy";
import { OVERLORD } from "../content/rifts";
import type { Hero } from "../game/Hero";
import { Overlord } from "../game/rift/Overlord";
import type { World } from "../game/rift/world";
import { HeroDouble } from "./HeroDouble";
import { markerSprite } from "./markers";

/** How far they turn over as they fly (radians). */
const TUMBLE = 5;

/**
 * 換你當王: the hero is out of sight (the master, one of the swarm, stands in for them); those who come
 * for him are as many of the hero, and a torn banner stands wherever one came down.
 */
export class OverlordView {
  readonly group = new THREE.Group();
  private readonly doubles: { double: HeroDouble; id: number }[] = [];
  private readonly flags: THREE.Sprite[] = [];
  private there = false;

  constructor(private readonly hero: Hero) {
    for (let k = 0; k < OVERLORD.foes; k++) {
      const double = new HeroDouble({ dress: () => undefined });
      this.doubles.push({ double, id: 0 });
      this.group.add(double.object);
    }
    for (let k = 0; k < OVERLORD.flags; k++) {
      const flag = markerSprite(TORN_FLAG, 1.1);
      this.flags.push(flag);
      this.group.add(flag);
    }
    this.group.visible = false;
  }

  /** Who they are: the hero whose model `source` is. */
  wear(source: UnitSource): void {
    for (const { double } of this.doubles) double.wear(source);
  }

  update(world: World | null, now: number, dt: number): void {
    const lord = world instanceof Overlord ? world : null;
    if (!lord && !this.there) return;
    this.there = this.group.visible = lord !== null;
    this.hero.object.visible = !lord;
    if (!lord) return;
    const { position } = this.hero;
    this.doubles.forEach((one, k) => {
      const { double } = one;
      const foe = lord.foes[k];
      const u = foe ? lord.flight(foe, now) : 1;
      if (!foe || u >= 1) {
        double.hide();
        one.id = 0;
        return;
      }
      const { object } = double;
      if (one.id !== foe.id) {
        one.id = foe.id;
        object.rotation.x = 0;
        double.appear(foe.x, foe.z, position.x, position.z);
      } else double.moveTo(foe.x, foe.z, dt, u > 0 ? undefined : position);
      object.position.y = OVERLORD.high * 4 * u * (1 - u);
      object.rotation.x = -TUMBLE * u;
    });
    this.flags.forEach((flag, k) => {
      const spot = lord.flags[k];
      flag.visible = spot !== undefined;
      if (spot) flag.position.set(spot.x, 0.6, spot.z);
    });
  }
}
