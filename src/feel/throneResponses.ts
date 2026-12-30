import type { ThroneCue } from "../game/throne/throneCues";
import type { CueResponse } from "./responses";

/** How the moments of 換你當魔王 are felt; spread into RESPONSES. */
export const THRONE_RESPONSES: Record<ThroneCue, CueResponse> = {
  thronePool: { sound: "thronePool" },
  throneLeap: { sound: "throneLeap" },
  throneWatch: { sound: "throneWatch" },
  throneEdict: { sound: "throneEdict" },
  throneDig: { sound: "throneDig" },
  throneSnare: { sound: "throneSnare" },
  throneBait: { sound: "throneBait" },
  throneBite: { sound: "throneBite" },
  throneDrum: { sound: "throneDrum" },
  throneSeal: { sound: "throneSeal" },
  throneUnseal: { sound: "throneUnseal" },
  throneArt: { sound: "throneArt" },
  // (What it leaves lying there has been heard landing.)
  throneFire: {},
  throneMire: {},
  throneThorns: {},
  throneIce: {},
  throneRise: { sound: "throneRise" },
  throneBurst: { sound: "throneBurst" },
  throneMaster: { sound: "throneMaster", hitStop: 0.08 },
  throneLeaves: { sound: "throneLeaves" },
  throneBlood: { sound: "throneBlood" },
  throneWon: { sound: "throneWon", hitStop: 0.14 },
  throneDawn: { sound: "throneDawn" },
};
