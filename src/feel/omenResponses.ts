import type { OmenCue } from "../game/omens/omenCues";
import type { CueResponse } from "./responses";

/** A pentatonic scale, in semitones. */
const TILES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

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
  // (Every tile of a row clacks a step higher, up to two octaves.)
  omenTile: { sound: "omenTile", tune: (place) => TILES[Math.min(TILES.length, place) - 1] },
  omenHalf: { sound: "omenHalf", tune: (dark) => (dark > 0 ? -7 : 0) },
  omenTorn: { sound: "omenTorn" },
  omenBubble: { sound: "omenBubble" },
  omenPop: { sound: "omenPop", tune: (ours) => (ours > 0 ? 0 : -5) },
};
