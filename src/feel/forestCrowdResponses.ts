import type { ForestCrowdCue } from "../game/enemies/forest/forestCues";
import type { CueResponse } from "./responses";

/** How 千年古森's crowd is felt; spread into RESPONSES. Nothing of it shakes the picture. */
export const FOREST_CROWD_RESPONSES: Partial<Record<ForestCrowdCue, CueResponse>> = {
  treelingRoots: { sound: "woodCreak" },
  treelingGrown: { sound: "treeStands" },
  thorns: { sound: "thornRustle" },
  deerBound: { sound: "thornRustle" },
  leavesGiven: { sound: "leafWhisper" },
  leafStruck: { sound: "leafSnap" },
  stagLeap: { sound: "stagLeap" },
  crownShaken: { sound: "treeStands" },
};
