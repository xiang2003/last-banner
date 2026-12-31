import type { MarchCue } from "../game/march/marchCues";
import type { CueResponse } from "./responses";

/** How the moments of 遠征 are felt; spread into RESPONSES. */
export const MARCH_RESPONSES: Record<MarchCue, CueResponse> = {
  marchHorn: { sound: "marchHorn" },
  marchArrive: { sound: "marchDrum" },
  marchCamp: { sound: "marchCamp" },
  fateMeet: { sound: "fateMeet" },
  fateDone: { sound: "fateDone" },
  fateDue: { sound: "fateDue" },
};
