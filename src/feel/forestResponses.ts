import type { ForestCue } from "../game/forest/forestCues";
import type { CueResponse } from "./responses";

/** How the moments of 千年古森 are felt; spread into RESPONSES. */
export const FOREST_RESPONSES: Record<ForestCue, CueResponse> = {
  treeWake: { sound: "treeWake" },
  treeRoots: { sound: "treeRoots" },
  brambleCut: { sound: "brambleCut" },
  cryOwl: { sound: "cryOwl" },
  cryDeer: { sound: "cryDeer" },
  cryWolf: { sound: "cryWolf" },
  cryFrog: { sound: "cryFrog" },
  cryCrow: { sound: "cryCrow" },
  stagRun: { sound: "stagRun" },
  stagToss: { sound: "bladeHit" },
};
