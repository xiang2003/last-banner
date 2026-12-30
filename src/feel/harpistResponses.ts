import { harpNote } from "../audio/harpKey";
import type { HarpistCue } from "../game/heroes/harpistCues";
import type { CueResponse } from "./responses";

/** How the moments of 五音 are felt; spread into RESPONSES. (Every string has its own note, in the song's key.) */
export const HARPIST_RESPONSES: Record<HarpistCue, CueResponse> = {
  harpNote: { sound: "harpNote", tune: harpNote },
  harpRing: { sound: "harpRing", tune: harpNote },
  harpChord: { sound: "harpWind" },
  harpBack: { sound: "harpBack" },
  harpHush: { sound: "harpHush" },
};
