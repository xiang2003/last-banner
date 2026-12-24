import type { RiftCue } from "../game/rift/riftCues";
import type { CueResponse } from "./responses";

/** How the moments of 異界裂縫 are felt; spread into RESPONSES. Nothing shakes the picture. */
export const RIFT_RESPONSES: Partial<Record<RiftCue, CueResponse>> = {
  riftOpen: { sound: "riftTear" },
  riftClose: { sound: "omenEnd" },
  riftEnter: { sound: "riftThrough" },
  riftLeave: { sound: "riftThrough" },
  riftStar: { sound: "starLit" },
  riftTread: { sound: "omenThud" },
  riftCatch: { sound: "omenGulp" },
  riftGold: { sound: "soulDrop" },
  riftFlame: { sound: "soulPickup" },
  riftLeap: { sound: "omenGlass" },
  riftBlow: { sound: "quake" },
  riftStick: { sound: "omenGulp" },
  riftMelt: { sound: "omenGlass" },
  riftHop: { sound: "riftClack" },
  riftTake: { sound: "riftPiece" },
  riftKing: { sound: "starLit" },
  riftCaught: { sound: "quake" },
  riftDot: { sound: "riftBlip" },
  riftBeacon: { sound: "riftGlow" },
  riftBite: { sound: "riftPiece" },
  riftCrash: { sound: "omenThud" },
  riftFelled: { sound: "riftPiece" },
  riftSting: { sound: "riftClack" },
  riftSlide: { sound: "riftClack" },
  riftGong: { sound: "riftGlow" },
  riftBreak: { sound: "riftPiece" },
  riftShut: { sound: "quake" },
};
