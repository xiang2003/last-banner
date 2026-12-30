import type { EnemyId } from "../../../content/enemies";
import type { BossBrain } from "../bosses";
import { DemolitionMasterBrain } from "./demolition";
import { OrcSeerBrain } from "./seer";
import { ThunderWardenBrain } from "./warden";

/** The brain of a scripted enemy of 霜嶺雪原, or undefined for any other. */
export function createFrostBrain(enemy: EnemyId, uid: number): BossBrain | undefined {
  if (enemy === "orcSeer") return new OrcSeerBrain(uid);
  if (enemy === "demolitionMaster") return new DemolitionMasterBrain(uid);
  if (enemy === "thunderWarden") return new ThunderWardenBrain(uid);
  return undefined;
}
