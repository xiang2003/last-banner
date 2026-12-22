import type { FusionId } from "../../../content/fusions";
import type { Weapon } from "../Weapon";
import { AbyssRift } from "./AbyssRift";
import { BloodTornado } from "./BloodTornado";
import { PilgrimLight } from "./PilgrimLight";
import { StillTime } from "./StillTime";
import { ThousandBlades } from "./ThousandBlades";

/** The behaviour of a fused skill (its numbers are in content/fusions.ts). */
export function createFused(id: FusionId): Weapon {
  switch (id) {
    case "bloodTornado":
      return new BloodTornado();
    case "abyssRift":
      return new AbyssRift();
    case "thousandBlades":
      return new ThousandBlades();
    case "pilgrimLight":
      return new PilgrimLight();
    case "stillTime":
      return new StillTime();
  }
}
