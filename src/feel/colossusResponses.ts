import type { ColossusCue } from "../game/colossus/colossusCues";
import type { CueResponse } from "./responses";

/** How the moments of 萬軍化身 are felt; spread into RESPONSES. Only its coming nudges the picture. */
export const COLOSSUS_RESPONSES: Partial<Record<ColossusCue, CueResponse>> = {
  colossusCall: { sound: "colossusCall" },
  colossusRise: { sound: "colossusRise", shake: 0.2 },
  colossusFall: { sound: "colossusFall" },
  colossusSweep: { sound: "colossusSweep" },
  colossusSword: { sound: "colossusGreat" },
  colossusSpin: { sound: "colossusGreat" },
  colossusHammer: { sound: "colossusGreat" },
  colossusRing: { sound: "aftershock" },
  colossusRoots: { sound: "colossusGreat" },
  colossusBreath: { sound: "colossusGreat" },
  colossusLanding: { sound: "colossusGreat" },
  colossusPillar: { sound: "holyStrike" },
};
