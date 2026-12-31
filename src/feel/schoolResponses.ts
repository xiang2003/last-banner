import type { SchoolCue } from "../game/schools/schoolCues";
import type { CueResponse } from "./responses";

/** How the moments of the schools are felt; spread into RESPONSES. (The dancer's petals sound like her steps.) */
export const SCHOOL_RESPONSES: Record<SchoolCue, CueResponse> = {
  guardSteps: { sound: "guardBlocks" },
  oathGround: { sound: "oathOpens" },
  swordReady: { sound: "swordReady", tune: (notches) => [0, 4, 7][Math.min(3, notches) - 1] },
  swordDrawn: { sound: "swordDrawn" },
  swordSheathed: { hitStop: 0.03 },
  aleBarrel: { sound: "aleBarrel" },
  aleDrunk: { sound: "aleCheer" },
  aleLash: { sound: "aleLash" },
  flagPlanted: { sound: "flagPlanted", tune: (n) => [0, 2, 4, 7, 9][Math.min(5, n) - 1] },
  flagsClosed: { sound: "flagsClosed" },
  boneJoins: { sound: "boneJoins", tune: (n) => n * 2 },
  plateBurst: { sound: "plateBurst" },
  boneSpear: { sound: "boneSpear" },
  stakeTurned: {},
  cardThrown: { sound: "cardThrown" },
  dreamBreaks: { sound: "dreamBreaks" },
  petalJoins: { sound: "danceStep", tune: (n) => (n % 6) * 2 },
  petalsFull: { sound: "danceRound" },
  petalsScatter: { sound: "danceLost" },
  mineLaid: { sound: "mineLaid" },
  mineBlast: { sound: "mineBlast", tune: (link) => Math.min(6, link - 1) },
};
