import type { InkCue } from "../game/weapons/inkCues";
import type { CueResponse } from "./responses";

/** How 潑墨揮毫 and its forms are heard; spread into RESPONSES. (Its edge runs all the time: no freeze, no shake.) */
export const INK_RESPONSES: Partial<Record<InkCue, CueResponse>> = {
  inkEdge: { sound: "inkEdge" },
  inkFlick: { sound: "inkFlick" },
  inkSplash: { sound: "inkSplash" },
  dragonRise: { sound: "inkDragon" },
  dragonSinks: { sound: "inkSplash" },
};
