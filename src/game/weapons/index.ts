import type { WeaponId } from "../../content/upgrades";
import { Fireball } from "./Fireball";
import type { Weapon } from "./Weapon";
import { WhirlSlash } from "./WhirlSlash";

export type { CombatContext, Weapon } from "./Weapon";

/** Create the behaviour for a weapon id. Adding a weapon = data in content/upgrades.ts + a case here. */
export function createWeapon(id: WeaponId): Weapon {
  switch (id) {
    case "whirl":
      return new WhirlSlash();
    case "fireball":
      return new Fireball();
  }
}
