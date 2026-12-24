import { createEvolved } from "./evolved";
import { createFused } from "./fused";
import { createWeapon, type Weapon } from "./index";

/** A new weapon in the form `like` has: the plain one, an evolved form or a fused skill. */
export function formed({ id, form, fusion }: Pick<Weapon, "id" | "form" | "fusion">): Weapon {
  if (fusion) return createFused(fusion);
  return form ? createEvolved(form) : createWeapon(id);
}
