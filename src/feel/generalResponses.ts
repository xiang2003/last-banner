import type { GeneralCue } from "../game/generals/generalCues";
import type { CueResponse } from "./responses";

/** How 降將 are felt; spread into RESPONSES. Nothing of it shakes the picture. */
export const GENERAL_RESPONSES: Partial<Record<GeneralCue, CueResponse>> = {
  duelCall: { sound: "duelCall" },
  duelBegin: { sound: "duelBegin" },
  duelWon: { sound: "duelWon" },
  duelLeave: { sound: "generalGone" },
  duelEnd: { sound: "duelEnd" },
  generalKneel: { sound: "generalKneel", hitStop: 0.2 },
  generalGone: { sound: "generalGone" },
  generalJoin: { sound: "generalJoin" },
  generalSweep: { sound: "colossusSweep" },
  generalRide: { sound: "mountCharge" },
  generalRift: { sound: "generalRift" },
  generalLeap: { sound: "colossusSweep" },
  generalAxe: { sound: "generalAxe" },
  generalFeathers: { sound: "generalFeathers" },
  generalReturn: { sound: "generalFeathers" },
  generalSword: { sound: "generalSword" },
  generalStamp: { sound: "generalStamp" },
  generalExecute: { sound: "generalExecute" },
  generalAvenge: { sound: "holyStrike" },
  generalDown: { sound: "generalDown" },
  generalUp: { sound: "generalUp" },
};
