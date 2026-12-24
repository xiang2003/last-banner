import type { MountCue } from "../game/mounts/mountCues";
import type { CueResponse } from "./responses";

/** How 坐騎 are felt; spread into RESPONSES. A ride is one long run: nothing of it shakes the picture. */
export const MOUNT_RESPONSES: Partial<Record<MountCue, CueResponse>> = {
  mountKneel: { sound: "mountKneel" },
  mountGone: { sound: "mountGone" },
  steedCall: { sound: "mountCharge" },
  mountUp: { sound: "mountUp" },
  mountStep: { sound: "mountStep" },
  mountRam: { sound: "mountRam" },
  mountQuake: { sound: "aftershock" },
  mountCharge: { sound: "mountCharge" },
  mountFall: { sound: "mountFall" },
};
