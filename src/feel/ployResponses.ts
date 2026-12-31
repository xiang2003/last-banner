import type { PloyCue } from "../game/ploys/ployCues";
import type { CueResponse } from "./responses";

/** How the moments of 三十六計 are felt; spread into RESPONSES. Nothing shakes the picture. */
export const PLOY_RESPONSES: Record<PloyCue, CueResponse> = {
  ployComing: { sound: "ployComing" },
  ploySeen: { sound: "ploySeen" },
  ployFell: { sound: "ployFell" },
  ployTrap: { sound: "shieldHit" },
  ployDrums: { sound: "ployDrums" },
  ployBirds: { sound: "ployBirds" },
  ployRide: { sound: "ployRide" },
  ployBite: { sound: "ployBite" },
  ploySplit: { sound: "omenKick" },
  ployBurst: { sound: "voidBurst" },
  ployShields: { sound: "ployShields" },
  ploySpears: { sound: "lanceThrust" },
  ployLute: { sound: "ployLute" },
  ployChain: { sound: "ployChain" },
  ployBlaze: { sound: "flame" },
  ployGrass: { sound: "ployGrass" },
  ployCrack: { sound: "ployCrack" },
  ployHole: { sound: "omenThud" },
  ployClash: { sound: "ployClash" },
  bagWon: { sound: "bagWon" },
  bagOpen: { sound: "bagOpen" },
  bagLeap: { sound: "galeSlash" },
};
