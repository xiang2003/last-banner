import type { DancerCue } from "../game/heroes/dancerCues";
import type { CueResponse } from "./responses";

/**
 * Her steps go up five notes to the octave as the chain grows (semitones above the first); a chain longer
 * than this goes on turning round its last notes.
 */
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 21, 24, 26, 24, 21, 24, 26, 28, 26, 28];

/** How the moments of 步步生花 are felt; spread into RESPONSES. */
export const DANCER_RESPONSES: Record<DancerCue, CueResponse> = {
  petal: { sound: "danceStep", tune: (step) => STEPS[Math.min(STEPS.length, step) - 1] },
  petalsLost: { sound: "danceLost" },
  danceClosed: { sound: "danceClosed" },
  blossom: {},
  figure: { sound: "danceBlade" },
  danceCrescent: {},
  danceBeat: { sound: "danceBeat", tune: (step) => [0, 4, 7][Math.min(3, step) - 1] },
  roundDance: { sound: "danceRound", hitStop: 0.04 },
};
