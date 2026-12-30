import type { SkyCue } from "../game/weapons/skyCues";
import type { CueResponse } from "./responses";

/** How 沖天煙火 and its forms are heard; spread into RESPONSES. (They go off all the time: no freeze, no shake.) */
export const SKY_RESPONSES: Partial<Record<SkyCue, CueResponse>> = {
  rocketUp: { sound: "rocketUp" },
  skyPeony: { sound: "skyBurst" },
  skyStar: { sound: "skyBurst" },
  skyMum: { sound: "skyBurst" },
  skyWillow: { sound: "skyRain" },
  skySmall: { sound: "skyPop" },
  treeGrows: { sound: "silverHiss" },
  skyGlyph: { sound: "skyGlyph" },
};
