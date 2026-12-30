import type { ArenaCue } from "../game/arena/arenaCues";
import type { CueResponse } from "./responses";

/** How the moments of 鏡中擂台 are felt; spread into RESPONSES. */
export const ARENA_RESPONSES: Record<ArenaCue, CueResponse> = {
  arenaRise: { sound: "arenaRise" },
  arenaCall: { sound: "arenaCall" },
  arenaWin: { sound: "arenaWin" },
  arenaCheer: { sound: "arenaCheer" },
  arenaGift: { sound: "arenaGift" },
  arenaTake: { sound: "arenaTake" },
  arenaBoo: { sound: "arenaBoo" },
  arenaHair: { sound: "arenaHair" },
  arenaNet: { sound: "arenaNet" },
  arenaStep: { sound: "arenaStep" },
  arenaSplit: { sound: "arenaBreak" },
  arenaBreak: { sound: "arenaBreak" },
};
