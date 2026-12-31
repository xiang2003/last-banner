import type * as THREE from "three";
import type { HeroId } from "../content/heroes";
import type { WeaponId } from "../content/upgrades";
import { DamageMeter } from "../game/DamageMeter";
import { Harp, type HarpHost } from "../game/heroes/harpist";
import { createWeapon, type CombatContext, type Weapon } from "../game/weapons";
import { HarpView } from "../render/HarpView";

/** What she plays beside the weapon she sets out with: five strings, for the greater chord. */
const BESIDE: readonly WeaponId[] = ["whirl", "frost", "fireball", "arcane"];
const LEVEL = 3;

type Parts = Pick<HarpHost, "hero" | "swarm" | "army" | "cues" | "baseHp" | "now">;

/** 五音 on the gallery's card: the harp as it is in a run, with four more weapons to play on. */
export class HarpShow {
  readonly harp: Harp;
  readonly group: THREE.Group;
  private readonly view: HarpView;
  private readonly weapons: readonly Weapon[];

  constructor(
    hero: HeroId,
    own: Weapon,
    private readonly parts: Parts,
    /** 安魂曲: her chords send them to sleep. 行軍曲: they have the soldiers strike. */
    { lulls, rouses }: { lulls?: true; rouses?: true } = {},
  ) {
    this.weapons = [own, ...BESIDE.map(createWeapon)];
    for (const weapon of this.weapons) weapon.level = LEVEL;
    const levels = new Map(this.weapons.map(({ id }) => [id, LEVEL]));
    this.harp = new Harp({
      ...parts,
      meter: new DamageMeter(),
      weapons: () => levels,
      area: () => 1,
      heal: () => undefined,
    });
    this.harp.reset(true, hero, 7, lulls, rouses);
    this.view = new HarpView(this.harp);
    this.group = this.view.group;
  }

  update(dt: number, ctx: CombatContext): void {
    for (const weapon of this.weapons) {
      const { casts } = ctx;
      weapon.update(dt, ctx);
      this.harp.heard(weapon.id, ctx.casts !== casts);
    }
    this.harp.update(dt);
    const { x, z } = this.parts.hero.position;
    this.view.update(x, z, false);
  }
}
