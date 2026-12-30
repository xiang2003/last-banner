import type { FrostBossCue } from "../game/frostBossCues";
import type { CueResponse } from "./responses";

/** How 霜嶺雪原's bosses are heard; spread into RESPONSES. (That a blow lands is heard anyway: `strike`.) */
export const FROST_BOSS_RESPONSES: Record<FrostBossCue, CueResponse> = {
  // 爆破大師.
  frostBarrel: { sound: "kegLands" },
  frostFuse: { sound: "fuseCatches" },
  frostStamp: { sound: "fuseOut" },
  frostHiss: { sound: "kegHisses" },
  frostBlast: { sound: "barrelBlast" },
  frostKick: { sound: "kegKicked" },
  frostBackfire: { sound: "kegBackfires" },
  frostRide: { sound: "kegRide" },
  // 雷霆守望者.
  frostStorm: { sound: "thunderFar" },
  frostRod: { sound: "rodLands" },
  frostHum: { sound: "linesHum" },
  frostArc: { sound: "arcRuns" },
  frostTopple: { sound: "rodFalls" },
  frostCloud: { sound: "thunderNear" },
  frostHammer: { sound: "hammerFlies" },
  frostTurn: { sound: "hammerTurns" },
  frostCatch: { sound: "hammerCaught" },
  frostDawn: { sound: "stormOver" },
  // 獸人先知.
  frostCall: { sound: "mountainCall" },
  frostTrickle: { sound: "snowTrickles" },
  frostAvalanche: { sound: "snowFront" },
  frostBreak: { sound: "threadLost" },
  frostTotem: { sound: "bonePop" },
  frostTotemBreak: { sound: "boneBurst" },
  // 爆破大師 at the hero's side.
  frostChain: { sound: "kegLands" },
  frostChainBlast: { sound: "barrelBlast" },
  frostFlare: { sound: "flareUp" },
};
