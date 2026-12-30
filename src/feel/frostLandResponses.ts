import type { FrostLandCue } from "../game/frost/frostCues";
import type { CueResponse } from "./responses";

/** How the moments of 霜嶺雪原's land are felt; spread into RESPONSES. */
export const FROST_LAND_RESPONSES: Record<FrostLandCue, CueResponse> = {
  fireLit: { sound: "brazierLit" },
  fireOut: { sound: "brazierOut" },
  blizzardComing: { sound: "windRises" },
  blizzardBegin: { sound: "windHowls" },
  blizzardEnd: { sound: "windFalls" },
  gust: { sound: "windGust" },
  heroCold: { sound: "coldBite" },
  iceSlip: { sound: "iceSlip" },
  // Goes on for the rest of a run: seen, not heard.
  emberBurn: {},
};
