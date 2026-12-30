import type { FusionId } from "../../../content/fusions";
import type { Weapon } from "../Weapon";
import { Constellation } from "./Constellation";
import { Frostfire } from "./Frostfire";
import { GemStorm } from "./GemStorm";
import { HungrySerpent } from "./HungrySerpent";
import { PhoenixTrail } from "./PhoenixTrail";
import { AbyssRift } from "./AbyssRift";
import { BloodTornado } from "./BloodTornado";
import { PilgrimLight } from "./PilgrimLight";
import { StillTime } from "./StillTime";
import { ThousandBlades } from "./ThousandBlades";
import { ThunderShell } from "./ThunderShell";
import { Windfall } from "./Windfall";

/** The behaviour of a fused skill (its numbers are in content/fusions.ts). */
export function createFused(id: FusionId): Weapon {
  switch (id) {
    case "bloodTornado":
      return new BloodTornado();
    case "abyssRift":
      return new AbyssRift();
    case "thousandBlades":
      return new ThousandBlades();
    case "windfall":
      return new Windfall();
    case "pilgrimLight":
      return new PilgrimLight();
    case "stillTime":
      return new StillTime();
    case "phoenixTrail":
      return new PhoenixTrail();
    case "gemStorm":
      return new GemStorm();
    case "hungrySerpent":
      return new HungrySerpent();
    case "frostfire":
      return new Frostfire();
    case "constellation":
      return new Constellation();
    case "thunderShell":
      return new ThunderShell();
  }
}
