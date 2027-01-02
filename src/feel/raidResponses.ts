import type { RaidCue } from "../game/raid/raidCues";
import type { CueResponse } from "./responses";

/** How the moments of 夜襲營地 are felt; spread into RESPONSES. Nothing shakes the picture. */
export const RAID_RESPONSES: Record<RaidCue, CueResponse> = {
  raidWatch: { sound: "raidWatch" },
  raidSign: { sound: "raidSign" },
  raidBand: { sound: "raidBand" },
  // (Each place by its own voice: the higher, the later in the list.)
  raidHelp: { sound: "raidHelp", tune: (which) => [0, 5, -5, 2, -7, 7, 4, 9][which] ?? 0 },
  raidStrike: { sound: "raidStrike", tune: (which) => [5, 0, -5, 7, 0, 3, 0, 0][which] ?? 0 },
  raidFalls: { sound: "raidFalls" },
  raidRises: { sound: "raidRises" },
  raidArt: {},
  raidDown: { sound: "raidDown" },
  raidUp: { sound: "raidUp" },
  raidBroken: { sound: "sandBroken", hitStop: 0.08 },
  raidCarried: { sound: "raidCarried", hitStop: 0.1 },
  raidOut: { sound: "raidOut", hitStop: 0.14 },
  raidDawn: { sound: "throneDawn" },
};
