import type { SapperCue } from "../game/heroes/sapperCues";
import type { CueResponse } from "./responses";

/** The bursts of a chain go down a tone from one to the next, as far as an octave. */
const DEEPER = 2;
const OCTAVE = 12;

/** How the moments of 連環引信 and 震天雷 are felt; spread into RESPONSES. (No skill shakes the picture, however loud.) */
export const KEG_RESPONSES: Record<SapperCue, CueResponse> = {
  kegDrop: { sound: "kegDrop" },
  kegKick: { sound: "kegKick" },
  kegKnock: { sound: "kegKnock" },
  kegLit: { sound: "kegFuse" },
  kegSpark: {},
  // From the fourth on the world holds its breath for a moment.
  kegBlast: {
    sound: "kegBlast",
    tune: (link) => -Math.min(OCTAVE, DEEPER * (link - 1)),
    hitStop: 0.025,
    minValue: 4,
  },
  kegBomblet: { sound: "kegBomblet" },
  kegFizzle: { sound: "kegFizzle" },
  kegThrow: { sound: "axeThrow" },
  kegChain: { sound: "kegEcho" },
  // (Up a tone instead with every leap: whoever hears it knows whether it is a keg or the shell.)
  shellBlast: { sound: "shellBlast", tune: (time) => Math.min(OCTAVE, DEEPER * (time - 1)) },
  shellBreak: { sound: "shellBreak" },
};
