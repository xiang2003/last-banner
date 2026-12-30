import type { WayCue } from "../game/army/ways/wayCues";
import type { CueResponse } from "./responses";

/** How the soldiers with a way of their own are heard; spread into RESPONSES. (What they do is common: no freeze.) */
export const WAY_RESPONSES: Partial<Record<WayCue, CueResponse>> = {
  stagBounds: { sound: "stagLeap" },
  stagLands: { sound: "hoovesLand" },
  stagShade: { sound: "leafWhisper" },
  tuskPaws: { sound: "boarPaws" },
  tuskRuns: { sound: "tuskGallop" },
  hornHop: { sound: "ramHop" },
  hornButt: { sound: "hornButt" },
  shaftDown: { sound: "minerDigs" },
  shaftGoes: { sound: "minerTunnels" },
  shaftUp: { sound: "minerUp" },
  shaftVein: { sound: "veinFound" },
  furySlam: { sound: "furySlam" },
  furyThrown: { sound: "hoovesLand" },
  antlerPins: { sound: "antlerPins" },
  windMelody: { sound: "windMelody" },
  windTurns: { sound: "harpWind" },
  leavesHung: { sound: "leafWhisper" },
  leafDarts: { sound: "leafSnap" },
  leafSprout: { sound: "leafWhisper" },
};
