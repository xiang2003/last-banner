import type { SandCue } from "../game/sand/sandCues";
import type { CueResponse } from "./responses";

/** How the moments of 沙盤推演 are felt; spread into RESPONSES. Nothing shakes the picture. */
export const SAND_RESPONSES: Record<SandCue, CueResponse> = {
  sandBuy: { sound: "sandSet" },
  sandMerge: { sound: "sandMerge", tune: (star) => (star > 2 ? 5 : 0) },
  sandMove: { sound: "sandSet", tune: () => 3 },
  sandSell: { sound: "sandCoins" },
  sandDeal: { sound: "sandShuffle" },
  sandGrow: { sound: "sandGrow" },
  sandTactic: { sound: "sandTactic" },
  sandDrum: { sound: "sandDrum" },
  sandCharge: { sound: "sandCharge" },
  sandBroken: { sound: "sandBroken" },
  sandLost: { sound: "sandLost" },
};
