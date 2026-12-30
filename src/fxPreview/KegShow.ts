import type * as THREE from "three";
import { BALANCE } from "../content/balance";
import type { HeroId } from "../content/heroes";
import type { Cues } from "../game/cues";
import { DamageMeter } from "../game/DamageMeter";
import { Kegs, type KegHost } from "../game/heroes/sapper";
import type { Effects } from "../render/Effects";
import { KegView } from "../render/KegView";

type Parts = Pick<KegHost, "hero" | "swarm" | "army" | "cues" | "baseHp"> & { effects: Effects };

/**
 * 連環引信 on the gallery's card: the kegs as they are in a run. Whoever stages it says who has fallen and
 * what the hero's weapon does.
 */
export class KegShow {
  readonly kegs: Kegs;
  readonly group: THREE.Group;
  private readonly view: KegView;

  constructor(
    hero: HeroId,
    private readonly parts: Parts,
  ) {
    this.kegs = new Kegs({
      ...parts,
      meter: new DamageMeter(),
      level: () => 1,
      area: () => 1,
      body: () => BALANCE.hero.radius,
      open: () => true,
    });
    this.kegs.reset(true, hero, 7);
    this.view = new KegView(this.kegs, parts.effects);
    this.group = this.view.group;
  }

  /** Enemy `i` has fallen: a keg may lie there instead of its body. */
  fell(x: number, z: number, i: number): void {
    if (this.kegs.fell(x, z, i)) this.parts.swarm.vanish(i);
  }

  readonly heard: Cues["emit"] = (...moment) => this.kegs.heard(...moment);

  update(dt: number): void {
    this.kegs.update(dt);
    this.view.update(false);
  }
}
