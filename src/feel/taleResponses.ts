import type { TaleCue } from "../game/tale/taleCues";
import type { CueResponse } from "./responses";

/** A scale without a wrong note in it (semitones above its first), climbing as far as `k` does. */
const FIVE = [0, 2, 4, 7, 9];
const scale = (k: number): number => {
  const n = Math.max(0, Math.round(k));
  return FIVE[n % FIVE.length] + 12 * Math.floor(n / FIVE.length);
};
/** Steps in time: the melody goes up with the row, and comes back instead of leaving the ear. */
const WAY_UP = [0, 1, 2, 3, 4, 3, 5, 6, 4, 5, 6, 7, 5, 7, 8, 6];
const climb = (row: number): number => scale(WAY_UP[Math.max(0, Math.round(row) - 1) % WAY_UP.length]);

/** How the moments of 英雄外傳 are felt; spread into RESPONSES. */
export const TALE_RESPONSES: Record<TaleCue, CueResponse> = {
  taleBegin: { sound: "taleBegin" },
  taleMedal: { sound: "taleMedal", tune: (medals) => scale(medals - 1) },
  taleWon: { sound: "taleWon" },
  taleLost: { sound: "taleLost" },
  cartAway: { sound: "cartAway" },
  cartBitten: { sound: "cartBitten" },
  cartLost: { sound: "cartLost" },
  ropeCut: { sound: "ropeCut" },
  bridgeFalls: { sound: "bridgeFalls", hitStop: 0.05 },
  lampFull: { sound: "lampFull" },
  lampLow: { sound: "lampLow" },
  lampBitten: { sound: "lampBitten" },
  lampOut: { sound: "lampOut" },
  duelLine: { sound: "duelLine" },
  duelFlash: { sound: "duelFlash" },
  duelOpen: { sound: "duelOpen" },
  duelCut: { sound: "duelCut", hitStop: 0.07 },
  duelWound: { sound: "duelWound", hitStop: 0.05 },
  coalPicked: { sound: "coalPicked", tune: scale },
  coalThrown: { sound: "coalThrown" },
  forgeBlow: { sound: "forgeBlow", hitStop: 0.06 },
  forgeDoused: { sound: "forgeDoused" },
  forgeCold: { sound: "forgeCold" },
  fireJoined: { sound: "fireJoined" },
  graveOpens: { sound: "graveOpens" },
  gateStruck: { sound: "gateStruck" },
  gateFalls: { sound: "gateFalls", hitStop: 0.05 },
  wagerWon: { sound: "wagerWon", tune: (rounds) => scale(Math.min(rounds - 1, 9)) },
  wagerLoss: { sound: "wagerLoss" },
  wagerPlates: { sound: "wagerPlates" },
  wagerTaken: { sound: "wagerTaken" },
  sparkStamped: { sound: "sparkStamped" },
  sparkOut: { sound: "sparkOut" },
  sparkLit: { sound: "sparkLit" },
  trailKeg: { sound: "trailKeg" },
  fuseEnd: { sound: "fuseEnd", hitStop: 0.06 },
  petalStep: { sound: "petalStep", tune: climb },
  petalMissed: { sound: "petalMissed" },
  petalRing: { sound: "petalRing" },
  stoneTone: { sound: "stoneTone", tune: scale },
  stoneWrong: { sound: "stoneWrong" },
  tuneDone: { sound: "tuneDone" },
};
