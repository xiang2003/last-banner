import type { OmenCue } from "../game/omens/omenCues";
import type { CueResponse } from "./responses";

/** How the moments of 天降異象 are felt; spread into RESPONSES. Nothing shakes the picture. */
export const OMEN_RESPONSES: Partial<Record<OmenCue, CueResponse>> = {
  omenComing: { sound: "omenComing" },
  omenBegin: { sound: "omenBegin" },
  omenEnd: { sound: "omenEnd" },
  omenQuake: { sound: "quake" },
  omenFall: { sound: "omenThud" },
  omenEaten: { sound: "omenGulp" },
  omenTreasure: { sound: "chestOpen" },
  omenGiant: { sound: "summon" },
  omenStep: { sound: "aftershock" },
  omenAlone: { sound: "shatter" },
  omenRam: { sound: "omenThud" },
  omenGlass: { sound: "omenGlass" },
  omenShatter: { sound: "omenShatter" },
  omenRise: { sound: "omenRise" },
  omenCount: { sound: "omenCount" },
  omenLook: { sound: "omenLook" },
  omenJudged: { sound: "thunder" },
  omenCaught: { sound: "thunder" },
  omenIsle: { sound: "omenThud" },
  omenSink: { sound: "omenSink" },
  omenSear: { sound: "flame" },
  omenBall: { sound: "quake" },
  omenKick: { sound: "omenKick" },
  omenBounce: { sound: "omenBounce" },
  omenBowl: { sound: "omenBounce" },
};
