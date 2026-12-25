import type { EnemyId } from "../../../content/enemies";
import type { BossBrain } from "../bosses";
import { BladeDancerBrain } from "./dancer";
import { GroveLordBrain } from "./grove";
import { WindHarpistBrain } from "./harpist";

/** The brain of a scripted enemy of 千年古森, or undefined for any other. */
export function createForestBrain(enemy: EnemyId, uid: number): BossBrain | undefined {
  if (enemy === "windHarpist") return new WindHarpistBrain(uid);
  if (enemy === "bladeDancer") return new BladeDancerBrain(uid);
  if (enemy === "groveLord") return new GroveLordBrain(uid);
  return undefined;
}
