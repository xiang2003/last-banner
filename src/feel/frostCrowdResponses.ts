import type { FrostCrowdCue } from "../game/enemies/frost/frostCues";
import type { CueResponse } from "./responses";

/** How 霜嶺雪原's crowd is felt; spread into RESPONSES. Nothing of it shakes the picture. */
export const FROST_CROWD_RESPONSES: Partial<Record<FrostCrowdCue, CueResponse>> = {
  wedgeBreaks: { sound: "wedgeBreaks" },
  axerGlides: { sound: "axerGlides" },
  axeSlides: { sound: "axeSlides" },
  axeBounce: { sound: "axeBounce" },
  minerDigs: { sound: "minerDigs" },
  minerTunnels: { sound: "minerTunnels" },
  minerUp: { sound: "minerUp" },
  frostBreath: { sound: "frostBreath" },
  iceWall: { sound: "iceWall" },
  iceBreak: { sound: "iceBreak" },
  iceMelt: { sound: "iceMelt" },
  boarPaws: { sound: "boarPaws" },
  boarRuns: { sound: "boarRuns" },
  boarStuck: { sound: "boarStuck" },
  ramHop: { sound: "ramHop" },
  ramLands: { sound: "ramLands" },
  ballForms: { sound: "ballForms" },
  ballRolls: { sound: "ballRolls" },
  ballSwallows: { sound: "ballSwallows" },
  ballBursts: { sound: "ballBursts" },
  bruteBeats: { sound: "bruteBeats" },
};
